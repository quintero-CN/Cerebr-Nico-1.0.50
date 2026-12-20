/**
 * pista.ts — LA PISTA ES LA ÚNICA DUEÑA DEL TIEMPO (R21)
 * ======================================================
 *
 * El problema que resuelve, sin vueltas: `recetaPresentacion` de `videoGen.ts`
 * reparte TODAS las imágenes con el mismo `segundosPorImagen` y cierra con
 * `-shortest`. Con 8 fotos de 3 s y una narración de 40 s, ffmpeg corta el AUDIO
 * a los 24 s y no avisa: el vídeo queda “terminado” y mudo a mitad de camino.
 *
 * Acá el tiempo no se estima: se cuenta. Cada tramo (una frase de narración, una
 * línea de diálogo, un silencio) se convierte en un número ENTERO de fotogramas,
 * y las fronteras salen de sumas acumuladas. El vídeo y el audio no se pueden
 * separar por más de un frame en todo el trabajo porque no se calculan dos
 * veces: se calcula una y se usa para los dos.
 *
 * LÍMITE DE PURIDAD: criterio puro. No lee disco, no lanza procesos, no hace
 * red. Recibe números y devuelve números.
 */

/** Cómo entra el material en su hueco cuando la duración no coincide. */
export type Encaje = "recorte" | "velocidad" | "relleno" | "kenburns";

export interface FuenteMedio {
  modo: "generada" | "subida";
  prompt?: string;
  seed?: number;
  ruta?: string;
  tipo: "imagen" | "video";
}

/** Un tramo de audio atómico: una línea sintetizada. */
export interface TramoAudio {
  id: string;
  /** Duración REAL medida del wav (no estimada). */
  segundos: number;
  texto?: string;
  personaje?: string;
  /** Silencio agregado después del texto, en segundos. */
  pausaDespues?: number;
}

export interface EscenaResuelta {
  id: string;
  fuente: FuenteMedio;
  /** Líneas que suenan sobre esta escena (vacío = escena muda). */
  tramos: TramoAudio[];
  /** Duración pedida para una escena muda. Se ignora si hay tramos. */
  segundosMudos?: number;
  movimiento?: boolean;
}

export interface ClipPista {
  id: string;
  escena: string;
  fuente: FuenteMedio;
  /** Fronteras en segundos, ya cuantizadas a fotogramas. */
  desde: number;
  hasta: number;
  frames: number;
  movimiento: boolean;
}

export interface SubtituloPista {
  desde: number;
  hasta: number;
  texto: string;
  personaje?: string;
}

export interface TramoRender {
  /** Id del tramo: con esto el render encuentra el wav. */
  clave: string;
  /** Duración EXACTA que debe durar en la pista, cuantizada a frames. */
  segundos: number;
  frames: number;
  silencio: boolean;
  personaje?: string;
  texto?: string;
}

export interface Pista {
  fps: number;
  ancho: number;
  alto: number;
  /** Duración total en segundos: exactamente `framesTotales / fps`. */
  duracion: number;
  framesTotales: number;
  clips: ClipPista[];
  tramos: TramoRender[];
  subtitulos: SubtituloPista[];
  musica?: string;
}

export interface OpcionesPista {
  fps?: number;
  ancho?: number;
  alto?: number;
  musica?: string;
  /** Duración de una escena muda sin dato: por defecto 3 s. */
  segundosMudosPorDefecto?: number;
}

export interface ResultadoPista {
  ok: boolean;
  pista?: Pista;
  /** Errores que impiden renderizar (nombrados, con el tramo culpable). */
  errores: string[];
  /** Cosas que no impiden renderizar pero cambian el resultado. */
  avisos: string[];
}

/** Frames de una duración, redondeando: 1 frame es la unidad mínima de verdad. */
export function aFrames(segundos: number, fps: number): number {
  if (!Number.isFinite(segundos) || !Number.isFinite(fps) || fps <= 0) return 0;
  return Math.max(0, Math.round(segundos * fps));
}

/** Segundos de un número entero de frames. Esta es la única conversión inversa. */
export function aSegundos(frames: number, fps: number): number {
  if (!Number.isFinite(frames) || !Number.isFinite(fps) || fps <= 0) return 0;
  return frames / fps;
}

/** Duración audible de un tramo: el texto más la pausa pedida. */
export function duracionTramo(tramo: TramoAudio): number {
  const base = Number.isFinite(tramo.segundos) && tramo.segundos > 0 ? tramo.segundos : 0;
  const pausa = Number.isFinite(tramo.pausaDespues ?? 0) && (tramo.pausaDespues ?? 0) > 0 ? (tramo.pausaDespues as number) : 0;
  return base + pausa;
}

export function duracionEscena(escena: EscenaResuelta, mudosPorDefecto = 3): number {
  if (escena.tramos.length) return escena.tramos.reduce((t, x) => t + duracionTramo(x), 0);
  const s = escena.segundosMudos ?? mudosPorDefecto;
  return Number.isFinite(s) && s > 0 ? s : mudosPorDefecto;
}

/**
 * Construye la pista.
 *
 * Regla dura: cada tramo se ajusta a un número entero de frames y las fronteras
 * son sumas acumuladas de esos enteros. Si el wav mide 3,214 s y el slot son 96
 * frames (3,200 s), el render recorta 14 ms de audio. Repetido 50 veces, ese
 * recorte es la diferencia entre “sincronizado” y “se va desfasando de a poco”.
 */
export function construirPista(escenas: EscenaResuelta[], opciones: OpcionesPista = {}): ResultadoPista {
  const fps = opciones.fps ?? 30;
  const ancho = opciones.ancho ?? 1920;
  const alto = opciones.alto ?? 1080;
  const mudos = opciones.segundosMudosPorDefecto ?? 3;
  const errores: string[] = [];
  const avisos: string[] = [];

  if (!Number.isFinite(fps) || fps <= 0 || fps > 120) errores.push(`fps inválido: ${fps}. Tiene que estar entre 1 y 120.`);
  if (!Number.isInteger(ancho) || !Number.isInteger(alto) || ancho < 2 || alto < 2) errores.push(`resolución inválida: ${ancho}x${alto}.`);
  else if (ancho % 2 !== 0 || alto % 2 !== 0) errores.push(`resolución impar (${ancho}x${alto}): H.264 con yuv420p exige lados pares.`);
  if (!escenas.length) errores.push("No hay escenas: una pista sin clips no se puede renderizar.");
  if (errores.length) return { ok: false, errores, avisos };

  const clips: ClipPista[] = [];
  const tramos: TramoRender[] = [];
  const subtitulos: SubtituloPista[] = [];
  let acumulado = 0;

  for (const escena of escenas) {
    if (!escena.id) { errores.push("Hay una escena sin id: sin id no se puede nombrar el error cuando falle."); continue; }
    if (escena.fuente.modo === "subida" && !escena.fuente.ruta) errores.push(`La escena «${escena.id}» es subida pero no tiene ruta.`);
    if (escena.fuente.modo === "generada" && !(escena.fuente.prompt ?? "").trim()) errores.push(`La escena «${escena.id}» es generada pero no tiene prompt.`);

    const segundos = duracionEscena(escena, mudos);
    if (!(segundos > 0)) { errores.push(`La escena «${escena.id}» dura 0: ni audio ni segundos mudos.`); continue; }

    const framesEscena = Math.max(1, aFrames(segundos, fps));
    const base = acumulado;
    clips.push({
      id: `clip-${clips.length + 1}`,
      escena: escena.id,
      fuente: escena.fuente,
      desde: aSegundos(base, fps),
      hasta: aSegundos(base + framesEscena, fps),
      frames: framesEscena,
      movimiento: escena.movimiento === true,
    });

    if (!escena.tramos.length) {
      tramos.push({ clave: `silencio-${escena.id}`, segundos: aSegundos(framesEscena, fps), frames: framesEscena, silencio: true });
      acumulado += framesEscena;
      continue;
    }

    let dentro = 0;
    for (const t of escena.tramos) {
      if (!(t.segundos > 0)) { errores.push(`El tramo «${t.id}» de la escena «${escena.id}» no tiene duración medida.`); continue; }
      const pedido = Math.max(1, aFrames(duracionTramo(t), fps));
      const disponible = framesEscena - dentro;
      if (disponible <= 0) { avisos.push(`El tramo «${t.id}» no entraba en la escena «${escena.id}»: se descartó.`); continue; }
      const fr = Math.min(pedido, disponible);
      if (fr < pedido) avisos.push(`El tramo «${t.id}» se recortó ${pedido - fr} frame(s) para no correr el video.`);

      tramos.push({ clave: t.id, segundos: aSegundos(fr, fps), frames: fr, silencio: false, personaje: t.personaje, texto: t.texto });
      const desde = aSegundos(base + dentro, fps);
      dentro += fr;
      if (t.texto && t.texto.trim()) subtitulos.push({ desde, hasta: aSegundos(base + dentro, fps), texto: t.texto.trim(), personaje: t.personaje });

      const pausa = t.pausaDespues ?? 0;
      const frPausa = pausa > 0 ? Math.min(aFrames(pausa, fps), framesEscena - dentro) : 0;
      if (frPausa > 0) {
        tramos.push({ clave: `silencio-${t.id}`, segundos: aSegundos(frPausa, fps), frames: frPausa, silencio: true, personaje: t.personaje });
        dentro += frPausa;
      }
    }

    // Si el redondeo dejó frames libres, el cierre es silencio; nunca un hueco negro.
    if (dentro < framesEscena) {
      const falta = framesEscena - dentro;
      tramos.push({ clave: `silencio-cierre-${escena.id}`, segundos: aSegundos(falta, fps), frames: falta, silencio: true });
    }
    acumulado += framesEscena;
  }

  if (errores.length) return { ok: false, errores, avisos };

  const framesTotales = clips.reduce((s, c) => s + c.frames, 0);
  const pista: Pista = {
    fps, ancho, alto,
    duracion: aSegundos(framesTotales, fps),
    framesTotales,
    clips,
    tramos,
    subtitulos,
    musica: opciones.musica,
  };

  const problemas = verificarPista(pista);
  if (problemas.length) return { ok: false, errores: problemas, avisos };
  return { ok: true, pista, errores: [], avisos };
}

/** Validaciones que no se delegan al render: acá se atajan antes de perder 20 minutos. */
export function verificarPista(pista: Pista): string[] {
  const errores: string[] = [];
  if (!pista.clips.length) errores.push("La pista no tiene clips.");
  if (!(pista.fps > 0)) errores.push(`fps inválido en la pista: ${pista.fps}.`);

  let esperado = 0;
  for (const c of pista.clips) {
    if (Math.abs(c.desde - esperado) > 1e-6) {
      errores.push(`Hueco o solape en el clip «${c.id}»: empieza en ${c.desde.toFixed(3)} s y se esperaba ${esperado.toFixed(3)} s.`);
    }
    if (c.hasta <= c.desde) errores.push(`El clip «${c.id}» no dura nada (${c.desde} → ${c.hasta}).`);
    if (c.frames < 1) errores.push(`El clip «${c.id}» quedó en 0 frames.`);
    esperado = c.hasta;
  }
  if (Math.abs(esperado - pista.duracion) > 1e-6) errores.push(`El último clip termina en ${esperado.toFixed(3)} s y la pista declara ${pista.duracion.toFixed(3)} s.`);

  const framesClips = pista.clips.reduce((s, c) => s + c.frames, 0);
  if (framesClips !== pista.framesTotales) errores.push(`Los clips suman ${framesClips} frames y la pista declara ${pista.framesTotales}.`);
  const framesAudio = pista.tramos.reduce((s, t) => s + t.frames, 0);
  if (framesAudio !== pista.framesTotales) errores.push(`El audio suma ${framesAudio} frames y el video ${pista.framesTotales}.`);

  for (const t of pista.tramos) if (t.frames < 1) errores.push(`El tramo «${t.clave}» quedó en 0 frames.`);
  for (const s of pista.subtitulos) {
    if (s.hasta <= s.desde) errores.push(`El subtítulo «${s.texto.slice(0, 30)}» no dura nada.`);
    if (s.hasta > pista.duracion + 1e-6) errores.push(`El subtítulo «${s.texto.slice(0, 30)}» termina después del final de la pista.`);
  }
  return errores;
}

/**
 * Decide cómo entra un material de duración conocida en un hueco dado.
 *
 * Orden: recortar (no se pierde nada que importe), acelerar hasta 8% (por encima
 * se nota y no se hace), y si falta más, rellenar. El relleno NO es magia: se
 * declara, para que el usuario sepa que esa imagen está congelada o con Ken
 * Burns y no “en movimiento real”.
 */
export function decidirEncaje(
  duracionFuente: number | null,
  hueco: number,
  opciones: { topeVelocidad?: number; permitirKenBurns?: boolean } = {},
): { encaje: Encaje; velocidad: number; aviso?: string } {
  const tope = opciones.topeVelocidad ?? 0.08;
  if (duracionFuente === null || !(duracionFuente > 0)) {
    return {
      encaje: opciones.permitirKenBurns === false ? "relleno" : "kenburns",
      velocidad: 1,
      aviso: "No se conoce la duración de la fuente: se usa imagen fija con movimiento.",
    };
  }
  const delta = hueco - duracionFuente;
  if (delta <= 0) return { encaje: "recorte", velocidad: 1 };
  const exceso = delta / duracionFuente;
  if (exceso <= tope) return { encaje: "velocidad", velocidad: 1 / (1 - exceso) };
  return {
    encaje: opciones.permitirKenBurns === false ? "relleno" : "kenburns",
    velocidad: 1,
    aviso: `El material dura ${duracionFuente.toFixed(2)} s y el hueco ${hueco.toFixed(2)} s (${Math.round(exceso * 100)}% más): se rellena en vez de deformarlo.`,
  };
}
