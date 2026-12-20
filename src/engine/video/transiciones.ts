/**
 * transiciones.ts — FUNDIDOS QUE NO ROMPEN LA SINCRONÍA (R22)
 * ============================================================
 *
 * Un `xfade` de ffmpeg acorta el video: dos clips que se cruzan N frames hacen
 * que la línea de tiempo pierda N frames en esa frontera. Si el audio no pierde
 * EXACTAMENTE los mismos N frames, todo lo que viene después se corre. Es el
 * error clásico del editor que "quedó dos décimas corrido y no sé por dónde".
 *
 * La regla R21 sigue de pie: el audio manda. Por eso una transición SOLO se
 * aplica donde puede pagarse con silencio: en la frontera tiene que haber un
 * tramo silencioso (cierre de escena o pausa) que ceda los frames del cruce.
 * Si no hay silencio suficiente, la frontera se omite con motivo nombrado
 * (modo "auto") o el plan falla (modo "estricto"). Nunca se le toca a la voz.
 *
 * PURIDAD: recibe la pista y números, devuelve un plan con frames enteros.
 */

import type { Pista, TramoRender } from "./pista";
import { aSegundos } from "./pista";

/** Nombres válidos de `xfade=transition=` (subset probado; lo demás se rechaza acá). */
export const TRANSICIONES_VALIDAS = [
  "fade", "fadeblack", "fadewhite", "distance", "wipeleft", "wiperight",
  "wipeup", "wipedown", "slideleft", "slideright", "slideup", "slidedown",
  "circlecrop", "rectcrop", "diagtl", "diagtr", "diagbl", "diagbr",
  "hlslice", "hrslice", "vuslice", "vduslice", "smoothleft", "smoothright",
  "dissolve", "pixelize", "radial", "hblur", "squeezeh", "squeezev", "zoomin",
] as const;

export type NombreTransicion = typeof TRANSICIONES_VALIDAS[number];

export interface OpcionesTransicion {
  /** Nombre de xfade. */
  nombre: string;
  /** Duración del cruce en segundos; se cuantiza a frames enteros. */
  duracion: number;
  /** "auto": omite fronteras impagables con aviso. "estricto": error. */
  modo?: "auto" | "estricto";
  /** Índices de frontera (entre clip i e i+1) para limitar dónde se aplica. */
  fronteras?: number[];
}

export interface PlanFrontera {
  /** Índice de clip izquierdo (la frontera está entre clips[i] y clips[i+1]). */
  frontera: number;
  /** Offset del xfade en segundos sobre la línea de tiempo acumulada. */
  offset: number;
}

export interface PlanTransiciones {
  ok: boolean;
  nombre: NombreTransicion;
  /** Frames que cede cada frontera aplicada. Siempre >= 1. */
  framesOverlap: number;
  /** Plan por frontera aplicada, en orden, con el offset que recibe ffmpeg. */
  aplicadas: PlanFrontera[];
  /** Fronteras que quedaron con corte duro, con el motivo. */
  omitidas: Array<{ frontera: number; motivo: string }>;
  /** Tramos de audio ajustados: los silencios de frontera cedieron frames. */
  tramosAjustados: TramoRender[];
  /** Duración y frames FINALES (suma - applied * overlap). Esto va al -t y a la verificación. */
  duracion: number;
  framesTotales: number;
  errores: string[];
  avisos: string[];
}

/**
 * Busca silencio disponible que termina / empieza exactamente en la frontera.
 * Devuelve cuántos frames puede ceder cada lado, sin tocar tramos con voz.
 */
function silencioEnFrontera(tramos: TramoRender[], t: number, fps: number): { antes: number; despues: number } {
  const eps = 0.5 / fps; // medio frame de tolerancia para comparar bordes
  let antes = 0;
  let despues = 0;
  // Acumulamos offsets por posición real del tramo en la lista.
  let acum = 0;
  for (const t2 of tramos) {
    const desde = acum;
    const hasta = acum + t2.frames;
    if (t2.silencio) {
      if (Math.abs(hasta - t * fps) <= eps * fps) antes = Math.max(antes, t2.frames);
      if (Math.abs(desde - t * fps) <= eps * fps) despues = Math.max(despues, t2.frames);
    }
    acum = hasta;
  }
  return { antes, despues };
}

/** Quita `frames` al silencio que termina en la frontera (o al que empieza). */
function cederSilencio(tramos: TramoRender[], t: number, fps: number, frames: number): TramoRender[] {
  const eps = 0.5;
  let acum = 0;
  const salidas = new Map<TramoRender, number>(); // tramo -> frames nuevos
  let falta = frames;
  // Primero el que termina en la frontera (el aire después de hablar es el que se come).
  for (const t2 of tramos) {
    const hasta = acum + t2.frames;
    if (t2.silencio && Math.abs(hasta - t * fps) <= eps && t2.frames <= falta) {
      salidas.set(t2, 0);
      falta -= t2.frames;
    }
    acum = hasta;
  }
  acum = 0;
  for (const t2 of tramos) {
    const hasta = acum + t2.frames;
    if (t2.silencio && Math.abs(hasta - t * fps) <= eps && !salidas.has(t2) && t2.frames >= falta) {
      salidas.set(t2, t2.frames - falta);
      falta = 0;
      break;
    }
    acum = hasta;
  }
  if (falta > 0) {
    // Si el lado izquierdo no alcanzaba, cede el silencio que empieza en la frontera.
    acum = 0;
    for (const t2 of tramos) {
      if (t2.silencio && Math.abs(acum - t * fps) <= eps && !salidas.has(t2) && t2.frames >= falta) {
        salidas.set(t2, t2.frames - falta);
        falta = 0;
        break;
      }
      acum += t2.frames;
    }
  }
  if (falta > 0) return tramos; // no se pudo: el llamador decide
  const out: TramoRender[] = [];
  for (const t2 of tramos) {
    if (salidas.has(t2)) {
      const fr = salidas.get(t2)!;
      if (fr > 0) out.push({ ...t2, frames: fr, segundos: aSegundos(fr, fps) });
      // fr === 0 → el tramo desaparece (se lo comió el fundido)
    } else out.push(t2);
  }
  return out;
}

/**
 * Arma el plan de transiciones sobre una pista ya construida.
 * El plan es la ÚNICA fuente de offsets para el render: el render no recalcula.
 */
export function planificarTransiciones(pista: Pista, opciones: OpcionesTransicion): PlanTransiciones {
  const fps = pista.fps;
  const errores: string[] = [];
  const avisos: string[] = [];
  const modo = opciones.modo ?? "auto";

  const nombre = String(opciones.nombre ?? "fade") as NombreTransicion;
  if (!TRANSICIONES_VALIDAS.includes(nombre)) {
    return {
      ok: false, nombre: "fade", framesOverlap: 0, aplicadas: [], omitidas: [],
      tramosAjustados: pista.tramos, duracion: pista.duracion, framesTotales: pista.framesTotales,
      errores: [`Transición «${opciones.nombre}» no existe en xfade. Válidas: ${TRANSICIONES_VALIDAS.slice(0, 8).join(", ")}… (ver TRANSICIONES_VALIDAS).`],
      avisos,
    };
  }

  const framesOverlap = Math.round((opciones.duracion ?? 0) * fps);
  if (!(framesOverlap >= 1)) {
    return {
      ok: false, nombre, framesOverlap: 0, aplicadas: [], omitidas: [],
      tramosAjustados: pista.tramos, duracion: pista.duracion, framesTotales: pista.framesTotales,
      errores: [`La transición dura ${opciones.duracion} s: a ${fps} fps eso no es ni un frame. Mínimo ${aSegundos(1, fps).toFixed(3)} s.`],
      avisos,
    };
  }

  if (pista.clips.length < 2) {
    return {
      ok: true, nombre, framesOverlap, aplicadas: [], omitidas: [],
      tramosAjustados: pista.tramos, duracion: pista.duracion, framesTotales: pista.framesTotales,
      errores, avisos: [...avisos, "La pista tiene un solo clip: no hay fronteras donde fundir."],
    };
  }

  const permitidas = opciones.fronteras && opciones.fronteras.length
    ? new Set(opciones.fronteras.map((n) => Number(n)))
    : null;

  let tramos = [...pista.tramos];
  const aplicadas: PlanFrontera[] = [];
  const omitidas: Array<{ frontera: number; motivo: string }> = [];
  let acumuladoFrames = 0; // frames del video "ya emitido" contando cruces

  for (let i = 0; i < pista.clips.length - 1; i++) {
    const izq = pista.clips[i];
    const der = pista.clips[i + 1];
    acumuladoFrames += izq.frames;
    // En el AUDIO, cada cruce ya aplicado corrió las fronteras restantes hacia
    // la izquierda: la frontera i vive en (frames acumulados - cruces previos).
    // Comparar contra el tiempo sin ajustar hace que el silencio "ya no esté".
    const tFrontera = aSegundos(acumuladoFrames - aplicadas.length * framesOverlap, fps);

    if (permitidas && !permitidas.has(i)) {
      omitidas.push({ frontera: i, motivo: "excluida a pedido (opción fronteras)" });
      continue;
    }
    if (izq.frames <= framesOverlap) {
      const motivo = `el clip «${izq.id}» dura ${izq.frames} frame(s) y el fundido necesita ${framesOverlap} o menos`;
      if (modo === "estricto") errores.push(`Frontera ${i} (${izq.id} → ${der.id}): ${motivo}.`);
      else omitidas.push({ frontera: i, motivo });
      continue;
    }
    if (der.frames <= framesOverlap) {
      const motivo = `el clip «${der.id}» dura ${der.frames} frame(s) y el fundido necesita ${framesOverlap} o menos`;
      if (modo === "estricto") errores.push(`Frontera ${i} (${izq.id} → ${der.id}): ${motivo}.`);
      else omitidas.push({ frontera: i, motivo });
      continue;
    }

    const disponible = silencioEnFrontera(tramos, tFrontera, fps);
    if (disponible.antes + disponible.despues < framesOverlap) {
      const motivo = `no hay ${framesOverlap} frame(s) de silencio en la frontera (hay ${disponible.antes} antes y ${disponible.despues} después): el fundido comería voz. Dejá una pausa o usá --transicion auto.`;
      if (modo === "estricto") errores.push(`Frontera ${i} (${izq.id} → ${der.id}): ${motivo}.`);
      else omitidas.push({ frontera: i, motivo });
      continue;
    }

    const ajustados = cederSilencio(tramos, tFrontera, fps, framesOverlap);
    if (ajustados === tramos) {
      const motivo = "los silencios de la frontera no alcanzaron para ceder los frames (caso raro: silencios partidos)";
      if (modo === "estricto") errores.push(`Frontera ${i}: ${motivo}.`);
      else omitidas.push({ frontera: i, motivo });
      continue;
    }
    tramos = ajustados;
    // Offset sobre la timeline del stream izquierdo (que ya viene encogida por los cruces previos).
    const offset = aSegundos(acumuladoFrames - aplicadas.length * framesOverlap - framesOverlap, fps);
    aplicadas.push({ frontera: i, offset: Number(offset.toFixed(6)) });
  }

  const framesFinales = pista.framesTotales - aplicadas.length * framesOverlap;
  const framesAudio = tramos.reduce((s, t) => s + t.frames, 0);
  if (framesAudio !== framesFinales) {
    errores.push(`El plan no cierra: audio ${framesAudio} frames vs video ${framesFinales}. (defecto del planificador, reportalo)`);
  }
  if (aplicadas.length && modo === "auto" && omitidas.length) {
    avisos.push(`${aplicadas.length} frontera(s) con fundido, ${omitidas.length} con corte duro (ver omitidas).`);
  }

  return {
    ok: errores.length === 0,
    nombre, framesOverlap,
    aplicadas, omitidas,
    tramosAjustados: tramos,
    duracion: aSegundos(framesFinales, fps),
    framesTotales: framesFinales,
    errores, avisos,
  };
}

/** Resumen de una línea para el modelo: "3 fundidos fade de 15 frames, 2 cortes duros". */
export function resumenTransiciones(plan: PlanTransiciones): string {
  if (!plan.aplicadas.length) return `sin fundidos (${plan.omitidas.length} frontera(s) descartada(s))`;
  return `${plan.aplicadas.length} fundido(s) ${plan.nombre} de ${plan.framesOverlap} frames (${aSegundos(plan.framesOverlap, 30).toFixed(2)} s a 30fps)`
    + (plan.omitidas.length ? ` · ${plan.omitidas.length} corte(s) duro(s)` : "");
}
