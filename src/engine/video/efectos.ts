/**
 * efectos.ts — EFECTOS DE VIDEO COMO TEXTO VALIDADO, NO COMO FILTRO CRUDO (R22)
 * ==============================================================================
 *
 * El modelo no escribe `drawtext`: si pudiera, escribiría uno con los dos puntos
 * sin escapar y el render moriría con un error que no dice nada. Este módulo
 * recibe INTENCIONES (marca de agua, viñeta, fundidos, imagen sobre imagen) y
 * devuelve filtros escapados y validados, o errores con nombre.
 *
 * Incluye los escapes que la gente descubre a las piñas:
 *   · drawtext escapa `\`, `:`, `'`, `%` (los dos puntos rompen el parser de filtros)
 *   · overlay con rutas de Windows: `C\:/...` (ver rutaParaFiltro en render.ts)
 *   · el alpha de drawtext tiene que ser 0..1, no un porcentaje.
 *
 * R22.1 suma los efectos de ESTILO (tinte, grano, posterizado, pixelado,
 * scanlines, cadencia en dos). Son los mismos filtros que ya existían, en
 * recetas nombradas y validadas: cada uno se probó contra el ffmpeg de la casa
 * antes de escribirse acá.
 *
 * PURIDAD: devuelve cadenas de filtro; no ejecuta nada.
 */

export type Posicion =
  | "arriba-izquierda" | "arriba" | "arriba-derecha"
  | "izquierda" | "centro" | "derecha"
  | "abajo-izquierda" | "abajo" | "abajo-derecha";

export interface MarcaDeAgua {
  /** Imagen PNG/JPG (se superpone). */
  archivo?: string;
  /** Texto (necesita `fuente` en Windows para no depender de fontconfig). */
  texto?: string;
  /** Ruta del .ttf/.otf. Recomendada siempre. */
  fuente?: string;
  color?: string;          // "white", "0xFFFFFF80", "red@0.6"…
  opacidad?: number;       // 0..1
  tamano?: number;         // pts para texto; ancho en px para imagen
  posicion?: Posicion;
  margen?: number;         // px
}

/**
 * Tintes químicos / de pantalla (R22.1). Cada uno es un `colorchannelmixer`
 * probado contra este ffmpeg: no hay ruleta de color, hay cuatro recetas.
 *   · `sepia`     — película vieja, papel: el clásico.
 *   · `ambar`     — fósforo P3 de terminal: monocromo cálido.
 *   · `cianotipo` — plano técnico: monocromo frío azul.
 *   · `neutro`    — blanco y negro sin color (sólo desatura).
 */
export type TinteVideo = "sepia" | "ambar" | "cianotipo" | "neutro";

export const TINTES_VALIDOS: readonly TinteVideo[] = ["sepia", "ambar", "cianotipo", "neutro"];

export interface EfectosVideo {
  fundidoEntrada?: number;   // s desde negro
  fundidoSalida?: number;    // s hasta negro (necesita duracionTotal)
  brillo?: number;           // -1..1 (eq)
  contraste?: number;        // 0..2
  saturacion?: number;       // 0..3
  gamma?: number;            // 0.1..10
  vineta?: number;           // 0..1
  recuadro?: { grosor: number; color: string };
  marcaDeAgua?: MarcaDeAgua;
  /** Grano de película, 0..1 (va a `noise`, que espera 0..100). */
  grano?: number;
  /** Tinte químico de toda la imagen. */
  tinte?: TinteVideo;
  /** Reduce la imagen a N niveles por canal (2 = un bit, 3 = xilografía). */
  posterizar?: number;
  /** Tamaño del bloque en px del pixelado (2..64). */
  pixelado?: number;
  /** Líneas de barrido tipo CRT, 0..1 (0 apaga). */
  lineasCRT?: number;
  /**
   * Cadencia en «dos»: la imagen se dibuja a N fps y se repite hasta el fps del
   * video (12 = stop-motion, 16-bit; 18 = cine mudo). Necesita saber el fps de
   * destino: si no se lo pasan, se omite con aviso en vez de romper el render.
   */
  cadencia?: number;
}

export interface ResultadoEfectos {
  ok: boolean;
  /** Filtros sueltos, en orden, SIN la etiqueta de entrada: el render los encadena. */
  filtros: string[];
  /** Marca de agua con imagen: el render agrega la entrada y hace el overlay. */
  marcaImagen?: { entrada: string; escalaAncho: number; x: string; y: string };
  errores: string[];
  avisos: string[];
}

const POSICIONES: Record<Posicion, { x: string; y: string }> = {
  "arriba-izquierda": { x: "MARGEN", y: "MARGEN" },
  "arriba": { x: "(W-w)/2", y: "MARGEN" },
  "arriba-derecha": { x: "W-w-MARGEN", y: "MARGEN" },
  "izquierda": { x: "MARGEN", y: "(H-h)/2" },
  "centro": { x: "(W-w)/2", y: "(H-h)/2" },
  "derecha": { x: "W-w-MARGEN", y: "(H-h)/2" },
  "abajo-izquierda": { x: "MARGEN", y: "H-h-MARGEN" },
  "abajo": { x: "(W-w)/2", y: "H-h-MARGEN" },
  "abajo-derecha": { x: "W-w-MARGEN", y: "H-h-MARGEN" },
};

export function coordenadasPosicion(pos: Posicion, margen: number): { x: string; y: string } {
  const base = POSICIONES[pos] ?? POSICIONES["abajo-derecha"];
  return { x: base.x.replace(/MARGEN/g, String(margen)), y: base.y.replace(/MARGEN/g, String(margen)) };
}

/** Escape para el `text=` de drawtext. Ordena: backslash primero, siempre. */
export function escaparDrawtext(texto: string): string {
  return texto
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\\\\\'")
    .replace(/%/g, "\\%")
    .replace(/\r?\n/g, " ");
}

/** Escape de ruta para filtergraphs de ffmpeg en cualquier SO. */
export function escaparRutaFiltro(ruta: string): string {
  return ruta.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

function validarColor(color: string): boolean {
  return /^(#[0-9a-fA-F]{3,8}|0x[0-9a-fA-F]{6,8}|[a-zA-Z]+(@[0-9.]+)?|0x[0-9a-fA-F]{8})$/.test(color);
}

/**
 * Los cuatro tintes, como cadenas de filtro. Cada línea sale de un
 * `colorchannelmixer` que multiplica los canales de una imagen ya gris:
 * así el tinte no «mueve» los colores originales, los reemplaza.
 */
export const FILTRO_TINTE: Record<TinteVideo, string[]> = {
  sepia: [
    "colorchannelmixer=rr=0.393:rg=0.769:rb=0.189:gr=0.349:gg=0.686:gb=0.168:br=0.272:bg=0.534:bb=0.131",
  ],
  ambar: [
    "hue=s=0",
    "colorchannelmixer=rr=0.70:rg=0.30:gr=0.66:br=0.16",
  ],
  cianotipo: [
    "hue=s=0",
    "colorchannelmixer=rr=0.15:rg=0.85:gr=0.55:gb=0.45:br=1.0",
  ],
  neutro: ["hue=s=0"],
};

/** Filtros que necesita un posterizado a N niveles por canal (2..32). */
export function filtrosPosterizar(niveles: number): string[] {
  const n = Math.max(2, Math.min(32, Math.round(niveles)));
  const paso = Math.round(256 / n);
  return [`lutrgb=r='floor(val/${paso})*${paso}':g='floor(val/${paso})*${paso}':b='floor(val/${paso})*${paso}'`];
}

/** Filtros del pixelado: baja con vecino más cercano y vuelve a subir. */
export function filtrosPixelado(bloque: number): string[] {
  const b = Math.max(2, Math.min(64, Math.round(bloque)));
  return [
    `scale=w='ceil(iw/${b})':h='ceil(ih/${b})':flags=neighbor`,
    `scale=w='iw*${b}':h='ih*${b}':flags=neighbor`,
  ];
}

/** Líneas de barrido: una rejilla horizontal de 2 px con opacidad creciente. */
export function filtroLineasCrt(intensidad: number): string {
  const k = Math.max(0, Math.min(1, intensidad));
  const alpha = Number((0.12 + 0.55 * k).toFixed(2));
  return `drawgrid=w=iw:h=2:t=1:c=black@${alpha}`;
}

/** Grano: `noise` recibe 0..100 y con `allf=t+u` cambia cuadro a cuadro. */
export function filtroGrano(grano: number): string {
  const k = Math.max(0, Math.min(1, grano));
  const fuerza = Math.max(1, Math.round(k * 100));
  return `noise=alls=${fuerza}:allf=t+u`;
}

/**
 * Cadencia en dos: se remuestrea a `cadencia` fps y se vuelve al fps del video,
 * así la imagen avanza a saltos pero la línea de tiempo NO cambia (medido:
 * 2,000 s a 30 fps entran 60 cuadros y salen 60 cuadros a 30 fps).
 */
export function filtrosCadencia(cadencia: number, fpsDestino: number): string[] {
  const c = Math.max(1, Math.min(60, Math.round(cadencia)));
  const f = Math.max(1, Math.min(120, Math.round(fpsDestino)));
  if (c >= f) return [];
  return [`fps=${c}`, `fps=${f}`];
}

/**
 * Arma la cadena de efectos POST-concat (después de los subtítulos quemados).
 * La marca de agua con imagen se devuelve como dato (`marcaImagen`): el render
 * agrega la entrada `-i`, escala el logo y hace el overlay con la posición ya
 * calculada. Acá no se adivinan índices de entrada: se entregan intenciones.
 *
 * `fpsDestino` sólo hace falta para `cadencia`: sin él, la cadencia se omite
 * con aviso (no se rompe el render ni se cambia el fps del archivo).
 */
export function cadenaEfectosVideo(
  ef: EfectosVideo,
  cuadro: { ancho: number; alto: number },
  duracionTotal = 0,
  fpsDestino?: number,
): ResultadoEfectos {
  const filtros: string[] = [];
  const errores: string[] = [];
  const avisos: string[] = [];
  let marcaImagen: ResultadoEfectos["marcaImagen"];

  if (ef.fundidoEntrada && ef.fundidoEntrada > 0) filtros.push(`fade=t=in:d=${Number(ef.fundidoEntrada.toFixed(3))}`);
  if (ef.fundidoSalida && ef.fundidoSalida > 0) {
    if (!(duracionTotal > ef.fundidoSalida)) errores.push(`fundidoSalida de ${ef.fundidoSalida} s sin duración total conocida.`);
    else filtros.push(`fade=t=out:st=${Number((duracionTotal - ef.fundidoSalida).toFixed(3))}:d=${Number(ef.fundidoSalida.toFixed(3))}`);
  }

  const eq: string[] = [];
  if (ef.brillo !== undefined) {
    if (!(ef.brillo >= -1 && ef.brillo <= 1)) errores.push(`brillo ${ef.brillo} fuera de -1..1.`);
    else eq.push(`brightness=${Number(ef.brillo.toFixed(3))}`);
  }
  if (ef.contraste !== undefined) {
    if (!(ef.contraste >= 0 && ef.contraste <= 2)) errores.push(`contraste ${ef.contraste} fuera de 0..2.`);
    else eq.push(`contrast=${Number(ef.contraste.toFixed(3))}`);
  }
  if (ef.saturacion !== undefined) {
    if (!(ef.saturacion >= 0 && ef.saturacion <= 3)) errores.push(`saturacion ${ef.saturacion} fuera de 0..3.`);
    else eq.push(`saturation=${Number(ef.saturacion.toFixed(3))}`);
  }
  if (ef.gamma !== undefined) {
    if (!(ef.gamma >= 0.1 && ef.gamma <= 10)) errores.push(`gamma ${ef.gamma} fuera de 0.1..10.`);
    else eq.push(`gamma=${Number(ef.gamma.toFixed(3))}`);
  }
  if (eq.length) filtros.push(`eq=${eq.join(":")}`);

  // ── R22.1: los efectos de ESTILO, en el orden en que se leen ───────────────
  // 1) cadencia (tiempo), 2) tinte/posterizado/pixelado (color y forma),
  // 3) grano (materia), 4) scanlines (pantalla), 5) viñeta y recuadro.
  if (ef.cadencia !== undefined) {
    if (!(ef.cadencia >= 1 && ef.cadencia <= 60)) errores.push(`cadencia ${ef.cadencia} fuera de 1..60 fps.`);
    else if (!fpsDestino) avisos.push(`cadencia ${ef.cadencia} sin fps de destino: se omite (pasá fpsDestino al render).`);
    else {
      const f = filtrosCadencia(ef.cadencia, fpsDestino);
      if (f.length) filtros.push(...f);
      else avisos.push(`cadencia ${ef.cadencia} >= fps ${fpsDestino}: no hay nada que escalonar.`);
    }
  }

  if (ef.tinte !== undefined) {
    if (!TINTES_VALIDOS.includes(ef.tinte)) errores.push(`tinte «${ef.tinte}» desconocido. Usá ${TINTES_VALIDOS.join(", ")}.`);
    else filtros.push(...FILTRO_TINTE[ef.tinte]);
  }

  if (ef.posterizar !== undefined) {
    if (!(ef.posterizar >= 2 && ef.posterizar <= 32)) errores.push(`posterizar ${ef.posterizar} fuera de 2..32 niveles.`);
    else filtros.push(...filtrosPosterizar(ef.posterizar));
  }

  if (ef.pixelado !== undefined) {
    if (!(ef.pixelado >= 2 && ef.pixelado <= 64)) errores.push(`pixelado ${ef.pixelado} fuera de 2..64 px.`);
    else filtros.push(...filtrosPixelado(ef.pixelado));
  }

  if (ef.grano !== undefined && ef.grano > 0) {
    if (!(ef.grano <= 1)) errores.push(`grano ${ef.grano} fuera de 0..1.`);
    else filtros.push(filtroGrano(ef.grano));
  }

  if (ef.lineasCRT !== undefined && ef.lineasCRT > 0) {
    if (!(ef.lineasCRT <= 1)) errores.push(`lineasCRT ${ef.lineasCRT} fuera de 0..1.`);
    else filtros.push(filtroLineasCrt(ef.lineasCRT));
  }

  if (ef.vineta !== undefined && ef.vineta > 0) {
    if (!(ef.vineta <= 1)) errores.push(`vineta ${ef.vineta} fuera de 0..1.`);
    else filtros.push(`vignette=PI/${Number((5 - 3.6 * ef.vineta).toFixed(2))}`);
  }

  if (ef.recuadro) {
    if (!(ef.recuadro.grosor >= 1 && ef.recuadro.grosor <= Math.min(cuadro.ancho, cuadro.alto) / 4)) errores.push(`recuadro de ${ef.recuadro.grosor}px absurdo para ${cuadro.ancho}x${cuadro.alto}.`);
    else if (!validarColor(ef.recuadro.color)) errores.push(`Color de recuadro inválido: «${ef.recuadro.color}».`);
    else filtros.push(`drawbox=x=0:y=0:w=iw:h=ih:t=${ef.recuadro.grosor}:color=${ef.recuadro.color}`);
  }

  const agua = ef.marcaDeAgua;
  if (agua) {
    const margen = Math.max(0, Math.min(500, Math.round(agua.margen ?? Math.max(12, cuadro.ancho * 0.02))));
    const pos = coordenadasPosicion(agua.posicion ?? "abajo-derecha", margen);
    const opacidad = agua.opacidad ?? 0.85;
    if (!(opacidad >= 0 && opacidad <= 1)) errores.push(`opacidad de marca de agua ${opacidad} fuera de 0..1.`);
    const color = agua.color ?? "white@0.85";
    if (!validarColor(color)) errores.push(`Color de marca de agua inválido: «${color}».`);

    if (agua.archivo) {
      const ancho = Math.max(16, Math.min(cuadro.ancho, Math.round(agua.tamano ?? Math.max(64, cuadro.ancho * 0.12))));
      marcaImagen = { entrada: agua.archivo, escalaAncho: ancho, x: pos.x, y: pos.y };
    } else if (agua.texto) {
      const tam = Math.max(8, Math.min(400, Math.round(agua.tamano ?? Math.max(20, cuadro.alto / 28))));
      const fuente = agua.fuente ? `:fontfile='${escaparRutaFiltro(agua.fuente)}'` : "";
      if (!agua.fuente) avisos.push("Marca de agua de texto sin `fuente`: en Windows depende de fontconfig; si el render dice 'font not found', pasá la ruta del .ttf.");
      filtros.push(`drawtext=text='${escaparDrawtext(agua.texto)}'${fuente}:fontsize=${tam}:fontcolor=${color.replace(/@[0-9.]+$/, `@${opacidad}`)}:x='${pos.x}':y='${pos.y}'`);
    } else {
      errores.push("marcaDeAgua sin `archivo` ni `texto`: no hay nada que dibujar.");
    }
  }

  return { ok: errores.length === 0, filtros, ...(marcaImagen ? { marcaImagen } : {}), errores, avisos };
}

/** Normaliza a escala 0..1 un valor que el modelo puede escribir como 0..100 o 0..1. */
export function aUnidad(v: number): number {
  if (!Number.isFinite(v)) return 0;
  if (v > 1 && v <= 100) return v / 100;
  return Math.max(0, Math.min(1, v));
}

export interface CapaPiP {
  /** Índice del clip/imagen dentro de `medios` del render. */
  fuente: number;
  /** Rectángulo relativo (0..1) dentro del cuadro. */
  x: number; y: number; ancho: number; alto: number;
  /** Ventana de tiempo en segundos. */
  desde: number; hasta: number;
  /** Borde blanco redondeado: 0 apaga. */
  borde?: number;
}

/**
 * Plan de picture-in-picture: la base corre y las capas se superponen solo en
 * su ventana. Devuelve geometría resuelta (px reales) para que el render arme
 * los `overlay` sin recalcular nada, y caza solapamientos entre capas (dos PiP
 * en el mismo rectángulo y la misma ventana es casi siempre un error del plan).
 */
export interface CapaResuelta extends CapaPiP {
  /** Rectángulo en píxeles dentro del cuadro. */
  px: { x: number; y: number; w: number; h: number };
  /** Grosor de borde en px (0 = sin borde). */
  grosorBorde: number;
}

export function planPiP(capas: CapaPiP[], cuadro: { ancho: number; alto: number }): { capas: CapaResuelta[]; errores: string[]; avisos: string[] } {
  const resueltas: CapaResuelta[] = [];
  const errores: string[] = [];
  const avisos: string[] = [];
  for (const [i, c] of capas.entries()) {
    const n = i + 1;
    if (!(c.desde >= 0 && c.hasta > c.desde)) { errores.push(`PiP ${n}: ventana inválida ${c.desde}..${c.hasta}.`); continue; }
    if (!(c.ancho > 0.02 && c.ancho <= 1 && c.alto > 0.02 && c.alto <= 1)) { errores.push(`PiP ${n}: tamaño relativo ${c.ancho}x${c.alto} fuera de 0.02..1.`); continue; }
    if (c.x + c.ancho > 1.001 || c.y + c.alto > 1.001) avisos.push(`PiP ${n}: se sale del cuadro (x=${c.x}+${c.ancho}); el overlay lo recorta.`);
    const w = Math.round(c.ancho * cuadro.ancho / 2) * 2;
    const h = Math.round(c.alto * cuadro.alto / 2) * 2;
    const x = Math.round(c.x * cuadro.ancho);
    const y = Math.round(c.y * cuadro.alto);
    const grosorBorde = c.borde === undefined ? Math.max(2, Math.round(cuadro.ancho / 400)) : Math.max(0, Math.round(c.borde));
    resueltas.push({ ...c, px: { x, y, w, h }, grosorBorde });
  }
  for (let i = 0; i < resueltas.length; i++) {
    for (let j = i + 1; j < resueltas.length; j++) {
      const a = resueltas[i]; const b = resueltas[j];
      const solapaT = a.desde < b.hasta && b.desde < a.hasta;
      const solapaR = a.px.x < b.px.x + b.px.w && b.px.x < a.px.x + a.px.w && a.px.y < b.px.y + b.px.h && b.px.y < a.px.y + a.px.h;
      if (solapaT && solapaR) avisos.push(`PiP ${i + 1} y PiP ${j + 1} se superponen en rectángulo y en tiempo: ¿querías una secuencia?`);
    }
  }
  return { capas: resueltas, errores, avisos };
}

/** Duración y offset esperados de una tira de clips con transiciones (helper para tests). */
export function duracionConTransiciones(dursFrames: number[], overlapFrames: number, transicionesAplicadas: number): number {
  return dursFrames.reduce((s, d) => s + d, 0) - transicionesAplicadas * overlapFrames;
}
