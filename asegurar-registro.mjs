/**
 * asegurar-registro.mjs — QUE LA SUITE NUEVA NO QUEDE HUÉRFANA
 * ============================================================
 *
 * Síntoma que esto arregla: la suite pasa cuando se la llama a mano
 * (`npx tsx tests/plantillasVideo.test.ts`) pero `censoSuites` la denuncia como
 * huérfana porque no figura en `scripts/validar.mjs`. Una suite que existe y no
 * corre nunca es peor que no tenerla: da sensación de cobertura sin cobertura.
 *
 * Hace UNA cosa, idempotente: si la entrada no está, la inserta en el catálogo
 * SUITES (después de `videoNativo`, o al final del array). Antes de guardar
 * compila el resultado con `node --check`: si el archivo quedara roto, no escribe.
 *
 * Uso (desde la raíz de CN1050):  node asegurar-registro.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const RAIZ = process.cwd();
const VALIDAR = path.join(RAIZ, "scripts", "validar.mjs");
const TEST = path.join(RAIZ, "tests", "plantillasVideo.test.ts");
const ID = "plantillasVideo";
const ANCLA = '  { id: "videoNativo"';
const LINEA = `  { id: "${ID}", archivo: "tests/plantillasVideo.test.ts", que: "MANUAL DE TRANSICIONES Y EFECTOS · cada plantilla de manual-motor/plantillas-video se cruza contra el motor real: la herramienta existe, los argumentos pasan el validador del despacho, las transiciones están en la lista blanca y en rango, el plan paga el cruce con silencio, los efectos de imagen producen filtros y los de audio respetan tono/velocidad; además el manual tiene que nombrar las 31 transiciones y todos los campos" },`;

if (!fs.existsSync(TEST)) {
  console.error("✗ No existe tests/plantillasVideo.test.ts: el parche no está aplicado en esta carpeta.");
  process.exit(1);
}
if (!fs.existsSync(VALIDAR)) {
  console.error("✗ No existe scripts/validar.mjs: ¿estás dentro de CN1050?");
  process.exit(1);
}

const original = fs.readFileSync(VALIDAR, "utf8");

// La entrada ya está: nada que hacer. Ojo: buscamos el id, no el nombre del archivo,
// porque una entrada vieja con otro `que` sigue siendo una entrada válida.
if (new RegExp(`id:\\s*"${ID}"`).test(original)) {
  const registrada = /archivo:\s*"tests\/plantillasVideo\.test\.ts"/.test(original);
  if (registrada) {
    console.log("  = la suite ya estaba registrada en scripts/validar.mjs");
    process.exit(0);
  }
  console.log("  ! hay una entrada con ese id pero sin el archivo correcto: la dejo como está y aviso");
  process.exit(1);
}

const lineas = original.split("\n");
let indice = lineas.findIndex((l) => l.trimStart().startsWith(ANCLA.trimStart()));
let como = "después de videoNativo";
if (indice < 0) {
  // Sin ancla: al final del array SUITES (el último `];` del archivo).
  indice = -1;
  for (let i = lineas.length - 1; i >= 0; i--) {
    if (lineas[i].trim() === "];") { indice = i - 1; break; }
  }
  como = "al final del catálogo SUITES";
}
if (indice < 0) {
  console.error("✗ No encontré dónde insertar la entrada. Agregala a mano en scripts/validar.mjs:");
  console.error(LINEA);
  process.exit(1);
}

const nuevas = [...lineas];
nuevas.splice(indice + 1, 0, LINEA);
const resultado = nuevas.join("\n");

// Red de seguridad: si el archivo quedara sintácticamente roto, no se guarda.
const temporal = path.join(RAIZ, "scripts", ".validar-prueba.mjs");
try {
  fs.writeFileSync(temporal, resultado);
  execFileSync(process.execPath, ["--check", temporal], { stdio: "pipe" });
} catch (e) {
  try { fs.unlinkSync(temporal); } catch {}
  console.error("✗ La inserción dejaría scripts/validar.mjs inválido. No toco nada.");
  console.error(String(e?.stderr || e?.message || e).slice(0, 400));
  process.exit(1);
}
try { fs.unlinkSync(temporal); } catch {}

fs.writeFileSync(VALIDAR, resultado);
console.log(`  ✓ suite registrada en scripts/validar.mjs (${como})`);
