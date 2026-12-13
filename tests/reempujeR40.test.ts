/**
 * reempujeR40.test.ts — EL RE-EMPUJE NO MANDA A CONSTRUIR UN INFORME (R40)
 * ========================================================================
 * RAÍZ medida (sesión 1796695130838, deepseek-v4.1-flash:1017, «Agente PC ON»):
 * el modelo entregó un informe de solo lectura, correcto y cerrado, y el motor
 * le inyectó como si fuera el usuario:
 *
 *   «ACCIÓN AHORA: … FASE DEL TURNO: CREAR. … REVISAR PARA VALIDAR … VALIDÁ el
 *    proyecto con run_tests o run_command «npm run validar» …»
 *
 * El log decía el motivo exacto: «anuncio sin acción (el texto se corta a mitad
 * de frase) — re-empuje 1/3». El texto NO se había cortado: tenía un «…» en el
 * medio. `RE_CORTE` probaba la alternancia `…` sin anclar, así que cualquier
 * prosa con puntos suspensivos se declaraba truncada. El re-empuje hacía el
 * resto: pedía CREAR y validar en un turno que solo había leído.
 *
 * Lo que se fija aquí:
 *   1. el «…» interno ya no simula un corte, el de la cola sí;
 *   2. sin obra escrita, la directiva NO manda a crear ni a validar;
 *   3. con obra escrita, la directiva es BYTE A BYTE la de antes (cero regresión);
 *   4. la entrega por partes (B3) tampoco se arma sobre un informe largo.
 */
import { readFileSync } from "node:fs";
import {
  motivoDeParada,
  pedidoDeSoloLectura,
  directivaDeContinuacion,
  directivaDeReanudacion,
} from "../src/engine/bucleAutonomo";

let ok = 0, mal = 0;
const fallos: string[] = [];
function comprobar(nombre: string, cond: boolean, detalle = ""): void {
  if (cond) { ok++; console.log(`  \u2713 ${nombre}`); }
  else { mal++; fallos.push(nombre + (detalle ? ` :: ${detalle}` : "")); console.log(`  \u2717 ${nombre} ${detalle}`); }
}

comprobar("pedido de lectura explícito reconocido", pedidoDeSoloLectura("Revisá en modo estrictamente de solo lectura."));
comprobar("construcción no se confunde con lectura", !pedidoDeSoloLectura("Creá una página. No ejecutes pruebas."));

console.log("\n[1] El «…» interno no es un corte (RAÍZ del re-empuje fantasma)");
{
  // Recorte textual del informe real que disparó el re-empuje.
  const informe =
    "Lo que puedo COMPROBAR ahora: `:3500` sí está escuchando (hoy). " +
    "Herramientas bloqueadas por lista blanca: `powershell`, `certutil` e `if` de CMD… " +
    "no re-sondeé los nueve endpoints.\n\nInforme cerrado.";
  comprobar("informe con «…» en el medio CIERRA (antes: «el texto se corta a mitad de frase»)",
    motivoDeParada(informe, []) === null, String(motivoDeParada(informe, [])));

  const cola = "Sigo con el siguiente módulo: revisaré el archivo y…";
  comprobar("texto que TERMINA en «…» sigue siendo corte",
    motivoDeParada(cola, []) === "el texto se corta a mitad de frase",
    String(motivoDeParada(cola, [])));

  comprobar("texto que termina en dos puntos sigue siendo corte",
    motivoDeParada("Los cambios son los siguientes:", []) !== null);
}

console.log("\n[2] Sin obra escrita: ni CREAR ni npm run validar");
{
  const sinObra = directivaDeReanudacion(0, false);
  comprobar("no nombra la fase CREAR", !/CREAR/.test(sinObra));
  comprobar("no exige «npm run validar»", !/npm run validar/.test(sinObra));
  comprobar("no manda a revisar cambios inexistentes", !/revisar_cambios/.test(sinObra));
  comprobar("no ordena crear antes de pensar", !/antes de crear/.test(sinObra));
  comprobar("manda a entregar y cerrar", /ENTREG/i.test(sinObra) && /cerr/i.test(sinObra));
  comprobar("conserva el alcance: no autoriza crear ni reparar", /no crees archivos/i.test(sinObra) || /No crees archivos/i.test(sinObra));
  comprobar("no escala a avisos más duros cuando no hay obra",
    directivaDeReanudacion(1, false) === sinObra && directivaDeReanudacion(2, false) === sinObra);
}

console.log("\n[3] Con obra escrita: texto idéntico al de antes (cero regresión)");
{
  const antes = directivaDeContinuacion([], null);
  comprobar("el re-empuje #0 por defecto es la directiva histórica",
    directivaDeReanudacion(0) === antes);
  comprobar("la directiva con obra sigue diciendo FASE DEL TURNO: CREAR",
    /FASE DEL TURNO: CREAR\./.test(antes));
  comprobar("la directiva con obra sigue pidiendo validar con npm run validar",
    /npm run validar/.test(antes));
  comprobar("la directiva con obra sigue pidiendo revisar_cambios",
    /revisar_cambios/.test(antes));
  comprobar("hayObra=true explícito == default", directivaDeContinuacion([], null, "crear", 0, "", true) === antes);
  comprobar("la escalera de 3 avisos sigue viva para obra real",
    /SEGUNDO AVISO/.test(directivaDeReanudacion(1)) && /ÚLTIMO AVISO/.test(directivaDeReanudacion(2)));
}

console.log("\n[4] Pero un turno sin escrituras no pide validar aunque la fase sea crear");
{
  const sinObra = directivaDeContinuacion([], null, "crear", 0, "", false);
  comprobar("sin obra: no manda npm run validar", !/npm run validar/.test(sinObra));
  comprobar("sin obra: no manda revisar_cambios", !/revisar_cambios/.test(sinObra));
  comprobar("sin obra: deja la salida honesta en texto", /ENTREGÁ el resultado completo en texto/i.test(sinObra));
  comprobar("reparar sigue intacto (no depende de hayObra)", /FASE DEL TURNO: REPARAR/.test(directivaDeContinuacion([], null, "reparar", 0, "", false)));
}

console.log("\n[5] Vallas en el código: B3 no se arma sobre un informe largo");
{
  const ciclo = readFileSync("server/cicloOpenAICompat.ts", "utf8");
  comprobar("B3 exige escrituras reales (escriturasOk > 0)",
    /escriturasOk\s*>\s*0\s*&&\s*tareaPareceGrande\(escriturasOk, continuacionesCorte\)/.test(ciclo));
  comprobar("el re-empuje conserva el permiso del pedido original",
    /directivaDeReanudacion\(reempujes,\s*!pedidoSoloLectura\)/.test(ciclo));
}

console.log("\n" + "─".repeat(56));
console.log(`═══ RE-EMPUJE R40: ${ok} correctas · ${mal} fallidas ═══`);
if (mal) { console.log("FALLOS:"); for (const f of fallos) console.log("  · " + f); }
console.log("─".repeat(56));
if (mal) process.exit(1);
