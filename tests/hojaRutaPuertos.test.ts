/**
 * hojaRutaPuertos.test.ts — v1.0.50 · EL PUERTO MANDA, LA POSICIÓN NO
 * ============================================================================
 * EL DEFECTO QUE ESTA SUITE HACE IMPOSIBLE. La Hoja de ruta pintaba su bloque de
 * reconexión desde una lista escrita a mano que decía:
 *
 *     { puerto: 5100, quien: "sandbox", para: "la caja de trabajo",
 *       sePierde: "el agente no puede ejecutar lo que escribe" }
 *     { puerto: 5102, quien: "sandbox (respaldo)", ... }
 *
 * Los dos nombres eran falsos. `:5100` es la MEMORIA híbrida (Hindsight) y `:5102`
 * el CREADOR de sitios; el sandbox es `:3500`. Consecuencia real: cuando `:5100`
 * se caía, la hoja anunciaba «se pierde: el agente no puede ejecutar lo que
 * escribe» —una consecuencia del sandbox— y el usuario salía a arreglar el puerto
 * equivocado. Corregir la etiqueta NO puede pintar de verde un servicio caído:
 * por eso la suite comprueba también que `vivo` sale SÓLO de la medición.
 *
 * LA RAÍZ NO ERA ESA LÍNEA, ERA LA FORMA: la asociación se hacía por POSICIÓN.
 * Bastaba que una entrada se filtrara (un puerto apagado a mano, una sonda sin
 * respuesta) para que los nombres se corrieran un lugar y cada fila hablara de
 * otro servicio. Por eso las pruebas de acá no comprueban «una lista», comprueban
 * la PROPIEDAD: **con cualquier combinación de puertos OFF, cada fila conserva su
 * nombre y su consecuencia**. Se prueban los dos casos que el desplazamiento
 * delata:
 *
 *   · :3500 y :5100 OFF a la vez  → los dos que más se confundían;
 *   · sólo uno OFF                → el que deja hueco y corre los índices.
 *
 * PURA: no levanta nada, no toca la red, no escribe disco.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PORTS } from "../src/constants";
import {
  FICHAS_DE_PUERTO,
  fichaDePuerto,
  fichaDeClave,
  claveDePuerto,
  filasDePuertos,
  defectosDelInventario,
  servicioDePuerto,
  etiquetaDePuerto,
} from "../src/engine/mapaPuertos";
import { reconexionDePuertos, type LineaDePuerto } from "../src/engine/hojaDeRuta";

const HERE = path.dirname(fileURLToPath(import.meta.url));

let correctas = 0;
const fallidas: string[] = [];
function comprobar(nombre: string, cond: boolean, detalle = "") {
  if (cond) { correctas++; console.log(`  ✓ ${nombre}`); }
  else { fallidas.push(nombre); console.log(`  ✗ ${nombre} ${detalle ? `→ ${detalle}` : ""}`); }
}
console.log("\n═══ HOJA DE RUTA · MAPA DE PUERTOS (v1.0.50) ═══");

// ── 1) EL INVENTARIO ES UNO Y ESTÁ SANO ────────────────────────────────────
console.log("\n1) el inventario único");
const defectos = defectosDelInventario();
comprobar("el inventario no tiene defectos (puertos únicos, claves coherentes)",
  defectos.length === 0, defectos.join(" · "));
comprobar("están los SIETE puertos de la casa, sin faltar ninguno",
  [PORTS.IDE, PORTS.SANDBOX, PORTS.BRIDGE, PORTS.MEMORY, PORTS.CREATOR, PORTS.CEREBRO, PORTS.OLLAMA]
    .every((p) => !!fichaDePuerto(p)),
  `inventario: ${FICHAS_DE_PUERTO.map((f) => f.puerto).join(", ")}`);
comprobar("los siete salen de PORTS: no hay un número escrito a mano",
  FICHAS_DE_PUERTO.every((f) => Object.values(PORTS).includes(f.puerto as never)));
comprobar("cada clave de telemetría corresponde a su número (port5100 ↔ :5100)",
  FICHAS_DE_PUERTO.every((f) => f.clave === claveDePuerto(f.puerto)));
comprobar("cada ficha dice su nombre y qué se pierde (ninguna fila muda)",
  FICHAS_DE_PUERTO.every((f) => f.servicio.trim().length > 0 && f.sePierde.trim().length > 0));

// ── 2) EL MAPA QUE ESTABA MAL ──────────────────────────────────────────────
console.log("\n2) puerto → servicio → explicación");
comprobar(":3500 es el sandbox / entorno de prueba",
  fichaDePuerto(PORTS.SANDBOX)!.etiqueta === "sandbox" &&
  /sandbox/i.test(servicioDePuerto(PORTS.SANDBOX)) &&
  etiquetaDePuerto(PORTS.SANDBOX) === fichaDePuerto(PORTS.SANDBOX)!.tipo);
comprobar(":5100 es la MEMORIA híbrida (Hindsight), no el sandbox",
  fichaDePuerto(PORTS.MEMORY)!.etiqueta === "memoria" && /memoria/i.test(servicioDePuerto(PORTS.MEMORY)));
comprobar(":5102 es el CREADOR de sitios, no un «sandbox de respaldo»",
  fichaDePuerto(PORTS.CREATOR)!.etiqueta === "creador" && /creador/i.test(servicioDePuerto(PORTS.CREATOR)));
comprobar(":5103 es el motor del cerebro (otro órgano, distinto de :5100)",
  fichaDePuerto(PORTS.CEREBRO)!.etiqueta === "motor" && fichaDePuerto(PORTS.CEREBRO)!.puerto !== PORTS.MEMORY);
comprobar("NINGUNA ficha dice «sandbox» salvo la de :3500",
  FICHAS_DE_PUERTO.filter((f) => /sandbox/i.test(f.servicio) || /sandbox/i.test(f.sePierde)).every((f) => f.puerto === PORTS.SANDBOX));
comprobar("la consecuencia de :5100 es de memoria, no «ejecutar lo que escribe»",
  /memoria/i.test(fichaDePuerto(PORTS.MEMORY)!.sePierde) && !/ejecutar/i.test(fichaDePuerto(PORTS.MEMORY)!.sePierde));
comprobar("la consecuencia del :3500 sí habla de la vista previa",
  /vista previa/i.test(fichaDePuerto(PORTS.SANDBOX)!.sePierde));
comprobar("la clave de telemetría de :5100 es port5100 (no port3500)",
  claveDePuerto(PORTS.MEMORY) === "port5100" && fichaDeClave("port5100")!.puerto === PORTS.MEMORY);
comprobar("un puerto desconocido NO hereda el nombre del vecino",
  fichaDePuerto(9999) === undefined && fichaDeClave("port9999") === undefined);

// ── 3) LAS DOS PRUEBAS DE DESPLAZAMIENTO QUE PIDIÓ EL USUARIO ──────────────
/**
 * Arma las filas con la lista de puertos OFF que se le pase y devuelve, por
 * número de puerto, el nombre y la consecuencia que la hoja va a pintar. Nunca
 * se lee por índice: se lee por `puerto`, que es el punto de la suite.
 */
function filasCon(off: number[]): Map<number, LineaDePuerto> {
  const medido: Record<string, boolean> = {};
  for (const f of FICHAS_DE_PUERTO) medido[f.clave] = !off.includes(f.puerto);
  const filas = filasDePuertos({ medido });
  return new Map(filas.map((f) => [f.puerto, f]));
}

console.log("\n3) :3500 y :5100 OFF a la vez — cada fila conserva nombre y consecuencia");
const dosOff = filasCon([PORTS.SANDBOX, PORTS.MEMORY]);
for (const f of FICHAS_DE_PUERTO) {
  const fila = dosOff.get(f.puerto)!;
  const esperadoOff = f.puerto === PORTS.SANDBOX || f.puerto === PORTS.MEMORY;
  comprobar(`:${f.puerto} conserva su nombre («${f.servicio}»)`,
    !!fila && fila.quien === f.servicio, fila ? `pintó «${fila.quien}»` : "fila ausente");
  comprobar(`:${f.puerto} conserva su consecuencia`,
    !!fila && fila.sePierde === f.sePierde, fila ? `pintó «${fila.sePierde}»` : "fila ausente");
  comprobar(`:${f.puerto} ${esperadoOff ? "OFF" : "OK"} según la medición (no según el inventario)`,
    !!fila && fila.vivo === !esperadoOff, fila ? `vivo=${fila.vivo}` : "fila ausente");
}
comprobar("las filas conservan el ORDEN por número, no el de la muestra",
  Array.from(dosOff.keys()).join(",") === FICHAS_DE_PUERTO.map((f) => f.puerto).join(","));
comprobar("la hoja sigue nombrando siete puertos: ninguno se pierde por estar OFF",
  dosOff.size === FICHAS_DE_PUERTO.length);

console.log("\n3b) sólo uno OFF (cada uno por turno) — no hay corrimiento de índices");
for (const f of FICHAS_DE_PUERTO) {
  const soloUno = filasCon([f.puerto]);
  const mal = FICHAS_DE_PUERTO.filter((g) => {
    const fila = soloUno.get(g.puerto)!;
    return !fila || fila.quien !== g.servicio || fila.sePierde !== g.sePierde || fila.vivo === (g.puerto === f.puerto);
  });
  comprobar(`con sólo :${f.puerto} OFF, los siete conservan SU nombre y SU consecuencia`,
    mal.length === 0,
    mal.length ? `desplazados: ${mal.map((g) => `:${g.puerto}`).join(", ")}` : "");
}
comprobar("con el sandbox OFF, :5100 NO adopta el texto del sandbox",
  filasCon([PORTS.SANDBOX]).get(PORTS.MEMORY)!.sePierde === fichaDePuerto(PORTS.MEMORY)!.sePierde);
comprobar("con la memoria OFF, :3500 NO adopta el texto de la memoria",
  filasCon([PORTS.MEMORY]).get(PORTS.SANDBOX)!.sePierde === fichaDePuerto(PORTS.SANDBOX)!.sePierde);
comprobar("con TODO OFF, las siete filas siguen siendo las siete (ni una de más ni de menos)",
  filasCon(FICHAS_DE_PUERTO.map((f) => f.puerto)).size === FICHAS_DE_PUERTO.length &&
  filasCon([]).size === FICHAS_DE_PUERTO.length);

// ── 4) LA MEDICIÓN NO SE TOCÓ PARA ARREGLAR LA ETIQUETA ────────────────────
console.log("\n4) el nombre no cambia la salud del puerto");
comprobar("un :5100 OFF se pinta vivo=false aunque se llame «Memoria»",
  filasCon([PORTS.MEMORY]).get(PORTS.MEMORY)!.vivo === false);
comprobar("y sin medición NO se pinta verde: queda «sin responder ahora»",
  filasDePuertos({ medido: {} }).every((f) => f.vivo === false));
comprobar("el interruptor «apagado» no lo convierte en vivo",
  filasDePuertos({ medido: { port5100: false }, interruptores: { port5100: "apagado" } })
    .find((f) => f.puerto === PORTS.MEMORY)!.vivo === false);
comprobar("la hoja dice «apagado a mano», no «está abajo», cuando es orden del usuario",
  /apagado a mano/.test(reconexionDePuertos(
    filasDePuertos({ medido: { port5100: false }, interruptores: { port5100: "apagado" } }),
  ).map((r) => r.texto).join(" ")));
comprobar("y un :5100 caído de verdad se anuncia con su nombre y su consecuencia",
  (() => {
    const r = reconexionDePuertos(filasDePuertos({ medido: { port5100: false } }))
      .filter((x) => x.texto.includes(":5100"));
    return r.length === 1 && /Memoria/i.test(r[0].texto) && /memoria/i.test(r[0].texto) && !/sandbox/i.test(r[0].texto);
  })());

// ── 5) LA CARA NO VUELVE A ESCRIBIR SU PROPIA LISTA ────────────────────────
console.log("\n5) el panel consume el inventario y no una lista paralela");
const panel = fs.readFileSync(path.join(HERE, "..", "src", "components", "PlanificationPanel.tsx"), "utf-8");
const codigo = panel.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
comprobar("el panel importa el inventario (filasDePuertos)", /from "\.\.\/engine\/mapaPuertos"/.test(codigo));
comprobar("el panel YA NO declara su propia lista de puertos", !/const PUERTOS\s*:/.test(codigo));
comprobar("el panel no asocia nombres por posición (nada de PUERTOS[i])", !/PUERTOS\s*\[/.test(codigo) && !/PUERTOS\.map\(\(p\)/.test(codigo));
comprobar("el nombre falso «sandbox» no vive en el panel", !/quien:\s*"sandbox"/.test(codigo));
comprobar("el entorno de prueba (:3500) se nombra por la ficha, no por un find a mano",
  /etiquetaDePuerto\(PORTS\.SANDBOX\)/.test(codigo));
comprobar("la suite vieja ya no consagra la etiqueta falsa",
  !/quien:\s*"sandbox"/.test(fs.readFileSync(path.join(HERE, "hojaDeRuta.test.ts"), "utf-8")));

console.log(`\n${fallidas.length === 0 ? "VEREDICTO: TODO CORRECTO" : "VEREDICTO: HAY FALLAS"}`);
console.log(`${correctas} correctas · ${fallidas.length} fallidas`);
if (fallidas.length) process.exitCode = 1;
