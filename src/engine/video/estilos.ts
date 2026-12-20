/**
 * estilos.ts — BIBLIOTECA DE ESTILOS DE CINE HECHOS EN CÓDIGO (R22.1)
 * ====================================================================
 *
 * QUÉ PROBLEMA CIERRA
 * ───────────────────
 * La idea viene de `lemo-opuscar` (lemomo-ai): «un estilo es una receta que el
 * agente sigue», con una paleta, una calidad de movimiento y un tipo de letra
 * propios. En CerebroNico el taller de video sabía hacer TODO (transiciones,
 * efectos, audio, subtítulos) pero cada vez que el usuario decía «hacelo tipo
 * terminal viejo» o «con onda de película muda», el modelo tenía que inventar
 * la combinación de parámetros — y la inventaba distinta cada vez.
 *
 * Acá los estilos son DATOS: cada uno trae su receta de efectos de imagen
 * (los campos que `efectos.ts` valida), su tipografía de subtítulos, su
 * transición, su cadencia de animación y su ajuste de voz/música. No es un
 * renderizador nuevo: es la MISMA cadena de ffmpeg que ya existe, puesta en
 * una receta con nombre, probada y documentada.
 *
 * HONESTIDAD (lo que este módulo NO es)
 * ──────────────────────────────────────
 * Los estilos de `lemo-opuscar` se DIBUJAN (canvas/WebGL, cuadro por cuadro en
 * un navegador headless) y por eso pueden hacer cosas que ffmpeg no hace. Los
 * de acá son GRADUACIONES DE IMAGEN + TIPO + TIEMPO + SONIDO sobre el video que
 * ya tenés: grano, tinte químico, posterizado, pixelado, scanlines, cadencia en
 * dos, paleta para pedir las imágenes y letra para los subtítulos. Cada estilo
 * lo dice en `reserva` — lo que NO hace — para que nadie prometa un dibujo a
 * mano alzada que acá no existe.
 *
 * PURIDAD: datos y funciones puras. No lee archivos, no llama a ffmpeg.
 */

import type { EfectosVideo, TinteVideo } from "./efectos";
import type { EstiloAss } from "./subtitulos";
import type { OpcionesAudioFx } from "./audiofx";

export interface TransicionEstilo {
  nombre: string;
  duracion: number;
}

export interface AudioEstilo {
  /** Cadena para la voz (se pasa a `audio_procesar` o al plan de audio). */
  voz?: OpcionesAudioFx;
  /** Volumen de la música de fondo, 0..1 (el render hace el ducking). */
  volumenMusica: number;
  ducking: boolean;
}

export interface EstiloVideo {
  id: string;
  nombre: string;
  /** Categoría por lo que se VE, como en el catálogo original. */
  categoria: string;
  /** Para qué trabajo sirve, en una frase. */
  cuando: string;
  /** El "movimiento nativo" del estilo: lo que sólo este estilo hace bien. */
  motivo: string;
  /** Receta de estilo en prosa: es lo que lee el agente antes de dirigir. */
  prompt: string;
  /** 4 hex: se usan para pedir las imágenes y para mirar la paleta de un vistazo. */
  paleta: string[];
  efectos: EfectosVideo;
  subtitulos: EstiloAss;
  transicion: TransicionEstilo;
  audio: AudioEstilo;
  /** Qué comprobar DESPUÉS de aplicar el estilo (no dar por bueno a ojo). */
  mirar: string;
  /** Lo que este estilo NO hace: límite declarado, no defecto escondido. */
  reserva: string;
}

const SANS = "Arial";
const SERIF = "Georgia";
const MONO = "Consolas";

/**
 * 16 estilos destilados de las 15 categorías del catálogo original, elegidos
 * porque su apariencia se puede construir de verdad con los filtros que este
 * ffmpeg tiene compilados (comprobado contra `ffmpeg -filters`).
 */
export const ESTILOS: Record<string, EstiloVideo> = {
  acuarela: {
    id: "acuarela",
    nombre: "Acuarela sobre papel",
    categoria: "Pintura",
    cuando: "Relatos en primera persona, diarios de viaje, cuadernos de campo.",
    motivo: "el papel es el borrador: lo que se va, se va en niebla del color del papel",
    prompt:
      "Papel cálido y fibroso debajo de todo; el color entra por capas transparentes, nunca por línea vectorial. La luz es papel sin pintar. Una sola tinta de acento reservada a un objeto que vuelve. Tipo serif elegante para títulos y subtítulos, manuscrita para notas.",
    paleta: ["#f3e2c8", "#9fb4c4", "#5f7486", "#c8442a"],
    efectos: { grano: 0.06, saturacion: 1.14, contraste: 1.05, brillo: 0.01, vineta: 0.12, fundidoEntrada: 1.2, fundidoSalida: 1.2 },
    subtitulos: { fuente: SERIF, tamano: 46, color: "#2e2620", contorno: 2, sombra: 0, margenVertical: 74, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.9 },
    audio: { voz: { altaPasada: 90, compresor: { umbralDb: -18, ratio: 3 } }, volumenMusica: 0.18, ducking: true },
    mirar: "que el grano no ensucie las caras y que el subtítulo oscuro siga legible sobre zonas claras (mirá la hoja de contacto).",
    reserva: "no dibuja trazos con pincel: la acuarela es graduación de imagen, no pintura generada.",
  },

  "tinta-china": {
    id: "tinta-china",
    nombre: "Tinta china (aguada)",
    categoria: "Oficios tradicionales",
    cuando: "Leyendas, fábulas, relatos de oficio, cualquier cosa que pida silencio.",
    motivo: "el vacío manda: el negro es tinta y el blanco es papel no tocado",
    prompt:
      "Sólo tonos de tinta: negro cálido, gris y papel. Sin color. El trazo vale por el gesto, no por el detalle. Composición con mucho vacío. Tipo serif sobria, sin adornos, y títulos escritos en vertical cuando el tema lo pide.",
    paleta: ["#f4f1e8", "#8a8a82", "#2b2b28", "#101010"],
    efectos: { tinte: "neutro", contraste: 1.22, grano: 0.09, vineta: 0.22, fundidoEntrada: 1.0, fundidoSalida: 1.4 },
    subtitulos: { fuente: SERIF, tamano: 44, color: "white", contorno: 2.5, sombra: 0, margenVertical: 72, alineacion: 2 },
    transicion: { nombre: "fadeblack", duracion: 1.1 },
    audio: { voz: { altaPasada: 80, compresor: { umbralDb: -20, ratio: 2.5 } }, volumenMusica: 0.14, ducking: true },
    mirar: "que el negro quede con detalle (si se tapa, bajá contraste a 1.1) y que la música no llene los silencios.",
    reserva: "no simula el gesto del pincel ni la dispersión de la tinta en el papel.",
  },

  "terminal-crt": {
    id: "terminal-crt",
    nombre: "Terminal CRT (fósforo ámbar)",
    categoria: "Pantallas",
    cuando: "Logs, explicaciones técnicas, manifiestos, arranques con contador.",
    motivo: "el texto se escribe: el subtítulo es salida de consola, no un cartel",
    prompt:
      "Una sola pantalla monofósforo ámbar sobre vidrio oscuro, con scanlines y curvatura. Todo —títulos, paisajes, caras— está hecho de caracteres en una rejilla. El texto entra tecleado y hay un cursor que late. Un solo color frío de excepción para el objeto emocional.",
    paleta: ["#1a1207", "#ffb000", "#ffd27f", "#f2f2f2"],
    efectos: { tinte: "ambar", lineasCRT: 0.55, grano: 0.16, contraste: 1.12, brillo: -0.02, cadencia: 12, fundidoEntrada: 0.35, fundidoSalida: 0.5 },
    subtitulos: { fuente: MONO, tamano: 44, color: "#ffb000", contorno: 2, sombra: 0, margenVertical: 66, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.1 },
    audio: { voz: { altaPasada: 140, bajaPasada: 6500, compresor: { umbralDb: -18, ratio: 3.5 } }, volumenMusica: 0.16, ducking: true },
    mirar: "que el ámbar no reviente en blancos: si la imagen ya era clara, bajá brillo o contraste antes de sumar el tinte.",
    reserva: "no rehace la imagen en caracteres sobre una rejilla: eso pide un renderizador de glifos (navegador), no ffmpeg.",
  },

  "cine-mudo": {
    id: "cine-mudo",
    nombre: "Cine mudo (1920s)",
    categoria: "Cine y cinta",
    cuando: "Comedia física, homenaje, cualquier historia que se entienda sin palabras.",
    motivo: "el cartel de intertítulo: la frase entra como placa y se va como placa",
    prompt:
      "Sepia cálido, grano grueso, viñeta de lente antigua y cadencia irregular. Los carteles de texto son placas centradas con marco negro. Los gestos son amplios y la cámara es fija. La música es la que cuenta la historia: no hay voz.",
    paleta: ["#d9c7a3", "#8a6f45", "#2b2016", "#0d0a07"],
    efectos: { tinte: "sepia", grano: 0.34, contraste: 1.08, vineta: 0.42, cadencia: 18, fundidoEntrada: 0.7, fundidoSalida: 0.9 },
    subtitulos: { fuente: SERIF, tamano: 50, color: "#f6ecd6", contorno: 3, sombra: 1, margenVertical: 70, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.6 },
    audio: { voz: { altaPasada: 120, bajaPasada: 5200, compresor: { umbralDb: -16, ratio: 4 } }, volumenMusica: 0.28, ducking: true },
    mirar: "que el sepia no aplaste el detalle en sombra y que el grano se mueva (si está quieto, es una foto con ruido).",
    reserva: "no añade parpadeo de proyector ni saltos de empalme: la cadencia en dos imita el paso, no el daño del soporte.",
  },

  "plano-tecnico": {
    id: "plano-tecnico",
    nombre: "Plano técnico (cianotipo)",
    categoria: "Diagramas",
    cuando: "Explicar cómo funciona algo, patentes, procesos, piezas.",
    motivo: "la cota que aparece: el número manda sobre el dibujo",
    prompt:
      "Azul de cianotipo, líneas claras y precisas, sin sombras decorativas. Todo se explica con medidas y llamadas. Tipo monoespaciado o de rotulador técnico. El movimiento es un zoom lento y constante, nunca un adorno.",
    paleta: ["#0d2a4a", "#1f5f9e", "#cfe4f5", "#ffffff"],
    efectos: { tinte: "cianotipo", contraste: 1.28, grano: 0.05, vineta: 0.08, fundidoEntrada: 0.3, fundidoSalida: 0.4 },
    subtitulos: { fuente: MONO, tamano: 40, color: "#e8f3ff", contorno: 2, sombra: 0, margenVertical: 64, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.3 },
    audio: { voz: { altaPasada: 100, compresor: { umbralDb: -18, ratio: 3 } }, volumenMusica: 0.15, ducking: true },
    mirar: "que las líneas finas sobrevivan al render: renderizá final (no proxy) antes de juzgar un plano técnico.",
    reserva: "no dibuja el diagrama: las líneas y las cotas tienen que venir en la imagen o en la pista.",
  },

  risografia: {
    id: "risografia",
    nombre: "Risografía (2 tintas)",
    categoria: "Impresión",
    cuando: "Piezas con humor, fanzine, cultura pop, algo que se quiera barato y vivo.",
    motivo: "el registro corrido: una tinta no cae exactamente sobre la otra",
    prompt:
      "Dos tintas planas (rosa fluorescente y azul) con registro imperfecto, áreas grandes de color y papel visible. Sin degradados: bandas. La tipografía es gruesa y se sale del margen a propósito.",
    paleta: ["#fff6e5", "#ff48b0", "#0078bf", "#1b1b1b"],
    efectos: { saturacion: 1.3, contraste: 1.08, posterizar: 6, grano: 0.12, vineta: 0.06, fundidoEntrada: 0.2, fundidoSalida: 0.25 },
    subtitulos: { fuente: SANS, tamano: 46, color: "#1b1b1b", contorno: 3, sombra: 0, margenVertical: 68, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.15 },
    audio: { voz: { altaPasada: 95, compresor: { umbralDb: -17, ratio: 3 } }, volumenMusica: 0.2, ducking: true },
    mirar: "que el posterizado de 6 niveles no haga vibrar los bordes con el movimiento: si vibra, poné sin_movimiento o bajá a cadencia 12.",
    reserva: "no separa la imagen en dos planchas reales: el efecto es de color, no de impresión.",
  },

  xilografia: {
    id: "xilografia",
    nombre: "Xilografía / grabado",
    categoria: "Impresión",
    cuando: "Cuentos con peso, oficios antiguos, cualquier cosa con filo.",
    motivo: "el alto contraste: la luz se TALLA, no se pinta",
    prompt:
      "Blanco y negro de alto contraste, tres niveles y nada más. Las sombras son áreas talladas, los bordes duros. Papel ligeramente sucio. Títulos en letra de imprenta antigua, sin ornamento.",
    paleta: ["#efe7d3", "#b8a98a", "#1d1a16", "#000000"],
    efectos: { posterizar: 3, contraste: 1.32, brillo: -0.02, grano: 0.1, vineta: 0.18, fundidoEntrada: 0.4, fundidoSalida: 0.5 },
    subtitulos: { fuente: SERIF, tamano: 48, color: "#efe7d3", contorno: 3, sombra: 1, margenVertical: 70, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.35 },
    audio: { voz: { altaPasada: 110, compresor: { umbralDb: -18, ratio: 3 } }, volumenMusica: 0.17, ducking: true },
    mirar: "que el posterizado no se coma los detalles chicos (manos, rostros): mirá un cuadro por clip en la hoja de contacto.",
    reserva: "no genera la trama de la madera ni las marcas de la gubia.",
  },

  "pixel-rpg": {
    id: "pixel-rpg",
    nombre: "Pixel art 16-bit",
    categoria: "Juegos",
    cuando: "Tutoriales de juego, nostalgia, una historia contada como si fuera un RPG.",
    motivo: "el paso en dos: el mundo se mueve a 12 por segundo aunque la cámara no",
    prompt:
      "Baja resolución real (bloques visibles), paleta corta y saturada, bordes duros sin antialias. La cámara se mueve fluida pero la animación va en dos. Los números y los nombres van en la misma tipografía de píxel que el resto.",
    paleta: ["#1a1c2c", "#5d275d", "#ef7d57", "#a7f070"],
    efectos: { pixelado: 6, posterizar: 12, saturacion: 1.22, contraste: 1.1, cadencia: 12, fundidoSalida: 0.3 },
    subtitulos: { fuente: MONO, tamano: 42, color: "white", contorno: 3, sombra: 0, margenVertical: 64, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.05 },
    audio: { voz: { altaPasada: 150, bajaPasada: 7000, compresor: { umbralDb: -17, ratio: 3.5 } }, volumenMusica: 0.22, ducking: true },
    mirar: "que el bloque de 6 px no vuelva ilegible el texto de la imagen: el subtítulo va aparte y con contorno.",
    reserva: "no redibuja sprites ni anima personajes: el bloque es un filtro sobre la imagen que ya tenés.",
  },

  "trama-1bit": {
    id: "trama-1bit",
    nombre: "Trama de 1 bit (fax / dither)",
    categoria: "Pantallas",
    cuando: "Ciencia ficción fría, documentos, transmisiones, algo que llegue por cable.",
    motivo: "el umbral: un solo bit de imagen y el ruido hace el resto",
    prompt:
      "Dos niveles y nada más: tinta o papel. La trama (dither) hace las medias tintas. Sin grises. Es una imagen que llegó por una línea telefónica y se imprimió tarde. Tipo monoespaciada, pequeña, con mucho aire.",
    paleta: ["#f7f7f2", "#111111", "#7a7a72", "#d8d8cf"],
    efectos: { posterizar: 2, contraste: 1.4, grano: 0.18, tinte: "neutro", fundidoEntrada: 0.25, fundidoSalida: 0.25 },
    subtitulos: { fuente: MONO, tamano: 40, color: "white", contorno: 3, sombra: 0, margenVertical: 62, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.1 },
    audio: { voz: { altaPasada: 160, bajaPasada: 6000, compresor: { umbralDb: -18, ratio: 4 } }, volumenMusica: 0.13, ducking: true },
    mirar: "que la imagen no quede ni blanca ni negra: con contraste 1.4 se rescata casi todo, pero mirá el cuadro antes de subirlo.",
    reserva: "no hace trama ordenada real (esa necesita un mapa de puntos); es un umbral con ruido.",
  },

  "keynote-oscuro": {
    id: "keynote-oscuro",
    nombre: "Keynote oscuro",
    categoria: "Pantallas",
    cuando: "Lanzamientos, presentaciones de producto, videos de una app.",
    motivo: "el número que crece: un dato solo en pantalla, sin adornos",
    prompt:
      "Fondo casi negro, un solo acento saturado, tipografía grande y limpia. Cada plano dice UNA cosa. Las transiciones son cortas y el ritmo lo pone la música. Nada de texturas sucias.",
    paleta: ["#0b0d12", "#1b2130", "#4f8cff", "#ffffff"],
    efectos: { contraste: 1.16, brillo: -0.02, saturacion: 1.1, vineta: 0.18, fundidoEntrada: 0.4, fundidoSalida: 0.6 },
    subtitulos: { fuente: SANS, tamano: 44, color: "white", contorno: 2, sombra: 1, margenVertical: 70, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.35 },
    audio: { voz: { altaPasada: 100, compresor: { umbralDb: -16, ratio: 3.5 } }, volumenMusica: 0.2, ducking: true },
    mirar: "que el fondo no quede en bloque negro puro con bandas de compresión: contraste 1.16 suele alcanzar.",
    reserva: "no compone la diapositiva ni anima las cifras: eso lo ponen la imagen y la pista.",
  },

  "hud-holograma": {
    id: "hud-holograma",
    nombre: "HUD holográfico",
    categoria: "Pantallas",
    cuando: "Ciencia ficción, diagnóstico técnico, algo que «se escanea».",
    motivo: "el barrido: la información aparece barriendo, no cortando",
    prompt:
      "Cian sobre negro, líneas finas, retículas y etiquetas que se anclan a lo que señalan. Todo parpadea apenas. Un solo acento cálido cuando algo es humano. La cámara nunca deja de acercarse.",
    paleta: ["#031017", "#00d1ff", "#7ff0ff", "#ffb800"],
    efectos: { tinte: "cianotipo", lineasCRT: 0.18, grano: 0.1, saturacion: 1.28, contraste: 1.14, fundidoEntrada: 0.3 },
    subtitulos: { fuente: MONO, tamano: 40, color: "#aef4ff", contorno: 2, sombra: 0, margenVertical: 62, alineacion: 2 },
    transicion: { nombre: "smoothleft", duracion: 0.4 },
    audio: { voz: { altaPasada: 130, bajaPasada: 7000, eco: { retardosMs: [18], mezcla: [0.12] } }, volumenMusica: 0.17, ducking: true },
    mirar: "que las líneas finas del HUD no se pierdan en proxy: verificalo en final y con la hoja de contacto.",
    reserva: "no dibuja retículas ni etiquetas ancladas: eso hay que traerlo en la imagen.",
  },

  "suizo-tipografico": {
    id: "suizo-tipografico",
    nombre: "Gráfica suiza",
    categoria: "Gráfica y tipografía",
    cuando: "Explicar una regla, un método, un sistema; piezas de diseño.",
    motivo: "la grilla que se revela: el orden aparece como una línea que barre",
    prompt:
      "Rejilla estricta, dos o tres colores planos, tipografía sin serif alineada a la izquierda. Una idea por plano, mucho aire, sin sombras ni degradados. El movimiento sólo es desplazamiento en los ejes de la grilla.",
    paleta: ["#f2f2f0", "#111111", "#e63329", "#1b1b1b"],
    efectos: { contraste: 1.1, saturacion: 1.06, fundidoEntrada: 0.2, fundidoSalida: 0.25 },
    subtitulos: { fuente: SANS, tamano: 44, color: "#111111", contorno: 3, sombra: 0, margenVertical: 66, alineacion: 2 },
    transicion: { nombre: "wipedown", duracion: 0.35 },
    audio: { voz: { altaPasada: 95, compresor: { umbralDb: -16, ratio: 3 } }, volumenMusica: 0.14, ducking: true },
    mirar: "que la tipografía no quede con halo: sin grano y sin tinte, este estilo se juzga por el borde de la letra.",
    reserva: "no maqueta la grilla: la alineación la decide la imagen.",
  },

  "anime-cel-80": {
    id: "anime-cel-80",
    nombre: "Anime cel de los 80",
    categoria: "Dibujos animados",
    cuando: "Historias de barrio, nostalgia, algo que pide noche y neón.",
    motivo: "la luz que se queda: el resplandor sobrevive al corte",
    prompt:
      "Cel pintado a mano: contornos limpios, colores planos y saturados, un fondo nocturno con neones y una luz que baña todo. La animación va en dos, la cámara es un travelling suave. Tipo de la época: sin serif, con algo de peso.",
    paleta: ["#1b1035", "#ff4f8b", "#3ad7ff", "#ffe9a8"],
    efectos: { saturacion: 1.32, contraste: 1.14, grano: 0.06, vineta: 0.12, cadencia: 12, fundidoEntrada: 0.5 },
    subtitulos: { fuente: SANS, tamano: 46, color: "#fff3c4", contorno: 3, sombra: 1, margenVertical: 68, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.45 },
    audio: { voz: { altaPasada: 110, compresor: { umbralDb: -17, ratio: 3 } }, volumenMusica: 0.24, ducking: true },
    mirar: "que la saturación no funda los neones en blanco: si pasa, bajá a 1.2.",
    reserva: "no redibuja personajes ni interpola cuadros: es el look, no la animación.",
  },

  "noticiero-1920": {
    id: "noticiero-1920",
    nombre: "Noticiero de los 20",
    categoria: "Documental",
    cuando: "Un hecho histórico, un archivo, una crónica.",
    motivo: "el rótulo que se está quieto: placa blanca con letra negra, sin animación",
    prompt:
      "Blanco y negro con grano, cadencia irregular y viñeta de lente. Los rótulos son placas de texto grandes, quietas, con marco. La voz del noticiero manda; la música sólo sostiene.",
    paleta: ["#ded3b8", "#8b7c5c", "#2a2318", "#0a0806"],
    efectos: { tinte: "sepia", grano: 0.3, contraste: 1.12, vineta: 0.32, cadencia: 18, fundidoEntrada: 0.5, fundidoSalida: 0.6 },
    subtitulos: { fuente: SERIF, tamano: 48, color: "#fbf3df", contorno: 3, sombra: 1, margenVertical: 70, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.4 },
    audio: { voz: { altaPasada: 120, bajaPasada: 5600, compresor: { umbralDb: -16, ratio: 3.5 } }, volumenMusica: 0.16, ducking: true },
    mirar: "que la voz se entienda sobre el grano: si el audio queda sucio, pasá la cadena de voz por audio_procesar y volvé a medir.",
    reserva: "no añade rayas ni empalmes: el daño de película no está en este estilo.",
  },

  "pasillo-liminal": {
    id: "pasillo-liminal",
    nombre: "Videocasete encontrado",
    categoria: "Cine y cinta",
    cuando: "Terror suave, tutorial inquietante, algo que parece grabado sin querer.",
    motivo: "la cinta que no se estabiliza: la imagen tiembla cuando debería estar quieta",
    prompt:
      "Cinta gastada: color lavado, negros levantados, grano y una línea de barrido. La cámara está mal puesta y no corrige. Los textos son de la cinta: fecha, hora, un mensaje del sistema. Casi nada de música; el aire de la sala sí.",
    paleta: ["#c9c2ae", "#7f7a6b", "#3a3a34", "#14140f"],
    efectos: { grano: 0.26, saturacion: 0.72, contraste: 0.95, brillo: 0.02, vineta: 0.3, lineasCRT: 0.12, fundidoEntrada: 0.2 },
    subtitulos: { fuente: MONO, tamano: 40, color: "#e6e1d0", contorno: 2, sombra: 0, margenVertical: 60, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.1 },
    audio: { voz: { altaPasada: 90, bajaPasada: 5000, compresor: { umbralDb: -20, ratio: 2.5 } }, volumenMusica: 0.1, ducking: true },
    mirar: "que el contraste bajo no apague todo: mirá la onda y el cuadro; si la imagen es ilegible, subí contraste a 1.05.",
    reserva: "no simula el arrastre vertical de la cinta ni el tracking: sólo grano, barrido y color lavado.",
  },

  vitral: {
    id: "vitral",
    nombre: "Vitral",
    categoria: "Oficios tradicionales",
    cuando: "Mitos, epopeyas, cualquier cosa que pida luz atravesando algo.",
    motivo: "la luz que entra: el color se enciende desde el centro hacia afuera",
    prompt:
      "Color saturado por áreas, con bordes oscuros que separan como el plomo del vitral. La luz viene de atrás. Fondos simples, figuras legibles a contraluz. Tipo serif con peso, con letra clara sobre el plomo.",
    paleta: ["#0b1230", "#1f4fbf", "#d93a2b", "#f5c542"],
    efectos: { saturacion: 1.38, contraste: 1.2, posterizar: 8, vineta: 0.2, grano: 0.05, fundidoEntrada: 0.6 },
    subtitulos: { fuente: SERIF, tamano: 46, color: "#fff6dd", contorno: 3, sombra: 1, margenVertical: 70, alineacion: 2 },
    transicion: { nombre: "fade", duracion: 0.7 },
    audio: { voz: { altaPasada: 100, reverberacion: 0.2, compresor: { umbralDb: -18, ratio: 3 } }, volumenMusica: 0.2, ducking: true },
    mirar: "que el posterizado de 8 niveles deje las caras legibles; si no, bajá a 6 o subí contraste.",
    reserva: "no dibuja el plomo ni las uniones entre vidrios.",
  },
};

/** Orden estable por categoría y luego por nombre: el catálogo no baila entre llamadas. */
export function listarEstilos(categoria?: string): Array<{
  id: string;
  nombre: string;
  categoria: string;
  cuando: string;
  paleta: string[];
  motivo: string;
}> {
  const filtro = categoria
    ? categoria.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    : "";
  return Object.values(ESTILOS)
    .filter((e) => {
      if (!filtro) return true;
      const cat = e.categoria.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return cat.includes(filtro) || e.id.includes(filtro);
    })
    .sort((a, b) => a.categoria.localeCompare(b.categoria, "es") || a.id.localeCompare(b.id))
    .map((e) => ({ id: e.id, nombre: e.nombre, categoria: e.categoria, cuando: e.cuando, paleta: e.paleta, motivo: e.motivo }));
}

export function categoriasDeEstilos(): string[] {
  return [...new Set(Object.values(ESTILOS).map((e) => e.categoria))].sort((a, b) => a.localeCompare(b, "es"));
}

/**
 * Busca un estilo como lo escribe una persona: con acentos, mayúsculas,
 * espacios o guiones distintos. `Tinta China`, `tinta_china` y `tinta-china`
 * son el mismo. Si no está, devuelve undefined (no adivina «parecido»).
 */
export function buscarEstilo(nombre: string): EstiloVideo | undefined {
  const norm = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\s_]+/g, "-");
  const buscado = norm(nombre);
  if (!buscado) return undefined;
  if (ESTILOS[buscado]) return ESTILOS[buscado];
  return Object.values(ESTILOS).find((e) => norm(e.id) === buscado || norm(e.nombre) === buscado);
}

export interface PlanEstilo {
  ok: boolean;
  estilo: { id: string; nombre: string; categoria: string };
  /** Listos para pasar a `video_render`. */
  efectos: EfectosVideo;
  subtitulos: { modo: "quemar"; estilo: EstiloAss };
  transicion: TransicionEstilo;
  musica: { volumen: number; ducking: boolean };
  audioFxVoz?: OpcionesAudioFx;
  paleta: string[];
  prompt: string;
  mirar: string;
  avisos: string[];
  errores: string[];
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * Convierte un estilo en el PLAN de render, sin tocar la pista.
 * `intensidad` (0..1) atenúa lo graduable (grano, viñeta, scanlines, contraste,
 * saturación, brillo) para que el estilo se pueda dosificar; lo ESTRUCTURAL
 * (tinte, posterizado, pixelado, cadencia) no se atenúa a medias: o está o no
 * está, y se avisa cuando la intensidad baja lo deja a la vista.
 */
export function planDeEstilo(
  estilo: EstiloVideo,
  opciones: { intensidad?: number; cuadro?: { ancho: number; alto: number } } = {},
): PlanEstilo {
  const errores: string[] = [];
  const avisos: string[] = [];
  const k = opciones.intensidad === undefined ? 1 : clamp(Number(opciones.intensidad), 0, 1);
  if (!Number.isFinite(k)) errores.push(`intensidad inválida: ${opciones.intensidad}. Usá 0..1.`);

  const base = estilo.efectos;
  const efectos: EfectosVideo = {};
  const escala = (v: number | undefined) => (v === undefined ? undefined : Number((v * k).toFixed(4)));

  if (base.fundidoEntrada !== undefined) efectos.fundidoEntrada = Number((base.fundidoEntrada * k).toFixed(3));
  if (base.fundidoSalida !== undefined) efectos.fundidoSalida = Number((base.fundidoSalida * k).toFixed(3));
  if (base.brillo !== undefined) efectos.brillo = Number((base.brillo * k).toFixed(4));
  if (base.contraste !== undefined) efectos.contraste = Number((1 + (base.contraste - 1) * k).toFixed(4));
  if (base.saturacion !== undefined) efectos.saturacion = Number((1 + (base.saturacion - 1) * k).toFixed(4));
  if (base.gamma !== undefined) efectos.gamma = base.gamma;
  if (base.grano !== undefined) efectos.grano = escala(base.grano);
  if (base.vineta !== undefined) efectos.vineta = escala(base.vineta);
  if (base.lineasCRT !== undefined) efectos.lineasCRT = escala(base.lineasCRT);
  if (base.recuadro !== undefined) efectos.recuadro = base.recuadro;
  if (base.marcaDeAgua !== undefined) efectos.marcaDeAgua = base.marcaDeAgua;
  // Estructurales: no se dosifican.
  if (base.tinte !== undefined) efectos.tinte = base.tinte;
  if (base.posterizar !== undefined) efectos.posterizar = base.posterizar;
  if (base.pixelado !== undefined) efectos.pixelado = base.pixelado;
  if (base.cadencia !== undefined) efectos.cadencia = base.cadencia;

  if (k < 0.6) {
    const estructurales = [
      base.tinte ? `tinte ${base.tinte}` : null,
      base.posterizar ? `posterizado ${base.posterizar}` : null,
      base.pixelado ? `pixelado ${base.pixelado}px` : null,
      base.cadencia ? `cadencia ${base.cadencia} fps` : null,
    ].filter(Boolean);
    if (estructurales.length) {
      avisos.push(`intensidad ${k}: ${estructurales.join(", ")} NO se atenúa (es lo que define el estilo); lo demás se redujo.`);
    }
  }

  // El subtítulo se encoge un poco en vertical para no quedar debajo de la UI.
  const estiloAss: EstiloAss = { ...estilo.subtitulos };
  if (opciones.cuadro && opciones.cuadro.alto > opciones.cuadro.ancho && !estilo.subtitulos.margenVertical) {
    estiloAss.margenVertical = Math.round(opciones.cuadro.alto * 0.18);
  }

  return {
    ok: errores.length === 0,
    estilo: { id: estilo.id, nombre: estilo.nombre, categoria: estilo.categoria },
    efectos,
    subtitulos: { modo: "quemar", estilo: estiloAss },
    transicion: { ...estilo.transicion },
    musica: { volumen: estilo.audio.volumenMusica, ducking: estilo.audio.ducking },
    ...(estilo.audio.voz ? { audioFxVoz: estilo.audio.voz } : {}),
    paleta: [...estilo.paleta],
    prompt: estilo.prompt,
    mirar: estilo.mirar,
    avisos,
    errores,
  };
}

/**
 * Arma el prompts de imagen de una escena CON el estilo: el sufijo de estilo es
 * lo que hace que dos escenas del mismo video se parezcan entre sí.
 */
export function promptDeImagen(estilo: EstiloVideo, sujeto: string): string {
  const paleta = estilo.paleta.join(", ");
  return `${sujeto}. Estilo: ${estilo.nombre}. ${estilo.prompt} Paleta: ${paleta}. Sin texto ni marcas de agua en la imagen.`;
}

/** Censo para la suite: id, categoría y qué campos de efecto usa. */
export function censoDeEstilos(): { total: number; categorias: string[]; camposDeEfecto: string[] } {
  const campos = new Set<string>();
  for (const e of Object.values(ESTILOS)) for (const k of Object.keys(e.efectos)) campos.add(k);
  return { total: Object.keys(ESTILOS).length, categorias: categoriasDeEstilos(), camposDeEfecto: [...campos].sort() };
}

/** Los tintes que la biblioteca usa, para que la suite compruebe que existen en efectos.ts. */
export function tintesUsados(): TinteVideo[] {
  const t = new Set<TinteVideo>();
  for (const e of Object.values(ESTILOS)) if (e.efectos.tinte) t.add(e.efectos.tinte);
  return [...t];
}
