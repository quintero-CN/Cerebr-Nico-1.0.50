/**
 * audiofx.ts — CADENAS DE AUDIO QUE SE PUEDEN MEDIR DESPUÉS (R22)
 * =================================================================
 *
 * El agente necesita arreglar audio: bajar el siseo, emparejar dos fuentes,
 * hacer un efecto de "voz de radio" o "voz de gigante", acelerar una toma sin
 * comerse el tiempo de la pista. Todo eso son cadenas de filtros de ffmpeg, y
 * este módulo las CONSTRUYE sin ejecutar nada: el resultado se puede probar
 * frame a frame y el orquestador lo mide después.
 *
 * Dos invariantes que este archivo hace cumplir:
 *   · `velocidad` cambia la duración: `duracionRelativa` lo declara para que
 *     nadie llame a la cadena "sin efecto" y se corra la pista.
 *   · `tono` (pitch) NO cambia la duración percibida: asetrate va seguido de
 *     un atempo inverso. Si alguien borra el atempo, la prueba pura lo caza.
 *
 * PURIDAD: recibe opciones, devuelve filtros y números.
 */

export interface BandaEcualizacion {
  frecuencia: number; // Hz
  gananciaDb: number; // dB (+/-)
  ancho?: number;     // Q (por defecto 1.0)
}

export interface OpcionesCompresor {
  umbralDb: number;    // threshold (dB, negativo)
  ratio: number;       // 2 a 20
  ataqueMs?: number;   // ffmpeg lo pide en segundos
  releaseMs?: number;
  gananciaMakeUpDb?: number;
}

export interface OpcionesAudioFx {
  gananciaDb?: number;
  altaPasada?: number;          // Hz: corta ronquido de mesa / rumble
  bajaPasada?: number;          // Hz: corta siseo
  ecualizacion?: BandaEcualizacion[];
  compresor?: OpcionesCompresor;
  puerta?: { umbralDb: number; cierreMs?: number }; // agate: baja el ruido entre frases
  eco?: { retardosMs: number[]; mezcla?: number[]; realce?: number };
  reverberacion?: number;       // 0..1: preset de aecho (no es reverb de sala, es el truco honesto)
  tono?: number;                // semitonos -12..+12, conserva duración
  velocidad?: number;           // 0.25..4 (cambia la duración: ver duracionRelativa; atempo se encadena solo)
  normalizacion?: { iLufs?: number; tpDb?: number; lra?: number };
  fundidoEntrada?: number;      // s
  fundidoSalida?: number;       // s (necesita --duracion o se aplica con -t del lado del render)
  radio?: boolean;              // efecto "radio AM": pasa-banda + distorsión leve
}

export interface CadenaAudioFx {
  ok: boolean;
  /** Filtros en orden, listos para -af o para colgar de un pad. */
  filtros: string[];
  /** Multiplicador de duración que introducen los filtros (velocidad). 1 = no cambia. */
  duracionRelativa: number;
  /** Multiplicador de sample-rate efectivo para pitch (ya compensado; informativo). */
  errores: string[];
  avisos: string[];
}

const SR = 48000;

function redondear(n: number, cifras = 4): number {
  const p = 10 ** cifras;
  return Math.round(n * p) / p;
}

/**
 * `atempo` solo acepta 0.5..100 en ffmpeg viejo y 0.5..2 en muchos builds
 * conservadores: se encadena. sqrt para subir, 1/sqrt para bajar.
 */
export function cadenaAtempo(velocidad: number): string[] {
  if (!(velocidad > 0)) return [];
  const cadenas: string[] = [];
  let resto = velocidad;
  if (velocidad > 1) {
    while (resto > 2) { cadenas.push("atempo=2"); resto /= 2; }
    if (resto > 1.0001) cadenas.push(`atempo=${redondear(resto, 6)}`);
  } else {
    while (resto < 0.5) { cadenas.push("atempo=0.5"); resto /= 0.5; }
    if (resto < 0.9999) cadenas.push(`atempo=${redondear(resto, 6)}`);
  }
  return cadenas;
}

/** Pitch en semitonos conservando la duración: asetrate sube, atempo inverso baja. */
export function cadenaTono(tono: number): string[] {
  const factor = 2 ** (tono / 12);
  return [
    `asetrate=${SR}*${redondear(factor, 6)}`,
    `aresample=${SR}`,
    ...cadenaAtempo(redondear(1 / factor, 6)),
  ];
}

export function cadenaAudioFx(opciones: OpcionesAudioFx, duracionTotal = 0): CadenaAudioFx {
  const filtros: string[] = [];
  const errores: string[] = [];
  const avisos: string[] = [];

  if (opciones.altaPasada !== undefined) {
    if (!(opciones.altaPasada > 20 && opciones.altaPasada < 20000)) errores.push(`altaPasada fuera de rango: ${opciones.altaPasada} Hz.`);
    else filtros.push(`highpass=f=${Math.round(opciones.altaPasada)}`);
  }
  if (opciones.bajaPasada !== undefined) {
    if (!(opciones.bajaPasada > 100 && opciones.bajaPasada < 24000)) errores.push(`bajaPasada fuera de rango: ${opciones.bajaPasada} Hz.`);
    else filtros.push(`lowpass=f=${Math.round(opciones.bajaPasada)}`);
  }
  if (opciones.radio) {
    filtros.push("bandpass=f=1700:w=2400", "volume=2.2", "acompressor=threshold=0.15:ratio=10:attack=20:release=200");
    avisos.push("Efecto radio: pasa-banda + compresión agresiva. Suena a radio porque ES una franja de radio.");
  }
  for (const [i, b] of (opciones.ecualizacion ?? []).entries()) {
    if (!(b.frecuencia > 20 && b.frecuencia < 20000)) { errores.push(`Banda ${i + 1} de ecualización con frecuencia inválida: ${b.frecuencia} Hz.`); continue; }
    if (!(Math.abs(b.gananciaDb) <= 24)) { errores.push(`Banda ${i + 1}: ganancia ${b.gananciaDb} dB fuera de ±24.`); continue; }
    filtros.push(`equalizer=f=${Math.round(b.frecuencia)}:w=${b.ancho ?? 1.0}:g=${redondear(b.gananciaDb, 2)}`);
  }
  if (opciones.puerta) {
    if (!(opciones.puerta.umbralDb < 0 && opciones.puerta.umbralDb >= -90)) errores.push(`Puerta con umbral absurdo: ${opciones.puerta.umbralDb} dB.`);
    else filtros.push(`agate=threshold=${redondear(10 ** (opciones.puerta.umbralDb / 20), 6)}:attack=25:release=${opciones.puerta.cierreMs ?? 250}:ratio=12`);
  }
  if (opciones.compresor) {
    const c = opciones.compresor;
    if (!(c.umbralDb < 0 && c.umbralDb >= -80)) errores.push(`Compresor: umbral ${c.umbralDb} dB tiene que ser negativo (hasta -80).`);
    if (!(c.ratio >= 1 && c.ratio <= 20)) errores.push(`Compresor: ratio ${c.ratio} fuera de 1..20.`);
    if (errores.length) return { ok: false, filtros, duracionRelativa: 1, errores, avisos };
    const lineal = redondear(10 ** (c.umbralDb / 20), 6);
    filtros.push(`acompressor=threshold=${lineal}:ratio=${c.ratio}:attack=${c.ataqueMs ?? 20}:release=${c.releaseMs ?? 250}${c.gananciaMakeUpDb ? `:makeup=${redondear(10 ** (c.gananciaMakeUpDb / 20), 4)}` : ""}`);
  }
  if (opciones.eco) {
    const rts = opciones.eco.retardosMs.filter((m) => Number.isFinite(m) && m > 0 && m <= 5000);
    if (!rts.length) errores.push("Eco sin retardos válidos (ms).");
    else {
      const mez = opciones.eco.mezcla?.filter((n) => n >= 0 && n <= 1) ?? rts.map(() => 0.3);
      const fus = rts.map((_, i) => mez[i] ?? mez[mez.length - 1] ?? 0.3).join("|");
      filtros.push(`aecho=${opciones.eco.realce ?? 0.7}:${rts.join("|")}:${fus}`);
    }
  }
  if (opciones.reverberacion !== undefined) {
    const r = opciones.reverberacion;
    if (!(r >= 0 && r <= 1)) errores.push(`reverberacion ${r} fuera de 0..1.`);
    else if (r > 0) filtros.push(`aecho=0.8|0.65:43|107|239:${redondear(0.12 + 0.3 * r, 2)}|${redondear(0.1 + 0.28 * r, 2)}|${redondear(0.08 + 0.24 * r, 2)}`);
  }
  if (opciones.tono) {
    if (Math.abs(opciones.tono) > 12) errores.push(`Tono ${opciones.tono} semitonos: demasiado lejos, más de ±12 deja de ser voz.`);
    else filtros.push(...cadenaTono(opciones.tono));
  }
  let duracionRelativa = 1;
  if (opciones.velocidad !== undefined && Math.abs(opciones.velocidad - 1) > 1e-9) {
    if (!(opciones.velocidad >= 0.25 && opciones.velocidad <= 4)) errores.push(`velocidad ${opciones.velocidad} fuera de 0.25..4 (atempo se encadena; más allá es otra cosa).`);
    else {
      filtros.push(...cadenaAtempo(opciones.velocidad));
      duracionRelativa = 1 / opciones.velocidad;
      avisos.push(`La velocidad ${opciones.velocidad}× deja el audio en ${duracionRelativa.toFixed(3)}× de su duración: la pista tiene que recalcularse.`);
    }
  }
  if (opciones.gananciaDb !== undefined) {
    if (Math.abs(opciones.gananciaDb) > 30) errores.push(`Ganancia ${opciones.gananciaDb} dB: más de ±30 es un accidente, no una decisión.`);
    else filtros.push(`volume=${redondear(opciones.gananciaDb, 2)}dB`);
  }
  if (opciones.fundidoEntrada && opciones.fundidoEntrada > 0) {
    filtros.push(`afade=t=in:d=${redondear(opciones.fundidoEntrada, 3)}`);
  }
  if (opciones.fundidoSalida && opciones.fundidoSalida > 0) {
    if (!(duracionTotal > opciones.fundidoSalida)) {
      errores.push(`fundidoSalida de ${opciones.fundidoSalida} s necesita conocer la duración del clip (duración=${duracionTotal}); pasá --duracion o el archivo de referencia.`);
    } else {
      filtros.push(`afade=t=out:st=${redondear(duracionTotal - opciones.fundidoSalida, 3)}:d=${redondear(opciones.fundidoSalida, 3)}`);
    }
  }
  if (opciones.normalizacion) {
    const n = opciones.normalizacion;
    const i = n.iLufs ?? -14;
    const tp = n.tpDb ?? -1.5;
    if (!(i >= -30 && i <= 0)) errores.push(`Objetivo LUFS ${i} fuera de -30..0.`);
    if (!(tp <= 0 && tp >= -9)) errores.push(`True peak ${tp} fuera de -9..0.`);
    filtros.push(`loudnorm=I=${i}:TP=${tp}:LRA=${n.lra ?? 11}`);
  }

  // Invariante: una cadena con tono pero sin el atempo compensatorio es un bug.
  if (opciones.tono && Math.abs(opciones.tono) > 1e-9) {
    const hayComp = filtros.some((f) => f.startsWith("atempo="));
    if (!hayComp) errores.push("Cadena con tono pero sin atempo compensatorio: el audio cambiaría de duración.");
  }

  return { ok: errores.length === 0, filtros, duracionRelativa, errores, avisos };
}

/** Aplica la cadena a un pad de filtro ya etiquetado: `[a5]cadena[a5fx]`. */
export function cadenaSobreEtiqueta(cadena: CadenaAudioFx, etiqueta: string, sufijo = "fx"): string[] {
  if (!cadena.filtros.length) return [];
  return [`[${etiqueta}]${cadena.filtros.join(",")}[${etiqueta}${sufijo}]`];
}

/** Retardo de un efecto de sonido a un instante: adelay en milisegundos enteros. */
export function retardoSfx(desde: number): { filtro: string; ms: number } {
  const ms = Math.max(0, Math.round(desde * 1000));
  return { filtro: `adelay=${ms}`, ms };
}

/** El "efecto radio" pedido por nombre desde la herramienta, sin exponer filtros crudos. */
export function cadenaVozProtagonista(): string[] {
  return [
    "highpass=f=90",
    "equalizer=f=2500:w=1.2:g=2.5",
    "acompressor=threshold=0.12:ratio=4:attack=15:release=220:makeup=1.6",
  ];
}
