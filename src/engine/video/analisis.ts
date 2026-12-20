/**
 * analisis.ts — LEER LO QUE FFMPEG MIDIO, NO LO QUE IMAGINÓ (R22)
 * ================================================================
 *
 * El -51 LUFS de una pista muda, el pico que clippea, el negro de 2 s que se
 * coló entre clips: todo eso lo sabe ffmpeg y lo escupe por stderr en formatos
 * que cambian de versión en versión. Este módulo parsea con tolerancia (coma o
 * punto decimal, prefijos con dirección de memoria, `-inf`) y devuelve números
 * con veredictos con nombre, que es lo que el agente necesita para decidir.
 *
 * PURIDAD: texto adentro, números afuera.
 */

import type { Chequeo } from "./verificar";

function num(cruda: string | undefined): number | null {
  if (!cruda) return null;
  const s = cruda.trim().replace(",", ".");
  if (/-inf/i.test(s)) return -Infinity;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export interface MedidaLoudness {
  integradoLufs: number | null;
  rangoLu: number | null;
  picoVerdaderoDb: number | null;
  /** Serie temporal (t, integrado momentáneo) para gráficos o depuración. */
  serie: Array<{ t: number; i: number }>;
}

/**
 * Parsea la salida de `ebur128` (con -metadata o el resumen final al menos).
 * Cubre los dos formatos de resumen: el clásico de 4.x ("I: -15.7 LUFS") y el
 * de 7.x ("Integrated loudness (LUFS):" + líneas sueltas).
 */
export function parsearEbur128(salida: string): MedidaLoudness {
  const serie: Array<{ t: number; i: number }> = [];
  for (const linea of salida.split(/\r?\n/)) {
    const t = linea.match(/\bt:\s*(-?\d+(?:[.,]\d+)?)/);
    const i = linea.match(/I:\s*(-?[\d.]+|-inf)\s*LUFS/i);
    if (t && i && linea.includes("ebur128")) {
      const iv = num(i[1]);
      if (iv !== null) serie.push({ t: Number(t[1].replace(",", ".")), i: iv });
    }
  }
  // El resumen va AL FINAL: el primer `I:` de la corrida es el integrated del
  // primer frame (-70 con una pista que arranca en silencio). Tomar el primero
  // es el error clásico; acá se toma la ÚLTIMA lectura con nombre de resumen.
  const ultimos = (re: RegExp): number | null => {
    let v: number | null = null;
    for (const m of salida.matchAll(re)) { const n = num(m[1]); if (n !== null) v = n; }
    return v;
  };
  return {
    integradoLufs: ultimos(/I:\s*(-?[\d.]+|-inf)\s*LUFS/gi),
    rangoLu: ultimos(/LRA:\s*(-?[\d.]+|-inf)(?:\s*LU)?/gi),
    // ffmpeg 4.x firma el resumen con `TP:`; los 6.x/7.x con `Peak:` bajo
    // "True peak:". Las dos, siempre en dBFS (las líneas por frame usan "dB").
    picoVerdaderoDb: ultimos(/(?:TP|Peak):\s*(-?[\d.]+|-inf)\s*dBFS/gi),
    serie,
  };
}

export interface MedidaVolumen {
  picoDb: number | null;
  mediaDb: number | null;
  histograma?: number;
}

/** `volumedetect`: el parser que siempre funcionó, ahora con prueba. */
export function parsearVolumedetect(salida: string): MedidaVolumen {
  const pico = salida.match(/max_volume:\s*(-?[\d.]+)\s*dB/);
  const media = salida.match(/mean_volume:\s*(-?[\d.]+)\s*dB/);
  const hist = salida.match(/histogram_(\d+)db/);
  return { picoDb: pico ? num(pico[1]) : null, mediaDb: media ? num(media[1]) : null, histograma: hist ? Number(hist[1]) : undefined };
}

/** `astats`: RMS por canal o global. Toma lo global si está, si no el peor canal. */
export function parsearAstats(salida: string): { rmsDb: number | null; picoDb: number | null } {
  const picos = [...salida.matchAll(/Peak level dB:\s*(-?[\d.]+|-inf)/gi)].map((m) => num(m[1])).filter((n): n is number => n !== null && Number.isFinite(n));
  const rms = [...salida.matchAll(/RMS level dB:\s*(-?[\d.]+|-inf)/gi)].map((m) => num(m[1])).filter((n): n is number => n !== null && Number.isFinite(n));
  return {
    picoDb: picos.length ? Math.max(...picos) : null,
    rmsDb: rms.length ? Math.max(...rms) : null,
  };
}

export interface SegmentoDetectado {
  desde: number;
  duracion: number;
}

/** `blackdetect`: negro de más de X entre clips (señal de material que falta). */
export function parsearBlackDetect(salida: string): SegmentoDetectado[] {
  const segs: SegmentoDetectado[] = [];
  for (const m of salida.matchAll(/black_start:\s*(-?[\d.,]+)\s+black_end:\s*(-?[\d.,]+)(?:\s+black_duration:\s*(-?[\d.,]+))?/gi)) {
    const desde = Number(m[1].replace(",", "."));
    const hasta = Number(m[2].replace(",", "."));
    segs.push({ desde, duracion: m[3] ? Number(m[3].replace(",", ".")) : hasta - desde });
  }
  return segs;
}

/** `freezedetect`: frame congelado más de X (el tpad trabajando, o un apuro). */
export function parsearFreezeDetect(salida: string): SegmentoDetectado[] {
  const segs: SegmentoDetectado[] = [];
  let abierto: number | null = null;
  for (const linea of salida.split(/\r?\n/)) {
    const ini = linea.match(/freeze_start:\s*(-?[\d.,]+)/);
    if (ini) { abierto = Number(ini[1].replace(",", ".")); continue; }
    const fin = linea.match(/freeze_end:\s*(-?[\d.,]+)/);
    if (fin && abierto !== null) {
      segs.push({ desde: abierto, duracion: Number(fin[1].replace(",", ".")) - abierto });
      abierto = null;
    }
  }
  return segs;
}

export interface MedidaCompleta {
  duracion: number;
  loudness: MedidaLoudness;
  volumen: MedidaVolumen;
  /** Fracción de la pista que es silencio (de silencedetect con -30dB/0.3s). */
  silencioFraccion?: number;
}

/**
 * Veredicto de audio con umbrales de plataforma. `objetivoI` default -14 LUFS
 * (YouTube); para podcast se pasa -16. Chequea también que NO esté mudo: una
 * pista a -70 LUFS integrados es una pista sin audio aunque dure lo correcto.
 */
export function veredictoAudio(medida: MedidaCompleta, opciones: { objetivoI?: number; margen?: number } = {}): Chequeo[] {
  const objetivo = opciones.objetivoI ?? -14;
  const margen = opciones.margen ?? 2.5;
  const chequeos: Chequeo[] = [];
  const i = medida.loudness.integradoLufs;
  chequeos.push({
    nombre: "loudness integrado",
    ok: i !== null && Math.abs(i - objetivo) <= margen,
    detalle: i === null ? "ebur128 no devolvió integrated (¿salida truncada?)" : `${i.toFixed(1)} LUFS contra ${objetivo} ±${margen}`,
  });
  const tp = medida.loudness.picoVerdaderoDb;
  chequeos.push({
    nombre: "true peak",
    ok: tp !== null && tp <= -1.0,
    detalle: tp === null ? "sin lectura de TP" : `${tp.toFixed(1)} dBFS (techo -1.0)`,
  });
  chequeos.push({
    nombre: "no está mudo",
    ok: i === null ? false : i > -60,
    detalle: i === null ? "sin lectura" : `${i.toFixed(1)} LUFS`,
  });
  if (medida.volumen.picoDb !== null && medida.volumen.picoDb !== -Infinity && medida.volumen.picoDb > -0.1) {
    chequeos.push({ nombre: "sin clipping", ok: false, detalle: `pico ${medida.volumen.picoDb.toFixed(1)} dB: se está recortando` });
  }
  return chequeos;
}

/** Argumentos ffprobe/ffmpeg para cada medición, para que el orquestador no los invente. */
export function argumentosMediciones(ruta: string) {
  return {
    ebur128: ["-hide_banner", "-nostats", "-i", ruta, "-map", "a?", "-af", "ebur128=peak=true", "-f", "null", "-"],
    volumedetect: ["-hide_banner", "-nostats", "-i", ruta, "-map", "a?", "-af", "volumedetect", "-f", "null", "-"],
    blackdetect: ["-hide_banner", "-nostats", "-i", ruta, "-map", "v?", "-vf", "blackdetect=d=0.45:pix_th=0.10", "-an", "-f", "null", "-"],
    freezedetect: ["-hide_banner", "-nostats", "-i", ruta, "-map", "v?", "-vf", "freezedetect=n=-35:d=2.0:h=0.15", "-an", "-f", "null", "-"],
    astats: ["-hide_banner", "-nostats", "-i", ruta, "-map", "a?", "-af", "astats=measure=rms_level+peak_level", "-f", "null", "-"],
  };
}
