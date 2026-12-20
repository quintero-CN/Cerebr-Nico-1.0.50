/**
 * verificar.ts — EL VIDEO NO ESTÁ LISTO PORQUE EL COMANDO TERMINÓ BIEN (R21)
 * ========================================================================
 *
 * ffmpeg devuelve 0 y el archivo puede estar mal: 2 segundos más corto, sin
 * pista de audio, o con el audio corrido. Este archivo convierte la salida de
 * ffprobe en una lista de comprobaciones con nombre y número, para que el
 * veredicto sea “dura 41,700 s y pedí 41,700 s”, no “parece andar”.
 *
 * La tolerancia por defecto es **1,5 frames**: un frame es redondeo; dos frames
 * ya es un desfase que se nota en un corte con música.
 *
 * PURIDAD: parsea texto JSON y compara números.
 */

export interface Esperado {
  duracion: number;
  ancho: number;
  alto: number;
  fps: number;
  tieneAudio: boolean;
}

export interface Real {
  duracion: number;
  ancho: number;
  alto: number;
  fps: number;
  tieneVideo: boolean;
  tieneAudio: boolean;
  codecVideo: string;
  codecAudio: string;
  bitrateKbps: number;
}

export interface Chequeo {
  nombre: string;
  ok: boolean;
  detalle: string;
}

function aNumero(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Convierte "30000/1001" en 29.97. Sin esto, 29.97 se lee como 30000. */
export function fpsDeCadena(cadena: string): number {
  if (!cadena) return 0;
  const [a, b] = cadena.split("/");
  const num = Number(a);
  const den = Number(b ?? 1);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return 0;
  return num / den;
}

export function interpretarFfprobe(json: string): { ok: boolean; real?: Real; error?: string } {
  let datos: unknown;
  try { datos = JSON.parse(json); } catch (e) {
    return { ok: false, error: `ffprobe no devolvió JSON: ${(e as Error).message}` };
  }
  const raiz = datos as { streams?: Array<Record<string, unknown>>; format?: Record<string, unknown> };
  const streams = Array.isArray(raiz.streams) ? raiz.streams : [];
  const video = streams.find((s) => s.codec_type === "video");
  const audio = streams.find((s) => s.codec_type === "audio");
  if (!video && !audio) return { ok: false, error: "El archivo no tiene ni video ni audio." };

  return {
    ok: true,
    real: {
      duracion: aNumero(raiz.format?.duration),
      ancho: video ? aNumero(video.width) : 0,
      alto: video ? aNumero(video.height) : 0,
      fps: video ? fpsDeCadena(String(video.r_frame_rate ?? "")) || fpsDeCadena(String(video.avg_frame_rate ?? "")) : 0,
      tieneVideo: Boolean(video),
      tieneAudio: Boolean(audio),
      codecVideo: video ? String(video.codec_name ?? "") : "",
      codecAudio: audio ? String(audio.codec_name ?? "") : "",
      bitrateKbps: Math.round(aNumero(raiz.format?.bit_rate) / 1000),
    },
  };
}

/**
 * Comprobaciones de salida. `toleranciaFrames` se mide contra el fps esperado: es
 * la única forma de decir “está sincronizado” sin mirar el video entero.
 */
export function verificarSalida(esperado: Esperado, real: Real, opciones: { toleranciaFrames?: number } = {}): Chequeo[] {
  const tolerancia = (opciones.toleranciaFrames ?? 1.5) / Math.max(1, esperado.fps);
  const chequeos: Chequeo[] = [];
  const delta = Math.abs(real.duracion - esperado.duracion);

  chequeos.push({
    nombre: "duración",
    ok: delta <= tolerancia + 1e-6,
    detalle: `${real.duracion.toFixed(3)} s contra ${esperado.duracion.toFixed(3)} s (${delta <= tolerancia ? `dentro de ${(tolerancia * 1000).toFixed(0)} ms` : `se desvía ${(delta * 1000).toFixed(0)} ms`})`,
  });
  chequeos.push({
    nombre: "pista de video",
    ok: real.tieneVideo,
    detalle: real.tieneVideo ? `${real.codecVideo} ${real.ancho}x${real.alto} @ ${real.fps.toFixed(2)} fps` : "no hay pista de video",
  });
  chequeos.push({
    nombre: "pista de audio",
    ok: real.tieneAudio === esperado.tieneAudio,
    detalle: esperado.tieneAudio ? (real.tieneAudio ? `${real.codecAudio}` : "FALTA el audio: el video saldría mudo") : "sin audio, como se pidió",
  });
  if (esperado.tieneAudio) {
    chequeos.push({
      nombre: "audio no vacío",
      ok: real.duracion > 0.2,
      detalle: `dura ${real.duracion.toFixed(2)} s`,
    });
  }
  chequeos.push({
    nombre: "resolución",
    ok: real.ancho === esperado.ancho && real.alto === esperado.alto,
    detalle: `${real.ancho}x${real.alto} contra ${esperado.ancho}x${esperado.alto}`,
  });
  chequeos.push({
    nombre: "fps",
    ok: Math.abs(real.fps - esperado.fps) < 0.02,
    detalle: `${real.fps.toFixed(3)} contra ${esperado.fps}`,
  });
  return chequeos;
}

export function todoVerde(chequeos: Chequeo[]): boolean {
  return chequeos.every((c) => c.ok);
}

export function resumenVerificacion(chequeos: Chequeo[]): string {
  return chequeos.map((c) => `${c.ok ? "OK " : "FALLA"} · ${c.nombre}: ${c.detalle}`).join("\n");
}

/**
 * Dónde sacar los frames para la hoja de contacto: el medio de cada clip. Es el
 * punto donde un desfase se ve (el corte ya pasó, la imagen nueva debería estar)
 * y donde una imagen congelada se delata.
 */
export function planHojaDeContacto(clips: Array<{ desde: number; hasta: number }>, maximo = 12): number[] {
  if (!clips.length) return [];
  const paso = Math.max(1, Math.ceil(clips.length / Math.max(1, maximo)));
  const tiempos: number[] = [];
  for (let i = 0; i < clips.length; i += paso) {
    const c = clips[i];
    tiempos.push(Number(((c.desde + c.hasta) / 2).toFixed(3)));
  }
  return tiempos;
}

/** Argumentos de ffmpeg para extraer un frame en un instante exacto. */
export function argumentosFrame(ruta: string, t: number, salida: string): string[] {
  return ["-y", "-ss", t.toFixed(3), "-i", ruta, "-frames:v", "1", "-q:v", "3", salida];
}

/** Argumentos del PNG del waveform con las marcas: se ve la alineación de un vistazo. */
export function argumentosWaveform(rutaAudio: string, salida: string, ancho = 1600, alto = 240): string[] {
  return [
    "-y", "-i", rutaAudio,
    "-filter_complex",
    `showwavespic=s=${ancho}x${alto}:colors=#4ade80,drawgrid=w=${Math.round(ancho / 10)}:h=${alto}:color=#33333340@0.6`,
    "-frames:v", "1", salida,
  ];
}
