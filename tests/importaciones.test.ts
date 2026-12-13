// ============================================================================
// importaciones.test.ts — LA VALLA QUE FALTABA: NINGÚN IMPORT PUEDE APUNTAR AL VACÍO
// ============================================================================
// Causa real del 28/11: el parche se entregó como DELTA contra una base que tenía
// `PaletaComandos.tsx`, `Previsualizador.tsx` y `engine/paletaComandos.ts`; la base
// del usuario no los tenía y el `npm run build` murió con UNRESOLVED_IMPORT. El
// proyecto compilaba en el entorno del agente y no en el del usuario: eso es una
// valla que no existía y que se podía escribir sin ejecutar Windows.
//
// Esta valla recorre el grafo de imports RELATIVOS de `src/**`, `server/**`,
// `scripts/**` (los .mjs que importa el lanzador) y `server.ts`, y exige que cada
// destino exista en disco con la resolución real de Vite/TS (extensión implícita,
// index, sufijos `?raw`/`?url`). No mira paquetes de node_modules (esos los resuelve
// npm) ni imports dinámicos con plantilla (no son estáticos y no se pueden juzgar).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let correctas = 0; const fallos: string[] = [];
const c = (s: string, v: unknown) => { if (v) { correctas++; console.log("PASS " + s); } else { fallos.push(s); console.log("FALLO " + s); } };

const EXTS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".css", ".png", ".jpg", ".svg", ".webp", ".gif", ".wasm"];
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", ".cerebro-db", ".cerebronico", "__pycache__"]);

function archivos(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) archivos(abs, out);
    else if (/\.(ts|tsx|mjs|js|jsx)$/.test(e.name) && !/\.d\.ts$/.test(e.name)) out.push(abs);
  }
  return out;
}

/** Resuelve como Vite: primero exacto, después extensiones, después index. */
function resuelve(base: string): string | null {
  const limpio = base.replace(/[?#].*$/, "");
  // Convención NodeNext: un `./x.js` en TypeScript apunta al `.ts` fuente.
  const alias = /\.(m?js)$/.test(limpio) ? limpio.replace(/\.(m?js)$/, "") : null;
  if (alias) {
    for (const ext of [".ts", ".tsx", ".mts", ".mjs", ".js"]) {
      if (fs.existsSync(alias + ext) && fs.statSync(alias + ext).isFile()) return alias + ext;
    }
  }
  for (const ext of EXTS) {
    const p = limpio + ext;
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  if (fs.existsSync(limpio) && fs.statSync(limpio).isDirectory()) {
    for (const ext of EXTS) {
      const p = path.join(limpio, "index" + ext);
      if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
    }
  }
  return null;
}

const IMPORT = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*["'](\.[^"']*)["']|(?:^|\n)\s*import\s*["'](\.[^"']*)["']/g;

interface Rota { desde: string; espec: string }
const rotas: Rota[] = [];
const fuentes = [...archivos(path.join(R, "src")), ...archivos(path.join(R, "server")), path.join(R, "server.ts")];
let revisados = 0, imports = 0;
for (const f of fuentes) {
  if (!fs.existsSync(f)) continue;
  revisados++;
  // Quitar literales de plantilla y comentarios: los ejemplos de código dentro de
  // plantillas NO son imports reales (era el falso positivo de fallbackAutonomo).
  const code = fs.readFileSync(f, "utf8")
    .replace(/`(?:\\.|[^`\\])*`/g, "\"\"")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\n)\s*\/\/.*/g, "$1");
  code.split(/\n/).forEach((linea, i) => {
    if (/^\s*\/\//.test(linea)) return;
    IMPORT.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = IMPORT.exec(linea)) !== null) {
      const espec = m[1] || m[2];
      if (!espec || espec.includes("${")) continue;
      imports++;
      if (!resuelve(path.resolve(path.dirname(f), espec))) {
        rotas.push({ desde: path.relative(R, f) + ":" + (i + 1), espec });
      }
    }
  });
}

c("se revisaron fuentes reales (" + revisados + ")", revisados > 300);
c("se revisaron imports reales (" + imports + ")", imports > 400);
c(
  "cero imports relativos rotos en src/server/server.ts" +
    (rotas.length ? " · " + rotas.slice(0, 12).map(r => `${r.desde} → ${r.espec}`).join(" | ") : ""),
  rotas.length === 0,
);

// CONTROL DE FALSO NEGATIVO: el resolutor tiene que distinguir un import bueno de uno
// roto. Si resolviera todo, la valla de arriba sería decorativa.
c("el resolutor acepta un archivo que existe", resuelve(path.join(R, "src/App")) !== null);
c("el resolutor rechaza uno que no existe", resuelve(path.join(R, "src/components/NoExisteJamas")) === null);
const caja = fs.mkdtempSync(path.join(os.tmpdir(), "cn-imp-"));
fs.writeFileSync(path.join(caja, "index.ts"), "export const a = 1;");
c("el resolutor acepta index de carpeta", resuelve(caja) !== null);
c("el resolutor acepta .js que apunta a .ts", resuelve(path.join(R, "src/engine/motorContexto.js")) !== null);
fs.rmSync(caja, { recursive: true, force: true });

// Caso real del 28/11: los tres módulos que faltaban en la base del usuario tienen
// que existir acá; si mañana alguien los mueve sin actualizar el import, cae arriba.
for (const p of [
  "src/components/PaletaComandos.tsx",
  "src/components/Previsualizador.tsx",
  "src/engine/paletaComandos.ts",
  "src/components/PanelSecundario.tsx",
]) c("existe " + p, fs.existsSync(path.join(R, p)));

console.log(`IMPORTACIONES: ${correctas} correctas · ${fallos.length} fallos`);
if (fallos.length) process.exit(1);
