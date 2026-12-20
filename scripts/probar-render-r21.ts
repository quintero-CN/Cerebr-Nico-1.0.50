/**
 * probar-render-r21.ts — PRUEBA DE SINCRONÍA CON FFMPEG DE VERDAD (R21)
 * =====================================================================
 *
 * No simula: renderiza un MP4 con tres imágenes de color y dos beeps separados
 * por un silencio, y después MIDE el archivo resultante:
 *
 *   1. El silencio tiene que empezar en 1,000 s y terminar en 2,000 s (±1 frame).
 *   2. A los 0,5 s tiene que haber rojo, a los 1,5 s verde y a los 2,5 s azul.
 *
 * Si el audio se corriera aunque sea dos frames, o si una imagen entrara en el
 * hueco de otra, esto se pone rojo con el número medido.
 *
 *   npx tsx scripts/probar-render-r21.ts
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";

import { construirPista, type EscenaResuelta } from "../src/engine/video/pista";
import { comandoRender, lineaRender } from "../src/engine/video/render";
import { parsearSilencios } from "../src/engine/video/marcas";
import { interpretarFfprobe, verificarSalida, todoVerde, argumentosFrame } from "../src/engine/video/verificar";

const CARPETA = ".r21-prueba-render";
const FPS = 30;
const TOLERANCIA = 1 / FPS;

function correr(bin: string, args: string[], buffer = false) {
  const r = spawnSync(bin, args, { timeout: 300_000, maxBuffer: 128 * 1024 * 1024, encoding: buffer ? "buffer" : "utf8", windowsHide: true });
  return { ok: r.status === 0 && !r.error, salida: String(r.stdout ?? ""), error: String(r.stderr ?? ""), bytes: r.stdout as unknown as Buffer };
}

let ok = 0;
const fallos: string[] = [];
function c(nombre: string, condicion: boolean, detalle = ""): void {
  if (condicion) { ok += 1; return; }
  fallos.push(`${nombre}${detalle ? ` — ${detalle}` : ""}`);
}

if (!correr("ffmpeg", ["-version"]).ok) {
  console.log("No hay ffmpeg en el PATH: esta prueba necesita ffmpeg y ffprobe.");
  process.exit(2);
}
mkdirSync(CARPETA, { recursive: true });

// Material: dos beeps de 1 s y tres colores.
const beep = `${CARPETA}/beep.wav`;
if (!existsSync(beep)) correr("ffmpeg", ["-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=1:sample_rate=48000", "-ac", "1", beep]);
const colores = ["#c0392b", "#27ae60", "#2c3e50"];
colores.forEach((color, i) => {
  const p = `${CARPETA}/c${i + 1}.png`;
  if (!existsSync(p)) correr("ffmpeg", ["-y", "-f", "lavfi", "-i", `color=c=${color}:s=1280x720`, "-frames:v", "1", p]);
});

// beep 1 s · silencio 1 s · beep 1 s
const escenas: EscenaResuelta[] = [
  { id: "e1", fuente: { modo: "subida", ruta: `${CARPETA}/c1.png`, tipo: "imagen" }, tramos: [{ id: "a1", segundos: 1, texto: "uno" }] },
  { id: "e2", fuente: { modo: "subida", ruta: `${CARPETA}/c2.png`, tipo: "imagen" }, tramos: [], segundosMudos: 1 },
  { id: "e3", fuente: { modo: "subida", ruta: `${CARPETA}/c3.png`, tipo: "imagen" }, tramos: [{ id: "a2", segundos: 1, texto: "dos" }] },
];
const armado = construirPista(escenas, { fps: FPS, ancho: 1280, alto: 720 });
c("la pista se arma (3 s, 90 frames)", armado.ok && armado.pista?.framesTotales === 90, armado.errores.join(" | "));
if (!armado.ok || !armado.pista) { console.log(fallos.join("\n")); process.exit(1); }
const pista = armado.pista;

const medios = escenas.map((e) => ({ escena: e.id, ruta: e.fuente.ruta!, tipo: "imagen" as const, duracionFuente: null }));
const salida = `${CARPETA}/prueba-sync.mp4`;
const cmd = comandoRender(pista, { salida, medios, wavs: { a1: beep, a2: beep }, calidad: "final" });
c("el render se arma sin -shortest", cmd.ok && !cmd.argumentos.includes("-shortest"), cmd.errores.join(" | "));
if (!cmd.ok) { console.log(fallos.join("\n")); process.exit(1); }

const render = correr("ffmpeg", ["-hide_banner", "-loglevel", "warning", ...cmd.argumentos]);
if (!render.ok) {
  console.log("ffmpeg falló:");
  console.log(render.error.split(/\r?\n/).slice(-10).join("\n"));
  console.log(lineaRender(cmd.argumentos));
  process.exit(1);
}

// 1) Duración exacta.
const probe = correr("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", salida]);
const info = interpretarFfprobe(probe.salida);
c("el MP4 se puede leer", info.ok && Boolean(info.real));
if (info.ok && info.real) {
  const chequeos = verificarSalida({ duracion: pista.duracion, ancho: 1280, alto: 720, fps: FPS, tieneAudio: true }, info.real);
  c("duración, cuadro, fps y audio verificados", todoVerde(chequeos), chequeos.filter((x) => !x.ok).map((x) => x.nombre).join(","));
}

// 2) El silencio cae donde la pista dijo.
const det = correr("ffmpeg", ["-hide_banner", "-i", salida, "-af", "silencedetect=noise=-30dB:d=0.3", "-f", "null", "-"]);
const silencios = parsearSilencios(det.error);
c("aparece exactamente un silencio en el audio", silencios.length === 1, `detectados: ${silencios.length}`);
if (silencios.length === 1) {
  c("el silencio empieza en 1,000 s (±1 frame)", Math.abs(silencios[0].desde - 1) <= TOLERANCIA, silencios[0].desde.toFixed(3));
  c("el silencio termina en 2,000 s (±1 frame)", Math.abs(silencios[0].hasta - 2) <= TOLERANCIA, silencios[0].hasta.toFixed(3));
}

// 3) Cada imagen cae en su hueco.
const esperado: Array<[number, [number, number, number], string]> = [
  [0.5, [192, 57, 43], "rojo"],
  [1.5, [39, 174, 96], "verde"],
  [2.5, [44, 62, 80], "azul"],
];
for (const [t, rgb, nombre] of esperado) {
  const frame = `${CARPETA}/f-${nombre}.png`;
  correr("ffmpeg", argumentosFrame(salida, t, frame));
  const px = correr("ffmpeg", ["-v", "error", "-i", frame, "-vf", "crop=1:1:640:360,format=rgb24", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], true);
  const b = px.bytes;
  const leido: [number, number, number] = b && b.length >= 3 ? [b[0], b[1], b[2]] : [0, 0, 0];
  // yuv420p mueve un poco los valores: 12 es de sobra para distinguir colores.
  const cerca = Math.abs(leido[0] - rgb[0]) < 16 && Math.abs(leido[1] - rgb[1]) < 16 && Math.abs(leido[2] - rgb[2]) < 16;
  c(`a los ${t} s se ve ${nombre}`, cerca, `leído ${leido.join(",")} · esperado ${rgb.join(",")}`);
}

const total = ok + fallos.length;
if (fallos.length) {
  console.log(`FALLOS (${fallos.length} de ${total}):`);
  for (const f of fallos) console.log(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`✅ R21 · SINCRONÍA REAL: ${ok}/${total} comprobaciones en verde (audio y video, medidos en el MP4).`);
console.log(`   Archivo de prueba: ${salida}`);
