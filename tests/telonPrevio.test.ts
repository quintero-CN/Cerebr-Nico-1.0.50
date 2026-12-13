// tests/telonPrevio.test.ts — v1.0.49 UI: el telón previo NO puede tapar una interfaz ya montada.
//
// Defecto real encontrado al revisar el build precompilado: el vigilante vanilla de
// index.html pintaba su capa a pantalla completa (z-index 2147483647) en DOMContentLoaded
// sin mirar si #root YA tenía hijos. Con los bundles de dist/ el montaje de React gana la
// carrera, el MutationObserver se instala cuando ya no habrá más mutaciones y la capa se
// queda encima: la app está construida y el usuario ve «CerebroNico arrancando motor».
//
// Estas vallas son de TEXTO sobre el archivo real (la casa no tiene navegador en el ritual),
// pero fijan las dos condiciones que hacen imposible el bloqueo: no pintar si ya hay hijos y
// retirar la capa si al empezar a observar ya los había.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const html = readFileSync(fileURLToPath(new URL("../index.html", import.meta.url)), "utf-8");
let ok = 0, fail = 0;
const c = (nombre: string, cond: boolean, detalle = "") => {
  if (cond) { ok++; console.log("  ✓ " + nombre); }
  else { fail++; console.log("  ✗ " + nombre + (detalle ? " · " + detalle : "")); }
};

const cuerpoPintar = html.slice(html.indexOf("function pintarPre()"), html.indexOf("function quitarPre()"));
c("pintarPre no pinta si #root ya tiene hijos", /if\s*\(\s*!rootVacio\(\)/.test(cuerpoPintar), cuerpoPintar.split("\n")[1]);

const cuerpoObservar = html.slice(html.indexOf("function observar()"), html.indexOf("function pintarDiag()"));
c("observar retira la capa si al instalarse ya habia hijos", /if\s*\(\s*r\.childElementCount\s*>\s*0\s*\)\s*\{\s*quitarPre\(\)/.test(cuerpoObservar));
c("observar sigue mirando mutaciones cuando esta vacio", /MutationObserver/.test(cuerpoObservar) && /r\.childElementCount\s*>\s*0/.test(cuerpoObservar));
const quitar = html.slice(html.indexOf("function quitarPre()"), html.indexOf("function rootVacio()"));
c("quitarPre es idempotente y no rompe si ya no hay capa", /if\s*\(\s*!pre\s*\)\s*return/.test(quitar) && /parentNode\.removeChild/.test(quitar));
c("la capa previa conserva su diagnostico de rescate", /cn-vigia-reintentar/.test(html) && /pintarDiag/.test(html));
c("el pre-arranque NO se pinta dos veces", /rootVacio\(\) \|\| pre \|\| !document\.body/.test(cuerpoPintar));

console.log(`\n═══ TELON PREVIO (v1.0.49 UI): ${ok} correctas · ${fail} fallos ═══`);
if (fail > 0) process.exit(1);
