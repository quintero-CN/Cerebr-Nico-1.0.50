/**
 * foley.ts — EFECTOS DE SONIDO SINTETIZADOS, SIN DESCARGAR NADA (R22.1)
 * ====================================================================
 *
 * Idea portada de `lemo-opuscar` (§6 «Sound is half the film»): cada acción
 * visible tiene su sonido, y hay tres capas — aire, foley y música. El foley
 * de allá es procedural (se sintetiza), no se compra.
 *
 * Acá se sintetiza de verdad: 48 kHz, 16 bits, mono, con un generador
 * determinista (misma semilla → mismas muestras, byte a byte). El resultado es
 * un .wav que el taller ya sabe usar como `sfx` en `video_render`.
 *
 * Por qué sintetizar y no bajar un banco:
 *   · no depende de red ni de licencias;
 *   · el sonido entra a la línea de tiempo con su duración EXACTA (se mide);
 *   · un clic de interfaz no pesa 40 MB de librería.
 *
 * PURIDAD: aritmética y buffers. No lee ni escribe archivos (eso lo hace la
 * herramienta `sfx_generar`, que sí toca disco).
 */

export type TipoFoley = "clic" | "tic" | "golpe" | "whoosh" | "campana" | "papel";

export interface OpcionesFoley {
  /** Duración en segundos. Si se omite, la del tipo. */
  duracion?: number;
  /** Semilla del generador: misma semilla, mismo sonido. */
  semilla?: number;
  /** Frecuencia de muestreo (8000..96000). Por defecto 48000. */
  sampleRate?: number;
  /** Pico objetivo en dBFS (negativo). Por defecto -3. */
  gananciaDb?: number;
}

export interface FoleyGenerado {
  tipo: TipoFoley;
  muestras: Float32Array;
  sampleRate: number;
  duracion: number;
  semilla: number;
  /** Pico y RMS lineales (0..1), medidos sobre las muestras normalizadas. */
  pico: number;
  rms: number;
}

export const SAMPLE_RATE_DEFECTO = 48_000;

interface FichaFoley {
  nombre: string;
  cuando: string;
  duracion: number;
}

const FICHAS: Record<TipoFoley, FichaFoley> = {
  clic: { nombre: "Clic", cuando: "un botón, un interruptor, el golpe de una tecla", duracion: 0.09 },
  tic: { nombre: "Tic (reloj)", cuando: "el pulso de un reloj, un contador, una cuenta regresiva", duracion: 0.06 },
  golpe: { nombre: "Golpe seco (cuerpo)", cuando: "algo que cae en madera, una puerta que se cierra, un paso firme", duracion: 0.45 },
  whoosh: { nombre: "Paso de aire", cuando: "una transición rápida, algo que cruza el cuadro", duracion: 0.6 },
  campana: { nombre: "Campana", cuando: "un aviso, un final de sección, algo que se queda sonando", duracion: 1.6 },
  papel: { nombre: "Papel", cuando: "una página que se da vuelta, un rótulo que entra, una tarjeta", duracion: 0.55 },
};

export function tiposFoley(): Array<{ tipo: TipoFoley; nombre: string; cuando: string; duracionPorDefecto: number }> {
  return (Object.keys(FICHAS) as TipoFoley[]).map((t) => ({
    tipo: t,
    nombre: FICHAS[t].nombre,
    cuando: FICHAS[t].cuando,
    duracionPorDefecto: FICHAS[t].duracion,
  }));
}

export function esTipoFoley(v: string): v is TipoFoley {
  return (Object.keys(FICHAS) as string[]).includes(v);
}

/** mulberry32: 32 bits de estado, determinista y barato. */
export function generadorAleatorio(semilla: number): () => number {
  let a = (semilla >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sintetiza el foley pedido. Normaliza a `gananciaDb` (pico) para que ningún
 * sonido quede inaudible ni sature: el volumen final lo decide el render.
 */
export function generarFoley(tipo: TipoFoley, opciones: OpcionesFoley = {}): FoleyGenerado {
  const semilla = Number.isFinite(opciones.semilla) ? Math.floor(opciones.semilla as number) : 1;
  const sr = Math.round(Math.max(8000, Math.min(96000, opciones.sampleRate ?? SAMPLE_RATE_DEFECTO)));
  const dur = Math.max(0.02, Math.min(10, opciones.duracion ?? FICHAS[tipo].duracion));
  const n = Math.max(1, Math.round(dur * sr));
  const rnd = generadorAleatorio(semilla);
  const x = new Float32Array(n);
  const TAU = Math.PI * 2;

  const ruido = () => rnd() * 2 - 1;

  if (tipo === "clic" || tipo === "tic") {
    const f0 = tipo === "clic" ? 1900 : 3200;
    const tau = tipo === "clic" ? 0.008 : 0.004;
    const ataque = Math.max(1, Math.round(sr * 0.0006));
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const env = Math.exp(-t / tau);
      const cuerpo = Math.sin(TAU * f0 * t) * 0.7 + Math.sin(TAU * f0 * 1.51 * t) * 0.25;
      lp += 0.35 * (ruido() - lp);
      const chasquido = lp * Math.exp(-t / (tau * 0.6)) * 0.5;
      const subida = i < ataque ? i / ataque : 1;
      x[i] = (cuerpo * env + chasquido) * subida;
    }
  } else if (tipo === "golpe") {
    // Seno que baja de 150 a 45 Hz (el cuerpo) + chasquido de impacto.
    let fase = 0;
    let lp = 0;
    const decaimiento = 0.16;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const f = 150 * Math.exp(-t / 0.09) + 45;
      fase += (TAU * f) / sr;
      const cuerpo = Math.sin(fase) * Math.exp(-t / decaimiento);
      lp += 0.25 * (ruido() - lp);
      const impacto = lp * Math.exp(-t / 0.012) * 0.85;
      x[i] = cuerpo * 0.9 + impacto;
    }
  } else if (tipo === "whoosh") {
    // Ruido con un pasabajos que sube y baja: el aire que pasa.
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const p = t / dur;
      const env = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, p))), 2);
      const corte = 0.02 + 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, p))), 1.5);
      const a = Math.max(0.001, Math.min(0.99, corte));
      y1 += a * (ruido() - y1);
      y2 += a * (y1 - y2);
      x[i] = y2 * env * 1.6;
    }
  } else if (tipo === "campana") {
    // Parciales inarmónicos (como una campana de verdad) con decaimientos distintos.
    const f0 = 440 * (1 + (rnd() - 0.5) * 0.004);
    const parciales: Array<[number, number, number]> = [
      [1, 1.0, 1.5],
      [2.0, 0.55, 0.9],
      [2.76, 0.35, 0.65],
      [5.4, 0.2, 0.35],
      [8.93, 0.12, 0.22],
    ];
    const ataque = Math.max(1, Math.round(sr * 0.004));
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      let s = 0;
      for (const [mult, amp, tau] of parciales) s += Math.sin(TAU * f0 * mult * t) * amp * Math.exp(-t / tau);
      const subida = i < ataque ? i / ataque : 1;
      x[i] = (s / 2.2) * subida;
    }
  } else {
    // papel: chasquidos de ruido con filtro pasa-banda simple y muchos granos.
    let banda = 0;
    let lp = 0;
    let grano = 0;
    let restante = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      if (restante <= 0) {
        restante = Math.round(sr * (0.004 + rnd() * 0.03));
        grano = 0.35 + rnd() * 0.65;
      }
      restante -= 1;
      const w = ruido();
      lp += 0.45 * (w - lp);
      banda += 0.12 * (lp - banda);
      const cuerpo = lp - banda;
      const env = Math.exp(-t / 0.45) * (0.55 + 0.45 * Math.sin(TAU * 7 * t));
      x[i] = cuerpo * grano * env * 1.4;
    }
  }

  // Ventana final de 3 ms para que ningún sonido termine en un escalón (clic).
  const cola = Math.min(n, Math.round(sr * 0.003));
  for (let i = 0; i < cola; i++) {
    const k = (cola - i) / cola;
    x[n - 1 - i] *= k;
  }

  const objetivo = Math.pow(10, Math.max(-60, Math.min(0, opciones.gananciaDb ?? -3)) / 20);
  let picoCrudo = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(x[i]);
    if (a > picoCrudo) picoCrudo = a;
  }
  if (picoCrudo > 0) {
    const g = objetivo / picoCrudo;
    for (let i = 0; i < n; i++) x[i] = Math.max(-1, Math.min(1, x[i] * g));
  }

  let pico = 0;
  let suma = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(x[i]);
    if (a > pico) pico = a;
    suma += x[i] * x[i];
  }

  return {
    tipo,
    muestras: x,
    sampleRate: sr,
    duracion: Number((n / sr).toFixed(4)),
    semilla,
    pico: Number(pico.toFixed(6)),
    rms: Number(Math.sqrt(suma / n).toFixed(6)),
  };
}

/**
 * WAV PCM 16 bits mono con cabecera RIFF completa. Devuelve un Buffer para que
 * la capa de mundo lo escriba tal cual (sin pasar por texto ni base64).
 */
export function wavDeMuestras(muestras: Float32Array, sampleRate: number): Buffer {
  const datos = muestras.length * 2;
  const buf = Buffer.alloc(44 + datos);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + datos, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);           // tamaño del bloque fmt
  buf.writeUInt16LE(1, 20);            // PCM
  buf.writeUInt16LE(1, 22);            // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // bytes por segundo
  buf.writeUInt16LE(2, 32);            // alineación de bloque
  buf.writeUInt16LE(16, 34);           // bits por muestra
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(datos, 40);
  for (let i = 0; i < muestras.length; i++) {
    const v = Math.max(-1, Math.min(1, muestras[i]));
    buf.writeInt16LE(Math.round(v < 0 ? v * 32768 : v * 32767), 44 + i * 2);
  }
  return buf;
}

/** Lee la cabecera de un WAV y devuelve lo básico, o null si no lo es. */
export function leerCabeceraWav(buf: Buffer): { sampleRate: number; canales: number; bits: number; muestras: number; duracion: number } | null {
  if (buf.length < 44) return null;
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") return null;
  const canales = buf.readUInt16LE(22);
  const sampleRate = buf.readUInt32LE(24);
  const bits = buf.readUInt16LE(34);
  const bytes = buf.readUInt32LE(40);
  if (!(sampleRate > 0) || !(canales > 0) || !(bits > 0)) return null;
  const muestras = bytes / (canales * (bits / 8));
  return { sampleRate, canales, bits, muestras, duracion: Number((muestras / sampleRate).toFixed(4)) };
}
