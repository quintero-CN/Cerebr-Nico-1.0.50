// ============================================================================
// restauracion.test.ts — DESHACER NO PUEDE PISAR TRABAJO POSTERIOR
// ============================================================================
// P2 de checkpoints: la restauración existe, pero con precondición medida en
// disco, verificación de hash al terminar, respaldo previo y negativa explícita
// cuando el inventario fue parcial o el archivo es binario. Todo esto se prueba
// con filesystem real (no mocks) porque el riesgo es justamente escribir.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { planificar, restaurar, normalizarRelativa } from "../server/restaurarTurno";

let correctas = 0; const fallos: string[] = [];
const c = (s: string, v: unknown) => { if (v) { correctas++; console.log("PASS " + s); } else { fallos.push(s); console.log("FALLO " + s); } };
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
const base = fs.mkdtempSync(path.join(os.tmpdir(), "cn-restore-"));
const datos = path.join(base, "datos");
const raiz = path.join(base, "proyecto");
fs.mkdirSync(path.join(datos, ".cerebro-db", "checkpoints"), { recursive: true });
fs.mkdirSync(raiz, { recursive: true });

type Snap = { files: Record<string, { hash: string; bytes: number; text?: string }>; incomplete: boolean; omitted: string[] };
function registrar(id: string, antes: Snap, despues: Snap, extra: Record<string, unknown> = {}) {
  fs.writeFileSync(path.join(datos, ".cerebro-db", "checkpoints", id + ".json"), JSON.stringify({ schema: 1, id, started: new Date().toISOString(), phase: "closed", before: antes, after: despues, diff: [], ...extra }));
}
const rec = (texto: string) => ({ hash: sha(texto), bytes: Buffer.byteLength(texto), text: texto });

// — Caso 1: modificado → vuelve el texto anterior, verificado.
fs.writeFileSync(path.join(raiz, "a.txt"), "despues");
registrar("turno-modificado", { files: { "a.txt": rec("antes") }, incomplete: false, omitted: [] }, { files: { "a.txt": rec("despues") }, incomplete: false, omitted: [] });
let plan = planificar(raiz, datos, "turno-modificado", "a.txt");
c("modificado: plan permitido", plan.permitido && plan.tipo === "modified");
let r = restaurar(raiz, datos, "turno-modificado", "a.txt", false);
c("sin confirmación no escribe", !r.ok && fs.readFileSync(path.join(raiz, "a.txt"), "utf8") === "despues");
r = restaurar(raiz, datos, "turno-modificado", "a.txt", true);
c("restaura y verifica", r.ok && r.verificado === true && fs.readFileSync(path.join(raiz, "a.txt"), "utf8") === "antes");
c("hash final igual al anterior", sha(fs.readFileSync(path.join(raiz, "a.txt"))) === sha("antes"));
c("guarda respaldo de lo actual", !!r.respaldo && fs.existsSync(r.respaldo) && fs.readFileSync(r.respaldo, "utf8") === "despues");
c("no deja .tmp", !fs.existsSync(path.join(raiz, "a.txt.cn-restore.tmp")));

// — Caso 2: el archivo cambió después del turno → NO se toca (la regla central).
fs.writeFileSync(path.join(raiz, "b.txt"), "editado por Mario");
registrar("turno-conflicto", { files: { "b.txt": rec("antes") }, incomplete: false, omitted: [] }, { files: { "b.txt": rec("despues") }, incomplete: false, omitted: [] });
plan = planificar(raiz, datos, "turno-conflicto", "b.txt");
c("conflicto: plan negado", !plan.permitido && /cambió/.test(String(plan.motivo)));
r = restaurar(raiz, datos, "turno-conflicto", "b.txt", true);
c("conflicto: no escribe ni con confirmación", !r.ok && fs.readFileSync(path.join(raiz, "b.txt"), "utf8") === "editado por Mario");

// — Caso 3: creado por el turno → deshacer es borrar (solo si sigue igual).
fs.writeFileSync(path.join(raiz, "nuevo.txt"), "creado");
registrar("turno-creado", { files: {}, incomplete: false, omitted: [] }, { files: { "nuevo.txt": rec("creado") }, incomplete: false, omitted: [] });
c("creado: plan permitido", planificar(raiz, datos, "turno-creado", "nuevo.txt").permitido);
c("creado: sin confirmar sigue ahí", !restaurar(raiz, datos, "turno-creado", "nuevo.txt", false).ok && fs.existsSync(path.join(raiz, "nuevo.txt")));
r = restaurar(raiz, datos, "turno-creado", "nuevo.txt", true);
c("creado: se borra y verifica", r.ok && r.verificado && !fs.existsSync(path.join(raiz, "nuevo.txt")));

// — Caso 4: eliminado por el turno → vuelve el contenido.
registrar("turno-borrado", { files: { "c.txt": rec("vivo") }, incomplete: false, omitted: [] }, { files: {}, incomplete: false, omitted: [] });
r = restaurar(raiz, datos, "turno-borrado", "c.txt", true);
c("eliminado: vuelve el contenido exacto", r.ok && fs.readFileSync(path.join(raiz, "c.txt"), "utf8") === "vivo");

// — Caso 5: binario (solo hash) → se niega en vez de inventar bytes.
fs.writeFileSync(path.join(raiz, "z.bin"), Buffer.from([0, 1, 2]));
registrar("turno-bin", { files: { "z.bin": { hash: sha(Buffer.from([0, 1, 2])), bytes: 3 } }, incomplete: false, omitted: [] }, { files: { "z.bin": { hash: sha(Buffer.from([9, 9])), bytes: 2 } }, incomplete: false, omitted: [] });
fs.writeFileSync(path.join(raiz, "z.bin"), Buffer.from([9, 9]));
plan = planificar(raiz, datos, "turno-bin", "z.bin");
c("binario: negado con motivo", !plan.permitido && /binario/.test(String(plan.motivo)));
c("binario: intacto", fs.readFileSync(path.join(raiz, "z.bin")).equals(Buffer.from([9, 9])));

// — Caso 6: inventario parcial → no se afirma nada.
fs.writeFileSync(path.join(raiz, "d.txt"), "x");
registrar("turno-parcial", { files: {}, incomplete: true, omitted: ["d.txt"] }, { files: { "d.txt": rec("x") }, incomplete: true, omitted: [] });
c("inventario parcial: negado", !planificar(raiz, datos, "turno-parcial", "d.txt").permitido);

// — Caso 7: rutas hostiles.
for (const mala of ["../fuera.txt", "C:/Windows/win.ini", "\\\\host\\share\\a.txt", "/etc/passwd", "a/../../b", ""]) {
  c("rechaza ruta " + JSON.stringify(mala), normalizarRelativa(mala) === null);
}
c("acepta ruta normal", normalizarRelativa("src/App.tsx") === "src/App.tsx" && normalizarRelativa("src\\App.tsx") === "src/App.tsx");
c("traversal en planificar: negado sin tocar disco", !planificar(raiz, datos, "turno-modificado", "../a.txt").permitido);

// — Caso 8: secretos y turnos inexistentes.
registrar("turno-secreto", { files: { ".env": rec("A=1") }, incomplete: false, omitted: [] }, { files: { ".env": rec("A=2") }, incomplete: false, omitted: [] });
fs.writeFileSync(path.join(raiz, ".env"), "A=2");
c("secreto excluido", !planificar(raiz, datos, "turno-secreto", ".env").permitido);
c("turno inexistente", !planificar(raiz, datos, "00000000-0000-0000-0000-000000000000", "a.txt").permitido);
c("id de turno no puede escapar la carpeta", !planificar(raiz, datos, "../../etc/passwd", "a.txt").permitido);

// — Caso 9: idempotencia — restaurar dos veces no rompe nada (la segunda niega).
fs.writeFileSync(path.join(raiz, "e.txt"), "post");
registrar("turno-idem", { files: { "e.txt": rec("pre") }, incomplete: false, omitted: [] }, { files: { "e.txt": rec("post") }, incomplete: false, omitted: [] });
c("primera restauración ok", restaurar(raiz, datos, "turno-idem", "e.txt", true).ok);
const segunda = restaurar(raiz, datos, "turno-idem", "e.txt", true);
c("segunda restauración se niega (ya no está como el turno)", !segunda.ok && !segunda.verificado);
c("el contenido sigue siendo el anterior", fs.readFileSync(path.join(raiz, "e.txt"), "utf8") === "pre");

// — Cableado: la ruta existe, el catálogo dice la verdad y la UI pide plan antes de escribir.
const server = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
const cp = fs.readFileSync(path.join(process.cwd(), "server/checkpointsTurno.ts"), "utf8");
const ui = fs.readFileSync(path.join(process.cwd(), "src/components/TurnChangesView.tsx"), "utf8");
c("ruta de restauración cableada", server.includes("registerRestauracion(app"));
c("restoreSupported dice true (hay ruta real)", cp.includes("restoreSupported:true"));
c("UI pide simulación antes de confirmar", ui.includes("simulate: true") && ui.includes("confirm: true"));
c("UI muestra el motivo cuando no se puede", ui.includes("No se puede: "));

fs.rmSync(base, { recursive: true, force: true });
console.log(`RESTAURACION: ${correctas} correctas · ${fallos.length} fallos`);
if (fallos.length) process.exit(1);
