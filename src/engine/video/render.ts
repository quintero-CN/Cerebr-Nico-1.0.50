/**
 * render.ts — EL RENDER SE ARMA DESDE LA PISTA, NO DESDE UN COSMÉTICO (R22)
 * =========================================================================
 *
 * R21 trajo las reglas duras; R22 agrega transiciones, efectos, sfx y marcas de
 * agua SIN tocar esas reglas:
 *
 *   · **Cada tramo de audio se recorta o se rellena a su número exacto de
 *     frames.** `apad` + `atrim` con la misma duración. Sin esto, 40 líneas de
 *     TTS con 15 ms de error cada una se van casi un segundo.
 *   · **Nunca `-shortest`.** Es el comando que trunca en silencio. Acá el final
 *     se fija con `-t <duración exacta>`.
 *   · **El video de cada clip se estira o se corta a su hueco**, con `tpad`
 *     (congelando) y `trim`, nunca cambiando la duración de la pista.
 *   · **La música se agacha sola** bajo la voz (`sidechaincompress`).
 *   · **Loudness a -14 LUFS** (`loudnorm`).
 *
 * Novedades R22 (todas opcionales; sin ellas el comando es idéntico a R21):
 *   · `transiciones`: plan de `transiciones.ts` (frames enteros descontados del
 *     silencio). El -t y la verificación usan la duración FINAL del plan.
 *   · `sfx`: efectos de sonido puestos en un instante, mezclados sin subir el
 *     piso de la voz.
 *   · `efectos`: fundidos, color, viñeta, recuadro y marca de agua (post-concat).
 *   · `encimados`: imágenes superpuestas en una ventana de tiempo (stickers,
 *     lower-thirds, cuadros PiP con imagen).
 *   · `ducking`: parámetros del sidechain, con los defaults de R21.
 *
 * PURIDAD: devuelve argumentos. No ejecuta ffmpeg: eso es del orquestador.
 */

import type { ClipPista, Pista, TramoRender } from "./pista";
import type { PlanTransiciones } from "./transiciones";
import { cadenaEfectosVideo, type EfectosVideo } from "./efectos";

export interface MedioRender {
  /** Id de la escena a la que corresponde este archivo. */
  escena: string;
  ruta: string;
  tipo: "imagen" | "video";
  /** Duración real del archivo, si es video. `null` para imágenes. */
  duracionFuente?: number | null;
}

export interface SfxRender {
  ruta: string;
  /** Instante de entrada en segundos (se redondea a ms). */
  desde: number;
  gananciaDb?: number;
}

export interface EncimadoRender {
  /** Imagen (png con alpha o jpg). */
  ruta: string;
  /** Rectángulo en px dentro del cuadro final. */
  x: number;
  y: number;
  ancho: number;
  alto: number;
  desde: number;
  hasta: number;
}

export interface OpcionesDucking {
  umbral?: number;   // lineal, default 0.03 (como R21)
  ratio?: number;    // default 8
  ataqueMs?: number; // default 20
  releaseMs?: number;// default 400
}

export interface OpcionesRender {
  salida: string;
  medios: MedioRender[];
  /** clave de tramo → ruta del wav. Los silencios no van acá: se generan. */
  wavs: Record<string, string>;
  calidad?: "final" | "proxy";
  musica?: string;
  volumenMusica?: number;
  subtitulos?: { modo: "quemar" | "mux" | "no"; ruta?: string };
  /** Apaga el movimiento: es el reintento cuando un build de ffmpeg no traga zoompan. */
  sinMovimiento?: boolean;
  /** Plan de `planificarTransiciones` con ok=true. Si trae aplicadas, manda el plan. */
  transiciones?: PlanTransiciones;
  sfx?: SfxRender[];
  efectos?: EfectosVideo;
  encimados?: EncimadoRender[];
  ducking?: OpcionesDucking;
}

export interface ComandoRender {
  ok: boolean;
  argumentos: string[];
  errores: string[];
  avisos: string[];
  /** Duración FINAL (con transiciones aplicadas, si había plan). */
  duracion: number;
  frames: number;
}

export const PRESETS: Record<"final" | "proxy", { crf: number; preset: string; escala: (p: Pista) => { ancho: number; alto: number } }> = {
  final: { crf: 18, preset: "slow", escala: (p) => ({ ancho: p.ancho, alto: p.alto }) },
  proxy: { crf: 28, preset: "veryfast", escala: () => ({ ancho: 854, alto: 480 }) },
};

/** Escapa una ruta para el filtro `subtitles` de ffmpeg (Windows incluido). */
export function rutaParaFiltro(ruta: string): string {
  return ruta.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

/** Un `-shortest` en la línea es el defecto que este módulo existe para evitar. */
export function tieneShortest(argumentos: string[]): boolean {
  return argumentos.some((a) => a === "-shortest");
}

function filtroClip(clip: ClipPista, indice: number, opciones: { ancho: number; alto: number; fps: number; sinMovimiento: boolean; esImagen: boolean; settb?: boolean }): string {
  const { ancho, alto, fps, sinMovimiento, esImagen } = opciones;
  const dur = clip.hasta - clip.desde;
  const partes: string[] = [
    `scale=${ancho}:${alto}:force_original_aspect_ratio=increase`,
    `crop=${ancho}:${alto}`,
    "setsar=1",
    `fps=${fps}`,
  ];

  if (clip.movimiento && esImagen && !sinMovimiento) {
    // Ken Burns lineal: el zoom lo manda el número de frame de salida (`on`), no
    // un estado acumulado, así no depende de cuántos frames entraron.
    const frames = Math.max(1, clip.frames);
    partes.push(
      `zoompan=z='1+0.08*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${ancho}x${alto}:fps=${fps}`,
    );
  }

  // Hueco exacto: si el material es más corto se congela el último frame; si es
  // más largo se recorta. En ningún caso se toca la duración de la pista.
  partes.push(`tpad=start_mode=clone:stop_mode=clone:stop_duration=${dur.toFixed(6)}`);
  partes.push(`trim=duration=${dur.toFixed(6)}`);
  partes.push("setpts=PTS-STARTPTS");
  partes.push("format=yuv420p");
  // xfade exige framerate constante Y timebase parejo: `trim`/`settb` dejan el
  // TB raro (1/0) y ffmpeg 7 responde "Error reinitializing filters (-22)".
  // `fps` al FINAL de la cadena re-declara el CFR después de todo eso.
  if (opciones.settb) partes.push("settb=AVTB", `fps=${fps}`);
  return `[${indice}:v]${partes.join(",")}[v${indice}]`;
}

export function comandoRender(pista: Pista, opciones: OpcionesRender): ComandoRender {
  const errores: string[] = [];
  const avisos: string[] = [];
  const calidad = opciones.calidad ?? "final";
  const preset = PRESETS[calidad];
  const { ancho, alto } = preset.escala(pista);
  const fps = pista.fps;

  if (!pista.clips.length) errores.push("La pista no tiene clips.");
  if (!(pista.duracion > 0)) errores.push("La pista no tiene duración.");
  if (!opciones.salida) errores.push("Falta la ruta de salida.");

  // ── Plan de transiciones (si existe y tiene aplicadas, manda él) ──────────
  const plan = opciones.transiciones && opciones.transiciones.ok && opciones.transiciones.aplicadas.length
    ? opciones.transiciones
    : null;
  if (opciones.transiciones && !opciones.transiciones.ok && !opciones.transiciones.aplicadas.length) {
    errores.push(`El plan de transiciones no está listo: ${opciones.transiciones.errores.join(" | ")}`);
  }
  const tramosAudio: TramoRender[] = plan ? plan.tramosAjustados : pista.tramos;
  const duracionFinal = plan ? plan.duracion : pista.duracion;
  const framesFinales = plan ? plan.framesTotales : pista.framesTotales;

  const mediosPorEscena = new Map(opciones.medios.map((m) => [m.escena, m]));
  for (const clip of pista.clips) {
    const medio = mediosPorEscena.get(clip.escena);
    if (!medio) errores.push(`No hay archivo para la escena «${clip.escena}» (clip ${clip.id}).`);
  }
  for (const t of tramosAudio) {
    if (!t.silencio && !opciones.wavs[t.clave]) errores.push(`No hay wav para el tramo «${t.clave}» (${t.texto?.slice(0, 30) ?? "sin texto"}…).`);
  }
  for (const s of opciones.sfx ?? []) {
    if (!(s.desde >= 0 && s.desde < duracionFinal)) errores.push(`El sfx «${s.ruta}» entra en ${s.desde} s: está afuera del video (0..${duracionFinal.toFixed(2)} s).`);
  }
  for (const e of opciones.encimados ?? []) {
    if (!(e.hasta > e.desde && e.desde >= 0 && e.hasta <= duracionFinal + 1 / fps)) errores.push(`El encimado «${e.ruta}» tiene una ventana inválida (${e.desde}..${e.hasta} s para un video de ${duracionFinal.toFixed(2)} s).`);
    if (!(e.ancho > 0 && e.alto > 0)) errores.push(`El encimado «${e.ruta}» no tiene tamaño.`);
  }
  if (errores.length) return { ok: false, argumentos: [], errores, avisos, duracion: duracionFinal, frames: framesFinales };

  const args: string[] = ["-y"];
  const filtros: string[] = [];
  let indice = 0;
  const indicesVideo: number[] = [];

  for (const clip of pista.clips) {
    const medio = mediosPorEscena.get(clip.escena)!;
    // El clip dura su hueco EXACTO. El acortamiento de las transiciones lo hace
    // el propio xfade al superponer streams: el material no se estira.
    const dur = clip.hasta - clip.desde;
    if (medio.tipo === "imagen") {
      args.push("-loop", "1", "-t", dur.toFixed(6), "-i", medio.ruta);
    } else {
      if (typeof medio.duracionFuente === "number" && medio.duracionFuente + 0.05 < dur) {
        avisos.push(`El video de la escena «${clip.escena}» dura ${medio.duracionFuente.toFixed(2)} s y su hueco ${dur.toFixed(2)} s: el último frame se congela.`);
      }
      args.push("-i", medio.ruta);
    }
    indicesVideo.push(indice);
    filtros.push(filtroClip(clip, indice, { ancho, alto, fps, sinMovimiento: opciones.sinMovimiento === true, esImagen: medio.tipo === "imagen", settb: Boolean(plan) }));
    indice += 1;
  }

  const indicesAudio: number[] = [];
  for (const tramo of tramosAudio) {
    const dur = tramo.segundos.toFixed(6);
    if (tramo.silencio) {
      args.push("-f", "lavfi", "-t", dur, "-i", "anullsrc=r=48000:cl=mono");
    } else {
      args.push("-i", opciones.wavs[tramo.clave]);
    }
    // El tramo dura EXACTAMENTE lo que dice la pista, medido en frames.
    filtros.push(`[${indice}:a]aformat=channel_layouts=mono:sample_rates=48000,apad=whole_dur=${dur},atrim=0:${dur},asetpts=N/SR/TB[a${indice}]`);
    indicesAudio.push(indice);
    indice += 1;
  }

  let indiceMusica: number | null = null;
  if (opciones.musica) {
    args.push("-stream_loop", "-1", "-i", opciones.musica);
    indiceMusica = indice;
    indice += 1;
  }

  const indicesSfx: number[] = [];
  for (const s of opciones.sfx ?? []) {
    args.push("-i", s.ruta);
    indicesSfx.push(indice);
    indice += 1;
  }

  let indiceMarca: number | null = null;
  const efectos = opciones.efectos
    ? cadenaEfectosVideo(opciones.efectos, { ancho, alto }, duracionFinal, fps)
    : null;
  if (efectos) {
    errores.push(...efectos.errores);
    avisos.push(...efectos.avisos);
    if (efectos.marcaImagen) {
      args.push("-i", efectos.marcaImagen.entrada);
      indiceMarca = indice;
      indice += 1;
    }
    if (errores.length) return { ok: false, argumentos: [], errores, avisos, duracion: duracionFinal, frames: framesFinales };
  }

  const indicesEncimado: Array<{ i: number; e: EncimadoRender }> = [];
  for (const e of opciones.encimados ?? []) {
    args.push("-loop", "1", "-t", duracionFinal.toFixed(6), "-i", e.ruta);
    indicesEncimado.push({ i: indice, e });
    indice += 1;
  }

  // ── Video: concat o cadena de xfade/concat según el plan ──────────────────
  let etiquetaVideo: string;
  if (!plan) {
    const entradasVideo = indicesVideo.map((i) => `[v${i}]`).join("");
    filtros.push(`${entradasVideo}concat=n=${indicesVideo.length}:v=1:a=0[vbase]`);
    etiquetaVideo = "vbase";
  } else {
    const porFrontera = new Map<number, number>(plan.aplicadas.map((a) => [a.frontera, a.offset]));
    let cur = `v${indicesVideo[0]}`;
    for (let k = 1; k < indicesVideo.length; k++) {
      const offset = porFrontera.get(k - 1);
      const etiquetaSalida = `vx${k}`;
      if (offset !== undefined) {
        const durCross = (plan.framesOverlap / fps).toFixed(6);
        filtros.push(`[${cur}][v${indicesVideo[k]}]xfade=transition=${plan.nombre}:duration=${durCross}:offset=${offset.toFixed(6)}[${etiquetaSalida}]`);
      } else {
        // settb+fps tras cada concat: el xfade siguiente pide TB parejo y CFR.
        filtros.push(`[${cur}][v${indicesVideo[k]}]concat=n=2:v=1:a=0,settb=AVTB,fps=${fps},format=yuv420p[${etiquetaSalida}]`);
      }
      cur = etiquetaSalida;
    }
    etiquetaVideo = cur;
    avisos.push(`${plan.aplicadas.length} fundido(s) ${plan.nombre}: el -t final es ${duracionFinal.toFixed(3)} s (la pista menos ${plan.aplicadas.length * plan.framesOverlap} frames de cruce).`);
  }

  if (opciones.subtitulos && opciones.subtitulos.modo !== "no" && opciones.subtitulos.ruta) {
    if (opciones.subtitulos.modo === "quemar") {
      filtros.push(`[${etiquetaVideo}]subtitles='${rutaParaFiltro(opciones.subtitulos.ruta)}'[vsub]`);
      etiquetaVideo = "vsub";
    } else {
      avisos.push("Los subtítulos van como pista aparte (mux): el reproductor tiene que poder mostrarlos.");
    }
  }

  // Efectos post-concat (fade/eq/viñeta/recuadro/drawtext), marca de imagen al final.
  if (efectos && efectos.filtros.length) {
    filtros.push(`[${etiquetaVideo}]${efectos.filtros.join(",")}[vef]`);
    etiquetaVideo = "vef";
  }
  if (efectos?.marcaImagen && indiceMarca !== null) {
    const m = efectos.marcaImagen;
    filtros.push(`[${indiceMarca}:v]scale=${m.escalaAncho}:-2:flags=lanczos[logo]`);
    filtros.push(`[${etiquetaVideo}][logo]overlay=x='${m.x}':y='${m.y}':format=auto[vagua]`);
    etiquetaVideo = "vagua";
  }
  for (const { i, e } of indicesEncimado) {
    const seguro = `venc${i}`;
    filtros.push(`[${i}:v]scale=${Math.round(e.ancho / 2) * 2}:${Math.round(e.alto / 2) * 2},setsar=1[enc${i}]`);
    filtros.push(`[${etiquetaVideo}][enc${i}]overlay=x=${Math.round(e.x)}:y=${Math.round(e.y)}:enable='between(t,${Number(e.desde.toFixed(3))},${Number(e.hasta.toFixed(3))})'[${seguro}]`);
    etiquetaVideo = seguro;
  }

  // ── Audio: concat de tramos → buses de música/sfx → loudnorm ────────────────
  const entradasAudio = indicesAudio.map((i) => `[a${i}]`).join("");
  filtros.push(`${entradasAudio}concat=n=${indicesAudio.length}:v=0:a=1[avoz]`);

  let etiquetaAudio = "avoz";
  // asplit SOLO cuando la música necesita la clave del sidechain: un pad
  // sobrante sin conectar ("vozKey") tira abajo todo el grafo con un
  // "Error binding filtergraph" que no dice dónde. Sfx solo: se mezcla [avoz].
  if (indiceMusica !== null) filtros.push("[avoz]asplit=2[vozMain][vozKey]");

  if (indiceMusica !== null) {
    const vol = Math.max(0, Math.min(1, opciones.volumenMusica ?? 0.18));
    const d = opciones.ducking ?? {};
    const umbral = d.umbral ?? 0.03;
    const ratio = d.ratio ?? 8;
    const ataque = d.ataqueMs ?? 20;
    const release = d.releaseMs ?? 400;
    filtros.push(`[${indiceMusica}:a]aformat=channel_layouts=mono:sample_rates=48000,volume=${vol}[amus]`);
    // Ducking: la música baja sola cuando hay voz. `dropout_transition=0` evita
    // el bombeo clásico de la mezcla automática mal configurada.
    filtros.push(`[amus][vozKey]sidechaincompress=threshold=${umbral}:ratio=${ratio}:attack=${ataque}:release=${release}[amusDuck]`);
  }

  if (indicesSfx.length) {
    const etiquetasSfx: string[] = [];
    for (const [k, idx] of indicesSfx.entries()) {
      const s = (opciones.sfx ?? [])[k];
      const ms = Math.max(0, Math.round(s.desde * 1000));
      const gan = s.gananciaDb ? `,volume=${Number(s.gananciaDb.toFixed(2))}dB` : "";
      filtros.push(`[${idx}:a]aformat=channel_layouts=mono:sample_rates=48000${gan},adelay=${ms}:all=1[asfx${idx}]`);
      etiquetasSfx.push(`[asfx${idx}]`);
    }
    let busSfx = `asfx${indicesSfx[0]}`;
    if (etiquetasSfx.length > 1) {
      filtros.push(`${etiquetasSfx.join("")}amix=inputs=${etiquetasSfx.length}:duration=longest:normalize=0[asfxbus]`);
      busSfx = "asfxbus";
    }
    if (indiceMusica !== null) {
      filtros.push(`[vozMain][amusDuck][${busSfx}]amix=inputs=3:duration=first:dropout_transition=0:normalize=0[amez]`);
    } else {
      filtros.push(`[avoz][${busSfx}]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[amez]`);
    }
    etiquetaAudio = "amez";
  } else if (indiceMusica !== null) {
    filtros.push("[vozMain][amusDuck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[amez]");
    etiquetaAudio = "amez";
  }

  // -14 LUFS: el estándar que usan YouTube y Spotify para "no sonar más bajo".
  filtros.push(`[${etiquetaAudio}]loudnorm=I=-14:TP=-1.5:LRA=11[afin]`);

  args.push("-filter_complex", filtros.join(";"));
  args.push("-map", `[${etiquetaVideo}]`, "-map", "[afin]");
  if (opciones.subtitulos && opciones.subtitulos.modo === "mux" && opciones.subtitulos.ruta) {
    args.push("-i", opciones.subtitulos.ruta);
    args.push("-map", `${indice}:s`);
    args.push("-c:s", "mov_text");
  }

  args.push("-t", duracionFinal.toFixed(6));
  args.push("-r", String(fps));
  args.push("-c:v", "libx264", "-preset", preset.preset, "-crf", String(preset.crf));
  args.push("-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.1");
  args.push("-c:a", "aac", "-b:a", calidad === "final" ? "192k" : "128k", "-ar", "48000");
  args.push("-movflags", "+faststart");
  args.push(opciones.salida);

  if (tieneShortest(args)) errores.push("La línea de render contiene -shortest: truncaría el audio en silencio.");

  return { ok: errores.length === 0, argumentos: args, errores, avisos, duracion: duracionFinal, frames: framesFinales };
}

/** Línea legible, para el informe y para que el usuario pueda correrla a mano. */
export function lineaRender(argumentos: string[]): string {
  return ["ffmpeg", ...argumentos.map((a) => (a.includes(" ") || a.includes(":") || a === "" ? `"${a.replace(/"/g, '\\"')}"` : a))].join(" ");
}
