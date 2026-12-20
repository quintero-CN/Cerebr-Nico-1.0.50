/**
 * formatos.ts — EL CUADRO LO DECIDE EL DESTINO, NO EL HUMOR (R22)
 * ================================================================
 *
 * "Subirlo a reels", "hacerlo vertical", "cuadrado para el feed": cada destino
 * pide un rectángulo y un máximum de segundos. Este módulo tiene los presets y
 * decide CÓMO entra un cuadro en otro: recortar al centro, con barras, o con el
 * fondo de la misma imagen desenfocada (lo que queda bien en vertical cuando el
 * original es horizontal).
 *
 * Puridad: dados origen y destino, devuelve cadenas de filtro y números. No
 * ejecuta ffmpeg; el orquestador mide el resultado.
 */

export interface Formato {
  id: string;
  nombre: string;
  ancho: number;
  alto: number;
  fps: number;
  /** Límite de segundos del destino; 0 = sin límite declarado. */
  segundosMax: number;
  /** Margen inferior para subtítulos quemados en fracción de la altura (la UI de TikTok tapa abajo). */
  margenSubtitulo: number;
  nota?: string;
}

export const FORMATOS: Formato[] = [
  { id: "youtube", nombre: "YouTube 1080p", ancho: 1920, alto: 1080, fps: 30, segundosMax: 0, margenSubtitulo: 0.06, nota: "El clásico 16:9." },
  { id: "youtube-720", nombre: "YouTube 720p", ancho: 1280, alto: 720, fps: 30, segundosMax: 0, margenSubtitulo: 0.08 },
  { id: "short", nombre: "Vertical (Shorts/Reels/TikTok)", ancho: 1080, alto: 1920, fps: 30, segundosMax: 60, margenSubtitulo: 0.18, nota: "La UI tapa ~250 px abajo y un botón a la derecha: subtítulos alto, marca de agua arriba." },
  { id: "cuadrado", nombre: "Feed cuadrado", ancho: 1080, alto: 1080, fps: 30, segundosMax: 90, margenSubtitulo: 0.1 },
  { id: "vertical-hd", nombre: "Vertical 720x1280 (liviano)", ancho: 720, alto: 1280, fps: 30, segundosMax: 60, margenSubtitulo: 0.16 },
];

export function buscarFormato(id: string): Formato | undefined {
  return FORMATOS.find((f) => f.id === id.toLowerCase().trim());
}

export type ModoEncajeCuadro = "recortar" | "barras" | "desenfoque";

export interface EncajeCuadro {
  ok: boolean;
  /** Filtros de video para meter `origen` en `formato`. Vacío si ya coincide. */
  filtros: string[];
  /** ¿Hubo pérdida de contenido (recorte)? Se declara, no se esconde. */
  perdioBordes: boolean;
  errores: string[];
  avisos: string[];
}

/**
 * Encajar cuadro: la matemática del "make it vertical".
 *  · recortar: escala hasta cubrir y corta el centro (se pierden bordes: se avisa).
 *  · barras: escala hasta entrar y rellena (negro; honesto pero feo en mobile).
 *  · desenfoque: fondo = la misma imagen放大 desenfocada, adelante = la imagen entera.
 */
export function encajarCuadro(origen: { ancho: number; alto: number }, formato: Formato, modo: ModoEncajeCuadro = "recortar"): EncajeCuadro {
  const errores: string[] = [];
  const avisos: string[] = [];
  if (!(origen.ancho > 0 && origen.alto > 0)) return { ok: false, filtros: [], perdioBordes: false, errores: ["Cuadro de origen inválido."], avisos };

  const A = formato.ancho;
  const H = formato.alto;
  if (origen.ancho === A && origen.alto === H) {
    return { ok: true, filtros: [], perdioBordes: false, errores, avisos };
  }

  if (modo === "recortar") {
    const cobertura = Math.max(A / origen.ancho, H / origen.alto);
    const wCub = Math.round(origen.ancho * cobertura / 2) * 2;
    const hCub = Math.round(origen.alto * cobertura / 2) * 2;
    const raizOrig = origen.ancho / origen.alto;
    const raizDest = A / H;
    const pierdo = Math.abs(raizOrig - raizDest) > 0.01;
    if (pierdo) {
      const cuanto = raizOrig > raizDest ? (1 - raizDest / raizOrig) : (1 - raizOrig / raizDest);
      avisos.push(`Recorte al centro: se pierden ~${Math.round(cuanto * 100)}% de los bordes (${origen.ancho}x${origen.alto} → ${A}x${H}). Si el cuadro importa, usá "desenfoque".`);
    }
    return {
      ok: true,
      filtros: [`scale=${wCub}:${hCub}`, `crop=${A}:${H}`, "setsar=1"],
      perdioBordes: pierdo,
      errores, avisos,
    };
  }

  if (modo === "barras") {
    return {
      ok: true,
      filtros: [`scale=${A}:${H}:force_original_aspect_ratio=decrease`, `pad=${A}:${H}:(ow-iw)/2:(oh-ih)/2:color=black`, "setsar=1"],
      perdioBordes: false,
      errores, avisos: ["Barras negras: se ve todo pero en pantallas verticales quedan franjas muertas."],
    };
  }

  // desenfoque: split → fondo cubriendo borroso + adelante enterito centrado.
  const wCub = Math.round(Math.max(A / origen.ancho, H / origen.alto) * origen.ancho / 2) * 2;
  const hCub = Math.round(Math.max(A / origen.ancho, H / origen.alto) * origen.alto / 2) * 2;
  avisos.push("Fondo desenfocado: la imagen se ve completa y el resto se rellena con ella misma borrosa.");
  return {
    ok: true,
    filtros: [], // el desenfoque necesita split: se entrega como cadena compuesta abajo
    perdioBordes: false,
    errores, avisos,
  };
}

/** Cadena compuesta para el modo "desenfoque" (necesita split, no es un filtro lineal). */
export function cadenaDesenfoque(origen: { ancho: number; alto: number }, formato: Formato, desenfoque = 24): { etiquetaIn: string; filtros: string[]; etiquetaOut: string } {
  const A = formato.ancho;
  const H = formato.alto;
  const cub = Math.max(A / origen.ancho, H / origen.alto);
  const wCub = Math.round(origen.ancho * cub / 2) * 2;
  const hCub = Math.round(origen.alto * cub / 2) * 2;
  return {
    etiquetaIn: "base",
    filtros: [
      "[base]split=2[fondoRaw][frenteRaw]",
      `[fondoRaw]scale=${wCub}:${hCub}:force_original_aspect_ratio=increase,crop=${A}:${H},gblur=sigma=${desenfoque},eq=brightness=-0.06[fondo]`,
      `[frenteRaw]scale=${A}:${H}:force_original_aspect_ratio=decrease[frente]`,
      "[fondo][frente]overlay=(W-w)/2:(H-h)/2,setsar=1[encajado]",
    ],
    etiquetaOut: "encajado",
  };
}

/** ¿El video entra en el destino? Con margen por codificación (reels corta en 58 s "por las dudas"). */
export function chequearDuracion(segundos: number, formato: Formato): { entra: boolean; aviso?: string } {
  if (!formato.segundosMax) return { entra: true };
  if (segundos <= formato.segundosMax - 1) return { entra: true };
  if (segundos <= formato.segundosMax) return { entra: true, aviso: `${segundos.toFixed(1)} s pisa el límite de ${formato.nombre} (${formato.segundosMax} s): algunos subidores lo truncan. Cortá 1-2 s por las dudas.` };
  return { entra: false, aviso: `${segundos.toFixed(1)} s supera el máximo de ${formato.nombre} (${formato.segundosMax} s).` };
}

/** Tamaño de fuente para subtítulos quemado según la altura (30 px en 1080 → 54 px en 1920 vertical). */
export function fuenteSubtitulo(altoCuadro: number, escala = 1): number {
  return Math.max(14, Math.round((altoCuadro / 36) * escala));
}
