/**
 * plantillasVideo.test.ts — LAS PLANTILLAS DEL MANUAL NO PUEDEN MENTIR
 * ==================================================================
 *
 * Un manual con ejemplos que no corren es peor que no tener manual: el usuario
 * copia, falla, y aprende a desconfiar de la documentación. Esta suite cruza
 * cada plantilla de `manual-motor/plantillas-video/` contra el MOTOR REAL:
 *
 *   1. el `herramienta` existe en el pack `video`;
 *   2. el `argumentos` pasa el mismo validador que usa el despacho nativo
 *      (`erroresDeArgumentos`): el mismo que rechaza antes de ffmpeg;
 *   3. las transiciones pedidas están en la lista blanca y en rango;
 *   4. el plan de transiciones se aplica sobre una pista de 5 clips con aire
 *      real en cada frontera y paga el cruce con silencio;
 *   5. los efectos de imagen producen filtros de verdad;
 *   6. los efectos de audio respetan las dos verdades: `tono` conserva la
 *      duración, `velocidad` la declara;
 *   7. el manual nombra las 31 transiciones y todos los campos de efectos
 *      (si el código agrega una y el manual no la cuenta, esto se pone rojo).
 *
 * Sin ffmpeg y sin red: texto contra código. El render real lo cubren
 * `probar-render-r21/r22` y `PROBAR-R22.cmd`.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { HERRAMIENTAS } from "../scripts/video-herramientas";
import { erroresDeArgumentos } from "../src/engine/video/esquemaNativo";
import { TRANSICIONES_VALIDAS, planificarTransiciones } from "../src/engine/video/transiciones";
import { cadenaEfectosVideo, type EfectosVideo } from "../src/engine/video/efectos";
import { cadenaAudioFx, type OpcionesAudioFx } from "../src/engine/video/audiofx";
import type { Pista } from "../src/engine/video/pista";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(RAIZ, "manual-motor", "plantillas-video");
const MANUAL = path.join(RAIZ, "manual-motor", "MANUAL-VIDEO-TRANSICIONES-Y-EFECTOS.md");

let correctas = 0;
const fallos: string[] = [];
const comprobar = (que: string, cond: unknown, detalle?: string) => {
  if (cond) { correctas++; console.log(`  ✓ ${que}`); }
  else { fallos.push(que + (detalle ? ` — ${detalle}` : "")); console.log(`  ✗ ${que}${detalle ? " — " + detalle : ""}`); }
};

/** Pista sintética: 5 clips de 2,5 s (57 frames de voz + 18 de aire) a 30 fps. */
function pistaDePrueba(): Pista {
  const fps = 30;
  const clips = Array.from({ length: 5 }, (_, i) => ({
    id: `e0${i + 1}`, escena: `escena ${i + 1}`,
    fuente: { tipo: "imagen", valor: `e0${i + 1}.png` } as any,
    desde: (i * 75) / fps, hasta: ((i + 1) * 75) / fps, frames: 75, movimiento: false,
  }));
  const tramos = clips.flatMap((c) => ([
    { clave: c.id, segundos: 45 / fps, frames: 45, silencio: false, texto: "línea" },
    { clave: `${c.id}-aire`, segundos: 30 / fps, frames: 30, silencio: true },
  ]));
  return { fps, ancho: 1280, alto: 720, duracion: 375 / fps, framesTotales: 375, clips, tramos, subtitulos: [] } as Pista;
}

const archivos = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();
console.log(`\n1) Las plantillas existen y se pueden leer (${archivos.length})\n`);
comprobar("hay al menos 10 plantillas", archivos.length >= 10, `${archivos.length}`);

interface Plantilla {
  id: string; herramienta: string; argumentos: Record<string, unknown>;
  cuando?: string; mirar?: string;
}
const plantillas: Plantilla[] = [];
for (const f of archivos) {
  try {
    const p = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")) as Plantilla;
    plantillas.push(p);
    comprobar(`${f}: JSON válido y con id`, !!p.id && !!p.herramienta && !!p.argumentos);
  } catch (e: any) {
    comprobar(`${f}: JSON válido`, false, String(e?.message ?? e));
  }
}

console.log("\n2) Cada plantilla apunta a una herramienta REAL y pasa su esquema\n");
for (const p of plantillas) {
  const h = (HERRAMIENTAS as any)[p.herramienta];
  comprobar(`${p.id}: la herramienta «${p.herramienta}» existe`, !!h);
  if (!h) continue;
  const errores = erroresDeArgumentos(h.esquema, p.argumentos as any) as string[];
  comprobar(`${p.id}: los argumentos pasan el validador del motor`, errores.length === 0, errores.join(" | "));
  comprobar(`${p.id}: dice cuándo usarla y qué mirar`, !!p.cuando && !!p.mirar);
}

console.log("\n3) Las transiciones están en la lista blanca y en rango\n");
for (const p of plantillas.filter((x) => (x.argumentos as any).transicion)) {
  const t = (p.argumentos as any).transicion;
  comprobar(`${p.id}: «${t.nombre}» es una transición válida`, (TRANSICIONES_VALIDAS as readonly string[]).includes(t.nombre), String(t.nombre));
  comprobar(`${p.id}: duración ${t.duracion}s dentro de 0.03..3`, t.duracion >= 0.03 && t.duracion <= 3);
  if (t.modo) comprobar(`${p.id}: modo «${t.modo}» válido`, ["auto", "estricto"].includes(t.modo));
}

console.log("\n4) El plan de transiciones se aplica y paga el cruce con silencio\n");
for (const p of plantillas.filter((x) => (x.argumentos as any).transicion)) {
  const op = (p.argumentos as any).transicion;
  const plan = planificarTransiciones(pistaDePrueba(), { nombre: op.nombre, duracion: op.duracion, modo: op.modo ?? "auto", fronteras: op.fronteras });
  comprobar(`${p.id}: el plan es coherente`, plan.ok, plan.errores.join(" | "));
  comprobar(`${p.id}: frames de cruce ≥ 1`, plan.framesOverlap >= 1, `${plan.framesOverlap}`);
  comprobar(`${p.id}: aplica al menos una frontera y ninguna queda sin motivo`, plan.aplicadas.length >= 1 && plan.omitidas.every((o) => !!o.motivo), `aplicadas ${plan.aplicadas.length} · omitidas ${plan.omitidas.length}`);
  // `framesTotales` ya viene con los cruces descontados: duración y frames tienen que cuadrar.
  comprobar(`${p.id}: la duración final cuadra con los frames`, Math.abs(plan.duracion - plan.framesTotales / 30) < 1e-6, `${plan.duracion}`);
  comprobar(`${p.id}: los cruces acortan la línea de tiempo`, plan.aplicadas.length === 0 || plan.duracion < 12.5, `${plan.duracion}`);
}

console.log("\n5) Los efectos de imagen producen filtros de verdad\n");
for (const p of plantillas.filter((x) => (x.argumentos as any).efectos)) {
  const ef = (p.argumentos as any).efectos as EfectosVideo;
  const r = cadenaEfectosVideo(ef, { ancho: 1920, alto: 1080 }, 60);
  comprobar(`${p.id}: sin errores de efectos`, r.errores.length === 0, r.errores.join(" | "));
  comprobar(`${p.id}: produce al menos un filtro`, r.filtros.length > 0 || !!r.marcaImagen, `${r.filtros.length}`);
}

console.log("\n6) Los efectos de audio respetan las dos verdades\n");
for (const p of plantillas.filter((x) => x.herramienta === "audio_procesar")) {
  const fx = (p.argumentos as any).fx as OpcionesAudioFx;
  const c = cadenaAudioFx(fx, 30);
  comprobar(`${p.id}: cadena de audio sin errores`, c.errores.length === 0, c.errores.join(" | "));
  comprobar(`${p.id}: cadena no vacía`, c.filtros.length > 0, `${c.filtros.length}`);
  if (fx.tono && !fx.velocidad) {
    comprobar(`${p.id}: tono ${fx.tono} conserva la duración`, Math.abs(c.duracionRelativa - 1) < 1e-9, `${c.duracionRelativa}`);
  }
  if (fx.velocidad) {
    comprobar(`${p.id}: velocidad ${fx.velocidad} declara la duración`, Math.abs(c.duracionRelativa - 1 / fx.velocidad) < 1e-6, `${c.duracionRelativa}`);
  }
}

console.log("\n7) El manual cubre lo que el código ofrece (sin deriva)\n");
const manual = fs.readFileSync(MANUAL, "utf8");
comprobar("el manual existe y tiene cuerpo", manual.length > 4000, `${manual.length}`);
const faltanTransiciones = TRANSICIONES_VALIDAS.filter((t) => !manual.includes(t));
comprobar("el manual nombra las 31 transiciones", faltanTransiciones.length === 0, faltanTransiciones.join(", "));
for (const campo of ["fundidoEntrada", "fundidoSalida", "brillo", "contraste", "saturacion", "gamma", "vineta", "recuadro", "marcaDeAgua"]) {
  comprobar(`el manual documenta «${campo}»`, manual.includes(campo));
}
for (const campo of ["altaPasada", "bajaPasada", "ecualizacion", "compresor", "puerta", "eco", "reverberacion", "tono", "velocidad", "normalizacion", "radio"]) {
  comprobar(`el manual documenta el efecto de audio «${campo}»`, manual.includes(campo));
}
comprobar("el manual remite a las plantillas", manual.includes("plantillas-video"));

console.log(`\n═══ PLANTILLAS DE VIDEO: ${correctas} correctas · ${fallos.length} fallidas ═══\n`);
if (fallos.length) {
  console.log("FALLOS:");
  for (const f of fallos) console.log("  · " + f);
  process.exit(1);
}
