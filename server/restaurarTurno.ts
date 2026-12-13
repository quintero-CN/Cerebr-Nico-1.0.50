import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import type express from "express";

/**
 * restaurarTurno.ts — P2: DESHACER UN ARCHIVO DE UN TURNO, CON PRECONDICIÓN
 * ========================================================================
 * Un botón «Deshacer» que pisa lo que el usuario escribió después del turno es
 * peor que no tener botón. Por eso la restauración NO es «copiar el antes»: es
 * una transacción con tres cerrojos y una verificación final.
 *
 *   1. PRECONDICIÓN: el archivo en disco tiene que estar EXACTAMENTE como lo dejó
 *      el turno (hash posterior). Si cambió —o si el turno no lo tocó— no se
 *      escribe nada y se dice por qué. Nunca se sobrescribe trabajo posterior.
 *   2. CERTEZA: si el inventario del turno fue parcial (límites, secretos, enlaces,
 *      cambio de raíz o turnos simultáneos) no se restaura: una ausencia en un
 *      inventario recortado no demuestra que el archivo no existiera.
 *   3. CONTENIDO: solo se restaura texto. De un binario se guardó hash y tamaño,
 *      no los bytes; inventar el contenido sería mentir. Se declara `binario`.
 *
 * Antes de escribir se copia lo actual a `restore-backups/<turno>/<archivo>.<ts>`
 * y, al terminar, se comprueba que el hash quedó IGUAL al anterior. Si no quedó,
 * se devuelve el respaldo y se informa el fallo: la operación es todo o nada.
 * `restoreSupported` en `/api/turns/changes` pasa a true porque ahora hay una ruta
 * real detrás; el botón de la UI solo aparece cuando el plan dice `allowed`.
 */

interface FileRecord { hash: string; bytes: number; text?: string }
interface Snapshot { files: Record<string, FileRecord>; incomplete: boolean; omitted: string[] }
interface TurnRecord {
  id: string; phase: string; root?: string; before?: Snapshot; after?: Snapshot;
  incomplete?: boolean; rootChanged?: boolean; attribution?: string;
  diff?: Array<{ file: string; kind: string; beforeHash?: string; afterHash?: string }>;
}

export interface PlanRestauracion {
  archivo: string;
  tipo: "modified" | "created" | "deleted" | "unknown";
  permitido: boolean;
  motivo?: string;
}

export interface ResultadoRestauracion extends PlanRestauracion {
  ok: boolean;
  respaldo?: string;
  verificado?: boolean;
}

const SECRETO = /(^|\/)(\.env(?:\..*)?|.*\.(?:pem|key|pfx)|credentials[^/]*|secrets[^/]*)$/i;

function hashDeArchivo(p: string): string {
  return createHash("sha256").update(fs.readFileSync(p)).digest("hex");
}

/** Ruta relativa normalizada; nada de absolutos, `..`, unidades ni UNC. */
export function normalizarRelativa(archivo: string): string | null {
  if (typeof archivo !== "string" || archivo.length === 0 || archivo.length > 400) return null;
  const unix = archivo.replace(/\\/g, "/");
  if (/^([a-zA-Z]:|\/|\\|~)/.test(unix)) return null;
  if (unix.split("/").some(s => s === "" || s === "." || s === "..")) return null;
  if (/[\0-\x1f]/.test(unix)) return null;
  return unix;
}

function leerTurno(dirDatos: string, turnoId: string): TurnRecord | null {
  // El id se usa como nombre de archivo: solo letras, dígitos, guion y guion bajo.
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(turnoId)) return null;
  const p = path.join(dirDatos, ".cerebro-db", "checkpoints", turnoId + ".json");
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, "utf8")) as TurnRecord; } catch { return null; }
}

/** Plan sin efectos secundarios: la UI lo consulta antes de ofrecer el botón. */
export function planificar(root: string, dirDatos: string, turnoId: string, archivo: string): PlanRestauracion {
  const rel = normalizarRelativa(archivo);
  if (!rel) return { archivo, tipo: "unknown", permitido: false, motivo: "ruta no válida" };
  const t = leerTurno(dirDatos, turnoId);
  if (!t) return { archivo: rel, tipo: "unknown", permitido: false, motivo: "turno no encontrado" };
  if (t.phase !== "closed" || !t.before || !t.after) return { archivo: rel, tipo: "unknown", permitido: false, motivo: "el turno no cerró con inventario" };
  if (t.rootChanged) return { archivo: rel, tipo: "unknown", permitido: false, motivo: "la raíz cambió durante el turno" };
  // El registro guarda su raíz: si no es la que se está sirviendo, escribir sería
  // restaurar en otro proyecto (o en una raíz manipulada). Se niega, no se adivina.
  if (t.root && path.resolve(t.root) !== path.resolve(root)) return { archivo: rel, tipo: "unknown", permitido: false, motivo: "la raíz del turno no es la raíz actual" };
  if (t.incomplete || t.before.incomplete || t.after.incomplete) return { archivo: rel, tipo: "unknown", permitido: false, motivo: "inventario parcial: no se puede afirmar el estado anterior" };
  const antes = t.before.files[rel];
  const despues = t.after.files[rel];
  if (!antes && !despues) return { archivo: rel, tipo: "unknown", permitido: false, motivo: "el turno no registró ese archivo" };
  if (SECRETO.test(rel)) return { archivo: rel, tipo: "unknown", permitido: false, motivo: "archivo excluido por política (secreto)" };
  const tipo = (!antes ? "created" : !despues ? "deleted" : "modified") as PlanRestauracion["tipo"];
  const abs = path.join(root, rel);
  if (path.relative(root, abs).startsWith("..")) return { archivo: rel, tipo, permitido: false, motivo: "ruta fuera del proyecto" };

  // Precondición real, medida en disco (no en el registro).
  const existe = fs.existsSync(abs);
  const actual = existe ? hashDeArchivo(abs) : undefined;
  if (actual !== despues?.hash) {
    return { archivo: rel, tipo, permitido: false, motivo: existe ? "el archivo cambió después del turno" : "el archivo ya no está donde el turno lo dejó" };
  }
  if (antes && antes.text === undefined) return { archivo: rel, tipo, permitido: false, motivo: "binario: se guardó hash, no contenido" };
  return { archivo: rel, tipo, permitido: true };
}

/** Restauración real. Exige `confirmar` para no escribir por accidente. */
export function restaurar(root: string, dirDatos: string, turnoId: string, archivo: string, confirmar: boolean): ResultadoRestauracion {
  const plan = planificar(root, dirDatos, turnoId, archivo);
  if (!plan.permitido) return { ...plan, ok: false };
  if (!confirmar) return { ...plan, ok: false, motivo: "falta confirmación explícita" };
  const t = leerTurno(dirDatos, turnoId)!;
  const rel = plan.archivo;
  const abs = path.join(root, rel);
  const antes = t.before!.files[rel];
  const despues = t.after!.files[rel];
  const respaldos = path.join(dirDatos, ".cerebro-db", "checkpoints", "restore-backups", turnoId);
  fs.mkdirSync(path.dirname(path.join(respaldos, rel)), { recursive: true });
  let respaldo: string | undefined;

  // Respaldo de lo actual (si existe) antes de tocar nada.
  if (fs.existsSync(abs)) {
    respaldo = path.join(respaldos, rel.replace(/[\\/]/g, "__") + "." + Date.now() + ".bak");
    fs.copyFileSync(abs, respaldo);
  }

  const escribir = (destino: string, bytes: Buffer) => {
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    const tmp = destino + ".cn-restore.tmp";
    fs.writeFileSync(tmp, bytes);
    fs.renameSync(tmp, destino);
  };

  try {
    if (plan.tipo === "created") {
      fs.unlinkSync(abs);
    } else {
      const bytes = Buffer.from(antes.text as string, "utf8");
      escribir(abs, bytes);
      // Verificación final: el hash tiene que ser el del inventario anterior.
      if (hashDeArchivo(abs) !== antes.hash) throw new Error("el contenido restaurado no coincide con el anterior");
    }
    // La precondición posterior también se verifica: o quedó como el «antes»
    // (modificado/eliminado) o dejó de existir (creado).
    const final = fs.existsSync(abs) ? hashDeArchivo(abs) : undefined;
    const esperado = plan.tipo === "created" ? undefined : antes.hash;
    if (final !== esperado) throw new Error("verificación posterior falló");
    return { ...plan, ok: true, respaldo, verificado: true };
  } catch (e) {
    // Todo o nada: se devuelve el respaldo si lo había, se borra el tmp.
    try { if (fs.existsSync(abs + ".cn-restore.tmp")) fs.unlinkSync(abs + ".cn-restore.tmp"); } catch { /* el tmp se limpia al reintentar */ }
    try {
      if (respaldo && fs.existsSync(respaldo)) escribir(abs, fs.readFileSync(respaldo));
      else if (!despues && fs.existsSync(abs)) fs.unlinkSync(abs);
    } catch { /* se informa el fallo igual */ }
    return { ...plan, ok: false, respaldo, verificado: false, motivo: String(e instanceof Error ? e.message : e) };
  }
}

export function registerRestauracion(app: express.Express, dirDatos: string, root: () => string, autorizado: (req: express.Request) => boolean) {
  app.post("/api/turns/:id/restore", (req, res) => {
    if (!autorizado(req)) return res.status(401).json({ ok: false, error: "No autorizado" });
    const archivo = String(req.body?.file ?? "");
    const simular = req.body?.simulate === true;
    const confirmar = req.body?.confirm === true;
    if (!archivo) return res.status(400).json({ ok: false, error: "Falta el archivo" });
    const raiz = root();
    if (simular) return res.json({ ok: true, simulacion: true, plan: planificar(raiz, dirDatos, req.params.id, archivo) });
    const r = restaurar(raiz, dirDatos, req.params.id, archivo, confirmar);
    return res.status(r.ok ? 200 : 409).json(r);
  });
}
