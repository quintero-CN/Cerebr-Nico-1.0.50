/**
 * probar-render-r22.ts — R22 CONTRA FFMPEG DE VERDAD
 * ===================================================
 *
 * Las 150 de criterio puro prueban el diseño; acá se prueba el MUNDO:
 * transiciones que acortan audio y video lo MISMO, el desenfoque que rellena
 * vertical sin barras, el sfx que suena donde se lo pidió, la marca de agua que
 * se ve, el recorte y el GIF que miden lo que prometen. Mismos materiales
 * sintéticos que probar-render-r21: sin red, sin voces, sin excusas.
 *
 *   npx tsx scripts/probar-render-r22.ts
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, readFileSync } from "node:fs";
import path from "node:path";

import { construirPista, type EscenaResuelta } from "../src/engine/video/pista";
import { comandoRender, lineaRender } from "../src/engine/video/render";
import { planificarTransiciones } from "../src/engine/video/transiciones";
import { cadenaDesenfoque, buscarFormato } from "../src/engine/video/formatos";
import { cadenaAudioFx } from "../src/engine/video/audiofx";
import { parsearVolumedetect, parsearEbur128 } from "../src/engine/video/analisis";

const CARPETA = path.resolve("docs/pruebas-r22");
mkdirSync(CARPETA, { recursive: true });
const P = (n: string) => path.join(CARPETA, n);

let ok = 0;
const fallos: string[] = [];
function c(nombre: string, condicion: boolean, detalle = ""): void {
  if (condicion) { ok += 1; return; }
  fallos.push(`${nombre}${detalle ? ` — ${detalle}` : ""}`);
}
function correr2(bin: string, args: string[], plazo = 300_000) {
  const r = spawnSync(bin, args, { encoding: "utf8", timeout: plazo, windowsHide: true });
  return { ok: r.status === 0, out: String(r.stdout ?? ""), err: String(r.stderr ?? "") };
}
const durDe = (ruta: string) => {
  const r = correr2("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", ruta], 30_000);
  return Number(r.out.trim()) || 0;
};
const near = (a: number, b: number, t: number) => Math.abs(a - b) <= t;

// ─── materiales ───────────────────────────────────────────────────────────────
if (!existsSync(P("rojo.png"))) correr2("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=red:s=640x360", "-frames:v", "1", P("rojo.png")]);
if (!existsSync(P("verde.png"))) correr2("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=green:s=640x360", "-frames:v", "1", P("verde.png")]);
if (!existsSync(P("azul.png"))) correr2("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=640x360", "-frames:v", "1", P("azul.png")]);
if (!existsSync(P("voz.wav"))) correr2("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=523:duration=1:sample_rate=48000", "-ac", "1", P("voz.wav")]);
if (!existsSync(P("ding.wav"))) correr2("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=1200:duration=0.25:sample_rate=48000", "-ac", "1", P("ding.wav")]);
if (!existsSync(P("logo.png"))) correr2("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=white:s=200x80", "-frames:v", "1", P("logo.png")]);
c("mat: los seis materiales existen y son legibles", ["rojo.png", "verde.png", "azul.png", "voz.wav", "ding.wav", "logo.png"].every((n) => existsSync(P(n))));
c("mat: la voz mide 1 s", near(durDe(P("voz.wav")), 1.0, 0.05));

// ─── 1. transición de pago exacto: 4 fundidos se comen todo el aire ──────────
// l1(1s) | muda(1s) | l2(1s) | muda(1s) | l3(1s) = 150f; fade 15f × 4 fronteras → 90f = 3.0 s
const escenas: EscenaResuelta[] = [
  { id: "a", fuente: { modo: "subida", ruta: P("rojo.png"), tipo: "imagen" }, tramos: [{ id: "v1", segundos: 1.0, texto: "uno" }] },
  { id: "ma", fuente: { modo: "subida", ruta: P("verde.png"), tipo: "imagen" }, tramos: [], segundosMudos: 1.0 },
  { id: "b", fuente: { modo: "subida", ruta: P("verde.png"), tipo: "imagen" }, tramos: [{ id: "v2", segundos: 1.0, texto: "dos" }] },
  { id: "mb", fuente: { modo: "subida", ruta: P("verde.png"), tipo: "imagen" }, tramos: [], segundosMudos: 1.0 },
  { id: "cc", fuente: { modo: "subida", ruta: P("azul.png"), tipo: "imagen" }, tramos: [{ id: "v3", segundos: 1.0, texto: "tres" }] },
];
const pista = construirPista(escenas, { fps: 30, ancho: 640, alto: 360 }).pista!;
c("tr: base de 150 frames", pista.framesTotales === 150);
const plan = planificarTransiciones(pista, { nombre: "fade", duracion: 0.5 });
c("tr: las 4 fronteras aplican", plan.ok && plan.aplicadas.length === 4, JSON.stringify(plan.omitidas));
c("tr: el plan declara 90 frames", plan.framesTotales === 90, String(plan.framesTotales));

const wavs = { v1: P("voz.wav"), v2: P("voz.wav"), v3: P("voz.wav") };
const medios = [
  { escena: "a", ruta: P("rojo.png"), tipo: "imagen" as const, duracionFuente: null },
  { escena: "ma", ruta: P("verde.png"), tipo: "imagen" as const, duracionFuente: null },
  { escena: "b", ruta: P("verde.png"), tipo: "imagen" as const, duracionFuente: null },
  { escena: "mb", ruta: P("verde.png"), tipo: "imagen" as const, duracionFuente: null },
  { escena: "cc", ruta: P("azul.png"), tipo: "imagen" as const, duracionFuente: null },
];
const cmd = comandoRender(pista, { salida: P("transicion.mp4"), medios, wavs, transiciones: plan, calidad: "final" });
c("tr: el comando valida", cmd.ok, cmd.errores.join("|"));
if (cmd.ok) {
  const r = correr2("ffmpeg", ["-hide_banner", "-loglevel", "warning", ...cmd.argumentos], 600_000);
  c("tr: ffmpeg acepta la cadena xfade/concat", r.ok, r.err.split(/\r?\n/).slice(-3).join(" · "));
  const d = durDe(P("transicion.mp4"));
  c("tr: ★ duracion REAL = 3.0 ± 2 frames", near(d, 3.0, 2 / 30), `${d.toFixed(3)} s`);
  const det = correr2("ffmpeg", ["-hide_banner", "-nostats", "-i", P("transicion.mp4"), "-af", "silencedetect=noise=-40dB:d=0.35", "-f", "null", "-"], 120_000);
  c("tr: ★ el aire desapareció: no hay silencio ≥0.35 s", !/silence_start/.test(det.err), (det.err.match(/silence_start.*/) ?? [""])[0]);
  const px = (t: number) => correr2("ffmpeg", ["-v", "error", "-ss", String(t), "-i", P("transicion.mp4"), "-vf", "crop=2:2:2:2", "-frames:v", "1", "-f", "rawvideo", "-pixel_format", "rgb24", "-"], 60_000);
  void px;
  const framePng = (t: number, n: string) => correr2("ffmpeg", ["-v", "error", "-y", "-ss", String(t), "-i", P("transicion.mp4"), "-frames:v", "1", P(n)]);
  framePng(0.15, "t-ini.png"); framePng(2.85, "t-fin.png");
  const csv = (png: string) => correr2("ffmpeg", ["-v", "error", "-i", P(png), "-vf", "scale=1:1", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"], 30_000);
  const leeo = (png: string) => {
    const r = spawnSync("ffmpeg", ["-v", "error", "-i", P(png), "-vf", "crop=2:2:0:0,scale=1:1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { encoding: "buffer", timeout: 30_000 });
    const b = Buffer.from ? Buffer.from(r.stdout ?? Buffer.alloc(3)) : r.stdout;
    return { r: (b as Buffer)[0] ?? 0, g: (b as Buffer)[1] ?? 0, b: (b as Buffer)[2] ?? 0 };
  };
  const primero = leeo("t-ini.png"); const ultimo = leeo("t-fin.png");
  c("tr: el principio es rojo (clip 1 intacto)", primero.r > 150 && primero.g < 90 && primero.b < 90, JSON.stringify(primero));
  c("tr: el final es azul (clip 5 intacto)", ultimo.b > 150 && ultimo.r < 90, JSON.stringify(ultimo));
}

// ── 2. sfx audible en su ventana, mudo afuera ────────────────────────────────
const pistaSfx = construirPista([
  { id: "s", fuente: { modo: "subida", ruta: P("rojo.png"), tipo: "imagen" }, tramos: [{ id: "w1", segundos: 1.0, texto: "ya" }] },
  { id: "sil", fuente: { modo: "subida", ruta: P("verde.png"), tipo: "imagen" }, tramos: [], segundosMudos: 2.0 },
], { fps: 30, ancho: 640, alto: 360 }).pista!;
const cmdSfx = comandoRender(pistaSfx, { salida: P("sfx.mp4"), medios: [{ escena: "s", ruta: P("rojo.png"), tipo: "imagen", duracionFuente: null }, { escena: "sil", ruta: P("verde.png"), tipo: "imagen", duracionFuente: null }], wavs: { w1: P("voz.wav") }, sfx: [{ ruta: P("ding.wav"), desde: 1.5 }] });
if (cmdSfx.ok) {
  const r = correr2("ffmpeg", ["-hide_banner", "-loglevel", "warning", ...cmdSfx.argumentos], 300_000);
  c("sfx: el render con sfx corre", r.ok, r.err.split(/\r?\n/).slice(-2).join(" · "));
  const med = (ss: number) => {
    const x = correr2("ffmpeg", ["-hide_banner", "-nostats", "-ss", String(ss), "-t", "0.25", "-i", P("sfx.mp4"), "-map", "a", "-af", "volumedetect", "-f", "null", "-"], 60_000);
    return parsearVolumedetect(x.err + x.out).mediaDb;
  };
  const enVentana = med(1.6); const afuera = med(2.6);
  c("sfx: ★ suena en la ventana pedida y calla después", enVentana !== null && afuera !== null && enVentana - afuera > 8, `en=${enVentana} fuera=${afuera}`);
} else c("sfx: el render con sfx corre", false, cmdSfx.errores.join("|"));

// ── 3. marca de agua que se ve ───────────────────────────────────────────────
const cmdMarca = comandoRender(pistaSfx, { salida: P("agua.mp4"), medios: [{ escena: "s", ruta: P("rojo.png"), tipo: "imagen", duracionFuente: null }, { escena: "sil", ruta: P("verde.png"), tipo: "imagen", duracionFuente: null }], wavs: { w1: P("voz.wav") }, efectos: { marcaDeAgua: { archivo: P("logo.png"), tamano: 160, posicion: "arriba-izquierda", margen: 8 } } });
if (cmdMarca.ok) {
  const r = correr2("ffmpeg", ["-hide_banner", "-loglevel", "warning", ...cmdMarca.argumentos], 300_000);
  c("agua: render con marca de agua corre", r.ok, r.err.split(/\r?\n/).slice(-2).join(" · "));
  const parche = spawnSync("ffmpeg", ["-v", "error", "-ss", "0.3", "-i", P("agua.mp4"), "-vf", "crop=100:30:12:12,scale=1:1", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { encoding: "buffer", timeout: 60_000 });
  const bb = parche.stdout as unknown as Buffer;
  const brillantes = bb && bb.length >= 3 ? (bb[0] + bb[1] + bb[2]) / 3 : 0;
  c("agua: ★ el logo aclara la esquina donde va", brillantes > 120, `canal medio=${brillantes.toFixed(0)}`);
} else c("agua: render con marca de agua corre", false, cmdMarca.errores.join("|"));

// ── 4. desenfoque vertical real ──────────────────────────────────────────────
const f = buscarFormato("vertical-hd")!;
const cadena = cadenaDesenfoque({ ancho: 640, alto: 360 }, f);
const grafo = cadena.filtros.map((x) => x.replace("[base]", "[0:v]")).join(";") + ";[encajado]fps=30[outv]";
const rAd = correr2("ffmpeg", ["-v", "error", "-y", "-i", P("transicion.mp4"), "-filter_complex", grafo, "-map", "[outv]", "-map", "0:a?", "-c:v", "libx264".replace("libx264", "libx264"), "-preset", "veryfast", "-crf", "24", P("vertical.mp4")]);
c("fmt: el desenfoque vertical renderiza", rAd.ok, rAd.err.split(/\r?\n/).slice(-2).join(" · "));
if (rAd.ok) {
  const v = spawnSync("ffmpeg", ["-v", "error", "-ss", "0.2", "-i", P("vertical.mp4"), "-vf", "crop=4:4:2:800,scale=1:1", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { encoding: "buffer", timeout: 30_000 });
  const bv = v.stdout as unknown as Buffer;
  const arriba = bv && bv.length >= 3 ? { r: bv[0], g: bv[1], b: bv[2] } : null;
  c("fmt: ★ arriba NO es negro: hay imagen desenfocada", arriba !== null && (arriba.r + arriba.g + arriba.b) > 60, JSON.stringify(arriba));
  c("fmt: la duración se conserva", near(durDe(P("vertical.mp4")), durDe(P("transicion.mp4")), 0.2));
}

// ── 5. audiofx medido ────────────────────────────────────────────────────────
const vel = cadenaAudioFx({ velocidad: 2 });
const rVel = correr2("ffmpeg", ["-v", "error", "-y", "-i", P("voz.wav"), "-af", vel.filtros.join(","), P("mitad.wav")]);
c("afx: velocidad 2× corre", rVel.ok, rVel.err.split(/\r?\n/).slice(-2).join(" · "));
c("afx: ★ la mitad dura la mitad", near(durDe(P("mitad.wav")), 0.5, 0.08), durDe(P("mitad.wav")).toFixed(3));
const ton = cadenaAudioFx({ tono: -5 });
const rTon = correr2("ffmpeg", ["-v", "error", "-y", "-i", P("voz.wav"), "-af", ton.filtros.join(","), P("grave.wav")]);
c("afx: tono -5 corre", rTon.ok, rTon.err.split(/\r?\n/).slice(-2).join(" · "));
c("afx: ★ el tono NO cambió la duración (el atempo compensatorio era verdad)", near(durDe(P("grave.wav")), durDe(P("voz.wav")), 0.06), `${durDe(P("grave.wav")).toFixed(3)} vs ${durDe(P("voz.wav")).toFixed(3)}`);
const vol = cadenaAudioFx({ gananciaDb: 6 });
const rVol = correr2("ffmpeg", ["-v", "error", "-y", "-i", P("voz.wav"), "-af", vol.filtros.join(","), P("subio.wav")]);
const mAntes = parsearVolumedetect((() => { const x = correr2("ffmpeg", ["-hide_banner", "-nostats", "-i", P("voz.wav"), "-af", "volumedetect", "-f", "null", "-"], 60_000); return x.err; })()).mediaDb;
const mDesp = rVol.ok ? parsearVolumedetect((() => { const x = correr2("ffmpeg", ["-hide_banner", "-nostats", "-i", P("subio.wav"), "-af", "volumedetect", "-f", "null", "-"], 60_000); return x.err; })()).mediaDb : null;
c("afx: ★ +6 dB subió la media ~6 dB", mAntes !== null && mDesp !== null && near(mDesp - mAntes, 6, 1.2), `${mAntes} → ${mDesp}`);
const ln = cadenaAudioFx({ normalizacion: { iLufs: -16 } });
correr2("ffmpeg", ["-v", "error", "-y", "-i", P("voz.wav"), "-af", ln.filtros.join(","), P("norm.wav")]);
const leido = parsearEbur128(correr2("ffmpeg", ["-hide_banner", "-nostats", "-i", P("norm.wav"), "-af", "ebur128=peak=true", "-f", "null", "-"], 120_000).err);
c("afx: loudnorm se acerca a -16 LUFS (una toma de 1 s es duro, ±4)", leido.integradoLufs !== null && Math.abs(leido.integradoLufs - (-16)) <= 4, String(leido.integradoLufs));

// ── 6. recorte y GIF frame-exactos ───────────────────────────────────────────
correr2("ffmpeg", ["-v", "error", "-y", "-ss", "0.5", "-t", "1.2", "-i", P("transicion.mp4"), "-c:v", "libx264", "-preset", "veryfast", "-c:a", "aac", P("corte.mp4")]);
c("corte: ★ 1.2 s medidos", near(durDe(P("corte.mp4")), 1.2, 0.12), durDe(P("corte.mp4")).toFixed(3));
const gifOk = correr2("ffmpeg", ["-v", "error", "-y", "-ss", "0.1", "-t", "1.5", "-i", P("transicion.mp4"), "-filter_complex", "fps=12,scale=320:-1:flags=lanczos,split[s0][s1];[s1]palettegen=max_colors=64[p];[s0][p]paletteuse", P("muestra.gif")]).ok;
c("gif: la cadena de paleta única corre (el bug -vf + -filter_complex no existe)", gifOk);
c("gif: ★ dura lo pedido", near(durDe(P("muestra.gif")), 1.5, 0.4), durDe(P("muestra.gif")).toFixed(2));

// ── 7. el -t manda sobre el material más corto ───────────────────────────────
const cmdCorto = comandoRender(pistaSfx, {
  salida: P("tpad.mp4"),
  medios: [
    { escena: "s", ruta: P("rojo.png"), tipo: "imagen" as const, duracionFuente: null },
    { escena: "sil", ruta: P("verde.png"), tipo: "video" as const, duracionFuente: 0.4 },
  ],
  wavs: { w1: P("voz.wav") },
});
if (cmdCorto.ok) {
  // verde.png como "video" de 0.4s: -loop no aplica, tpad congela y -t cierra en 3.0
  const rr = correr2("ffmpeg", ["-v", "error", "-y", "-loop", "1", "-t", "1", "-i", P("verde.png"), P("vidocorto.mp4")], 60_000);
  void rr;
  cmdCorto.argumentos[cmdCorto.argumentos.indexOf(P("verde.png"))] = P("vidocorto.mp4");
  const r2 = correr2("ffmpeg", ["-hide_banner", "-loglevel", "warning", ...cmdCorto.argumentos], 300_000);
  c("tpad: el video corto no acorta la pista", r2.ok && near(durDe(P("tpad.mp4")), 3.0, 2 / 30), r2.err.split(/\r?\n/).slice(-2).join(" · ") + ` d=${durDe(P("tpad.mp4")).toFixed(3)}`);
} else c("tpad: el comando del video corto arma", false, cmdCorto.errores.join("|"));

// ── resultado ────────────────────────────────────────────────────────────────
const total = ok + fallos.length;
if (fallos.length) {
  console.log = console.log;
  for (const f2 of fallos) console.log(`  x ${f2}`);
  console.log(`\n${ok}/${total} en verde`);
  process.exit(1);
}
console.log(`OK R22 · RENDER REAL: ${ok}/${total} en verde.`);
