/**
 * tests/videoNativo.test.ts — EL TALLER DE VIDEO ES DEL MOTOR, NO DE UN CLI (R22-NATIVO)
 * ====================================================================================
 *
 * QUÉ DEFECTO CIERRA
 * ──────────────────
 * R22 trajo 21 herramientas de video y audio, pero vivían afuera: se llamaban
 * con `npx tsx scripts/video-herramientas.ts`. Eso exige Node + tsx en la
 * máquina, no viaja en el EXE y, sobre todo, el modelo no las ve en su catálogo:
 * la capacidad existía y el agente no podía pedirla.
 *
 * LO QUE SE PRUEBA (y lo que NO)
 * ──────────────────────────────
 *   1. Las 21 están en el registro como pack BUILTIN «video», con esquema JSON
 *      REAL (no `properties: {}`: ese fue el defecto H-16/H-17 del puente MCP).
 *   2. La traducción del esquema R22 no pierde nada: obligatorios, tipos, enum,
 *      mínimo y máximo.
 *   3. Un argumento inválido se rechaza ANTES de tocar ffmpeg y dice qué falta.
 *   4. Sin obra confirmada NO se escribe: `{ok:false}` con el motivo.
 *   5. Con obra, una herramienta real (`video_pista_listar`) corre EN PROCESO y
 *      devuelve JSON; la raíz se restaura al terminar.
 *   6. Cada una tiene manual, y el manual nombra sus parámetros obligatorios.
 *   7. server.ts las registra y las despacha: el cableado no es una promesa.
 *
 * NO se prueba acá el render real (eso es `probar-render-r22.ts`, con ffmpeg).
 * Esta suite es PURA: sin ffmpeg, sin red, sin modelo.
 *
 * `npx tsx tests/videoNativo.test.ts`
 */
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { registerBuiltinPacks, getAllToolNames, getToolSpec, esPackExterno } from "../src/engine/toolRegistry";
import { TOOL_MANUALS } from "../src/engine/manuals";
import { PACK_ID, HERRAMIENTAS_VIDEO, ES_HERRAMIENTA_VIDEO, registrarPackVideo, ejecutarHerramientaVideo, specsVideo } from "../src/engine/packVideo";
import { HERRAMIENTAS } from "../scripts/video-herramientas";
import { RAIZ } from "../scripts/video-mundo";
import { aJsonSchema, erroresDeArgumentos } from "../src/engine/video/esquemaNativo";

let ok = 0;
const fallos: string[] = [];
function comprobar(desc: string, cond: boolean, detalle = ""): void {
  if (cond) { ok++; console.log(`  ✓ ${desc}`); }
  else { fallos.push(desc + (detalle ? ` → ${detalle}` : "")); console.log(`  ✗ ${desc}${detalle ? ` → ${detalle}` : ""}`); }
}

const json = (s: string): any => { try { return JSON.parse(s); } catch { return null; } };
const AQUI = path.dirname(fileURLToPath(import.meta.url));

registerBuiltinPacks();
registrarPackVideo();
const REGISTRO = getAllToolNames();
const SPECS = specsVideo();
const NOMBRES = Object.keys(HERRAMIENTAS);

console.log("\n1. EL REGISTRO · 25 herramientas del motor, con esquema de verdad");
// ════════════════════════════════════════════════════════════════════════
{
  comprobar(`el taller declara 25 herramientas (${NOMBRES.length})`, NOMBRES.length === 25, NOMBRES.join(", "));
  comprobar(`el pack nativo tiene las mismas 25 (${SPECS.length})`, SPECS.length === 25);
  comprobar("todas están en el registro en ejecución", NOMBRES.every((n) => REGISTRO.includes(n)), NOMBRES.filter((n) => !REGISTRO.includes(n)).join(", "));
  const dePack = SPECS.filter((s) => s.pack === PACK_ID);
  comprobar(`todas declaran pack «${PACK_ID}»`, dePack.length === SPECS.length);
  comprobar("ninguna quedó como pack EXTERNO (no gasta huecos MCP)", !esPackExterno(PACK_ID));
  const sinEsquema = SPECS.filter((s) => {
    const p: any = s.parameters;
    return !p || p.type !== "object" || !p.properties || typeof p.properties !== "object" || Object.keys(p.properties).length === 0;
  });
  // Las que legítimamente no llevan argumentos: sin esquema vacío no hay nada que traducir.
  const SIN_ARGS = new Set(["video_pista_listar", "voces_listar"]);
  comprobar("todas traen properties reales (salvo las 2 sin argumentos)",
    sinEsquema.every((s) => SIN_ARGS.has(s.name)), sinEsquema.map((s) => s.name).join(", "));
  comprobar("ningún nombre se repite en el registro", new Set(REGISTRO).size === REGISTRO.length);
  const nombresSpecs = SPECS.map((s) => s.name).sort();
  comprobar("specs y despacho son el MISMO set", nombresSpecs.join(",") === [...HERRAMIENTAS_VIDEO].sort().join(","));
  comprobar("ES_HERRAMIENTA_VIDEO reconoce las 25 y rechaza lo ajeno",
    NOMBRES.every((n) => ES_HERRAMIENTA_VIDEO(n)) && !ES_HERRAMIENTA_VIDEO("write_file"));
  const conDesc = SPECS.filter((s) => typeof s.description === "string" && s.description.length > 40);
  comprobar("todas se describen al modelo (y avisan el contrato JSON)",
    conDesc.length === SPECS.length && SPECS.every((s) => s.description.includes("JSON")));
}

console.log("\n2. LA TRADUCCIÓN · el esquema R22 no pierde nada");
// ════════════════════════════════════════════════════════════════════════
{
  const muestra = {
    tipo: "object" as const,
    properties: {
      pista_id: { tipo: "string" as const, description: "id de la pista" },
      fps: { tipo: "number" as const, minimo: 1, maximo: 120 },
      modo: { tipo: "string" as const, enum: ["a", "b"] },
      items: { tipo: "array" as const, items: { tipo: "string" as const } },
    },
    required: ["pista_id"],
  };
  const jsonSchema = aJsonSchema(muestra) as any;
  comprobar("tipo español «object» → JSON Schema object", jsonSchema.type === "object");
  comprobar("obligatorios conservados", JSON.stringify(jsonSchema.required) === JSON.stringify(["pista_id"]));
  comprobar("minimo/maximo → minimum/maximum", jsonSchema.properties.fps.minimum === 1 && jsonSchema.properties.fps.maximum === 120);
  comprobar("enum conservado", JSON.stringify(jsonSchema.properties.modo.enum) === JSON.stringify(["a", "b"]));
  comprobar("array con items", jsonSchema.properties.items.type === "array" && jsonSchema.properties.items.items.type === "string");
  comprobar("una herramienta sin esquema devuelve objeto vacío, no undefined",
    (() => { const r: any = aJsonSchema(undefined); return r.type === "object" && Object.keys(r.properties).length === 0; })());
  for (const s of SPECS) {
    const p: any = s.parameters;
    const requeridos: string[] = Array.isArray(p.required) ? p.required : [];
    const huerfanos = requeridos.filter((r) => !(r in p.properties));
    comprobar(`${s.name}: sus obligatorios existen como propiedades`, huerfanos.length === 0, huerfanos.join(", "));
  }
}

console.log("\n3. LA VALIDACIÓN · antes de ffmpeg, con la causa por parámetro");
// ════════════════════════════════════════════════════════════════════════
{
  const e = HERRAMIENTAS["video_render"].esquema;
  const falta = erroresDeArgumentos(e, {});
  comprobar("sin pista_id se rechaza y se nombra el obligatorio", falta.length > 0 && falta.some((m) => m.includes("pista_id")));
  const tipo = erroresDeArgumentos(e, { pista_id: 7 });
  comprobar("un tipo equivocado se explica en español", tipo.some((m) => /se espera texto/.test(m)));
  const bueno = erroresDeArgumentos(e, { pista_id: "p-123-abc0" });
  comprobar("argumentos válidos pasan", bueno.length === 0, bueno.join(" | "));
  const anidado = erroresDeArgumentos(
    { tipo: "object", properties: { opciones: { tipo: "object", properties: { fps: { tipo: "number", minimo: 1 } }, required: ["fps"] } } },
    { opciones: {} },
  );
  comprobar("el anidado también se valida, con su ruta ($.opciones.fps)", anidado.some((m) => m.includes("$.opciones.fps")));
}

console.log("\n4. EL DESPACHO · sin obra no se escribe; con obra, corre en proceso");
// ════════════════════════════════════════════════════════════════════════
{
  const sinObra = json(await ejecutarHerramientaVideo("video_pista_listar", {}, { resolverRaizObra: () => { throw new Error("No hay raíz confirmada en esta sesión."); } }));
  comprobar("sin obra confirmada devuelve ok:false", sinObra?.ok === false);
  comprobar("y el motivo dice que hace falta abrir un trabajo", /obra abierta|trabajo/i.test(String(sinObra?.error)));
  const desconocida = json(await ejecutarHerramientaVideo("no_existe", {}, { resolverRaizObra: () => os.tmpdir() }));
  comprobar("una herramienta desconocida no explota: JSON con la lista", desconocida?.ok === false && Array.isArray(desconocida?.disponibles));
  const invalida = json(await ejecutarHerramientaVideo("video_render", { salida: "x.mp4" }, { resolverRaizObra: () => os.tmpdir() }));
  comprobar("argumentos inválidos: {ok:false, error, causa} sin tocar ffmpeg", invalida?.ok === false && invalida?.error === "argumentos inválidos" && Array.isArray(invalida?.causa));

  const antes = RAIZ;
  const raiz = mkdtempSync(path.join(os.tmpdir(), "cn-video-nativo-"));
  try {
    const r = json(await ejecutarHerramientaVideo("video_pista_listar", {}, { resolverRaizObra: () => raiz }));
    comprobar("con obra, video_pista_listar responde ok:true en proceso", r?.ok === true);
    comprobar("y devuelve una lista (vacía es válida)", Array.isArray(r?.pistas));
    comprobar("declara la raíz donde trabajó", r?.raiz === raiz);
    comprobar("la raíz del proceso se RESTAURA al terminar", RAIZ === antes, `${RAIZ} ≠ ${antes}`);
    comprobar("no escribió nada fuera de .cerebronico (lista vacía = no tocó disco)", !existsSync(path.join(raiz, "salidas")));
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}

console.log("\n5. LOS MANUALES · el modelo sabe cómo se usan");
// ════════════════════════════════════════════════════════════════════════
{
  const sinManual = NOMBRES.filter((n) => !TOOL_MANUALS[n]);
  comprobar("las 25 tienen manual", sinManual.length === 0, sinManual.join(", "));
  for (const n of NOMBRES) {
    const m = TOOL_MANUALS[n];
    const cuerpo = String(m?.body ?? "");
    const problemas: string[] = [];
    if (!m) problemas.push("sin entrada");
    else {
      if (!String(m.title).startsWith(n)) problemas.push("el título no empieza por el nombre");
      if (cuerpo.length < 90) problemas.push(`cuerpo corto (${cuerpo.length})`);
      if (cuerpo.length > 1400) problemas.push(`cuerpo largo (${cuerpo.length})`);
      if ((m.keys || []).length < 3) problemas.push("menos de 3 claves");
      if (!(m.tags || []).includes("manual")) problemas.push("sin tag manual");
      const req: string[] = ((getToolSpec(n)?.parameters as any)?.required ?? []).map(String);
      const faltan = req.filter((p) => !cuerpo.includes(p));
      if (faltan.length) problemas.push(`no nombra: ${faltan.join(", ")}`);
    }
    comprobar(`manual de ${n}`, problemas.length === 0, problemas.join("; "));
  }
}

console.log("\n6. EL CABLEADO · server.ts registra y despacha (no es una promesa en un doc)");
// ════════════════════════════════════════════════════════════════════════
{
  const fs = await import("node:fs");
  const server = fs.readFileSync(path.join(AQUI, "..", "server.ts"), "utf8");
  comprobar("server.ts importa el pack", /from "\.\/src\/engine\/packVideo"/.test(server));
  comprobar("server.ts lo registra al arrancar", /registrarPackVideo\(\);/.test(server));
  comprobar("server.ts lo despacha con la raíz de obra confirmada",
    /ES_HERRAMIENTA_VIDEO\(name\)[\s\S]{0,240}resolveSafePath\("\."\)/.test(server));
  comprobar("el despacho va ANTES del switch del núcleo",
    server.indexOf("ES_HERRAMIENTA_VIDEO(name)") < server.indexOf("switch (name)"));
  const registry = fs.readFileSync(path.join(AQUI, "..", "src", "engine", "toolRegistry.ts"), "utf8");
  comprobar("«video» es pack BUILTIN en el registro", /PACKS_INTEGRADOS = new Set\(\[[^\]]*"video"/.test(registry));
}

console.log(`\n—— videoNativo: ${ok} correctas · ${fallos.length} fallidas ——`);
if (fallos.length) {
  console.log("\nFALLOS:");
  for (const f of fallos) console.log(`  · ${f}`);
}
process.exitCode = fallos.length ? 1 : 0;
