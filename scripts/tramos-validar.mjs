/**
 * tramos-validar.mjs — corre el catálogo OFICIAL de scripts/validar.mjs por tramos.
 * -----------------------------------------------------------------------------
 * POR QUÉ EXISTE: el catálogo se lee del mismo fichero que usa `npm run validar`
 * (misma lista, mismo tsx, mismo criterio de recuento copiado de `extraer`).
 * Sirve sólo para entornos donde una corrida única excede el tiempo máximo de
 * un comando; el veredicto de una sola pasada sigue siendo `npm run validar`.
 *
 *     node scripts/tramos-validar.mjs 0 70
 *     node scripts/tramos-validar.mjs 70 140
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fuente = readFileSync(path.join(RAIZ, "scripts/validar.mjs"), "utf8");
const lista = fuente.slice(fuente.indexOf("const SUITES = ["), fuente.indexOf("const PLAN"));
const SUITES = [...lista.matchAll(/\{ id: "([^"]+)", archivo: "([^"]+)"/g)].map((m) => ({ id: m[1], archivo: m[2] }));
const desde = Number(process.argv[2] || 0);
const hasta = Number(process.argv[3] || SUITES.length);
const cli = path.join(RAIZ, "node_modules/tsx/dist/cli.mjs");
const limpiar = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");

function extraer(salida, id) {
  if (id === "roundtrip") return { ok: Number((salida.match(/(\d+)\s+perfectas/) || [])[1] || 0), mal: Number((salida.match(/(\d+)\s+SILENCIOSAS/) || [])[1] || 0) };
  let ok = Number((salida.match(/(\d+)\s+correctas/) || [])[1] || 0);
  if (ok === 0) ok = Number((salida.match(/(\d+)\s+comprobaciones OK/) || [])[1] || 0) || Number((salida.match(/(\d+)\s+PASS/) || [])[1] || 0) || Number((salida.match(/(\d+)\/\d+ comprobaciones en verde/) || [])[1] || 0);
  if (ok === 0) ok = Number((salida.match(/(\d+)\s+pasan/) || [])[1] || 0);
  const mm = ok === 0 ? salida.match(/(\d+)\/(\d+)\s+(?:comprobaciones\s+)?en verde/) : null;
  if (mm) ok = Number(mm[1]);
  let mal = Number((salida.match(/(\d+)\s+fallidas/) || [])[1] || 0);
  if (mal === 0 && mm) mal = Math.max(0, Number(mm[2]) - Number(mm[1]));
  if (mal === 0) mal = Number((salida.match(/(\d+)\s+fallan/) || [])[1] || 0) || Number((salida.match(/(\d+)\s+en rojo/) || [])[1] || 0);
  const verdes = (salida.match(/^\s*✓/gm) || []).length;
  return { ok: Math.max(ok, verdes), mal };
}

let ok = 0, mal = 0;
const rojas = [];
for (const s of SUITES.slice(desde, hasta)) {
  const r = spawnSync(process.execPath, [cli, path.join(RAIZ, s.archivo)], { cwd: RAIZ, encoding: "utf-8", env: { ...process.env, FORCE_COLOR: "1" } });
  const salida = limpiar(`${r.stdout || ""}\n${r.stderr || ""}`);
  const c = extraer(salida, s.id);
  const muerta = r.status !== 0 && c.mal === 0;
  ok += c.ok; mal += c.mal + (muerta ? 1 : 0);
  if (muerta || c.ok === 0) rojas.push({ id: s.id, status: r.status, ok: c.ok, mal: c.mal, cola: salida.split("\n").filter((l) => /✗|FALLO|Error|Cannot find|MODULE_NOT_FOUND/.test(l)).slice(-6) });
  console.log(`${s.id.padEnd(12)} ${String(c.ok).padStart(4)} ok ${String(c.mal).padStart(2)} mal  exit ${r.status}${muerta ? "  MUERTA A MITAD" : ""}`);
}
console.log(JSON.stringify({ desde, hasta, suites: Math.min(hasta, SUITES.length) - desde, total: SUITES.length, ok, mal, rojas }));
if (mal > 0) process.exitCode = 1;
