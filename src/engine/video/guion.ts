/**
 * guion.ts — EL GUION QUE ESCRIBE EL MODELO (R21)
 * ==============================================
 *
 * El modelo no escribe argumentos de ffmpeg ni segundos sueltos: escribe texto.
 * Un guion es una lista de escenas; cada escena es UNA imagen (subida o pedida a
 * demanda) con una o más líneas de narración o diálogo, cada línea con su
 * personaje. De ahí sale todo lo demás por cálculo.
 *
 * Formato de texto (lo que el modelo puede escribir sin equivocarse):
 *
 *   # TITULO: Cómo se hace un pan
 *   # PERSONAJE: nico | Nico | sapi:Microsoft Sabina Desktop|vel 0|tono 10
 *   # PERSONAJE: narrador | Narrador | sapi:Microsoft Helena Desktop
 *   # ESCENA: mesa de madera con harina, luz de tarde | movimiento
 *   narrador: Todo empieza con harina y agua.
 *   nico: ¿Y la sal?
 *   # ESCENA: primer plano de manos amasando | mudo 2.5
 *   # ESCENA: horno abierto con el pan | subida C:\\fotos\\pan.jpg
 *
 * PURIDAD: criterio puro. No lee archivos ni sintetiza: estima, valida y ordena.
 * La duración real de cada línea la mide después el orquestador (`video-agente.ts`)
 * y entra acá como número; nunca se inventa al renderizar.
 */

import type { EscenaResuelta, FuenteMedio, TramoAudio } from "./pista";

export type MotorVoz = "sapi" | "gemini" | "archivo" | "nada";

export interface VozAsignada {
  motor: MotorVoz;
  /** Nombre exacto de la voz del SO (SAPI) o id de voz del servicio. */
  nombre?: string;
  /** -10 a 10, como el panel de SAPI. */
  velocidad?: number;
  /** -50 a 50 por ciento de tono (SSML). */
  tono?: number;
  /** Para `motor: "archivo"`: ruta del wav ya grabado, por línea. */
  clave?: string;
}

export interface Personaje {
  id: string;
  nombre: string;
  voz?: VozAsignada;
}

export interface LineaGuion {
  id: string;
  personaje: string;
  texto: string;
  pausaDespues?: number;
}

export interface EscenaGuion {
  id: string;
  fuente: FuenteMedio;
  lineas: LineaGuion[];
  segundosMudos?: number;
  movimiento?: boolean;
}

export interface Guion {
  titulo: string;
  fps: number;
  ancho: number;
  alto: number;
  personajes: Personaje[];
  escenas: EscenaGuion[];
  musica?: string;
}

export interface ResultadoGuion {
  ok: boolean;
  guion?: Guion;
  errores: string[];
  avisos: string[];
}

export const PPM_POR_DEFECTO = 150;

/** Estimación honesta: sirve para planificar, NUNCA para renderizar. */
export function estimarSegundos(texto: string, ppm: number = PPM_POR_DEFECTO): number {
  const limpio = texto.replace(/\s+/g, " ").trim();
  if (!limpio) return 0;
  const palabras = limpio.split(" ").filter(Boolean).length;
  const frases = (limpio.match(/[.!?…]+/g) ?? []).length;
  const pausas = frases * 0.18;
  const base = (palabras / Math.max(60, ppm)) * 60;
  return Number((base + pausas).toFixed(3));
}

/** Id estable y legible: si cambia el id, cambia el nombre del wav y se rehace. */
function idLinea(escena: number, linea: number): string {
  return `e${String(escena + 1).padStart(2, "0")}-l${String(linea + 1).padStart(2, "0")}`;
}

function normalizarPersonaje(bruto: string): string {
  return bruto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Lee el formato de texto de arriba. Tolera acentos, mayúsculas y espacios, pero
 * NO adivina: una línea con dos puntos que no es un personaje declarado se toma
 * como texto del narrador y se avisa, en vez de perderse en silencio.
 */
export function parsearGuion(texto: string): ResultadoGuion {
  const errores: string[] = [];
  const avisos: string[] = [];
  const lineas = texto.split(/\r?\n/);

  const personajes: Personaje[] = [];
  const escenas: EscenaGuion[] = [];
  let titulo = "Sin título";
  let actual: EscenaGuion | null = null;
  let escenaN = 0;

  const agregarPersonaje = (id: string, nombre: string, voz?: VozAsignada) => {
    const limpio = normalizarPersonaje(id);
    if (!limpio) return;
    if (personajes.some((p) => p.id === limpio)) return;
    personajes.push({ id: limpio, nombre: nombre.trim() || limpio, voz });
  };

  for (const cruda of lineas) {
    const linea = cruda.trim();
    if (!linea) continue;

    if (linea.startsWith("#")) {
      const meta = linea.replace(/^#+\s*/, "");
      const corte = meta.indexOf(":");
      if (corte < 0) continue;
      const clave = meta.slice(0, corte).trim().toUpperCase();
      const valor = meta.slice(corte + 1).trim();

      if (clave === "TITULO" || clave === "TÍTULO") { titulo = valor || titulo; continue; }

      if (clave === "PERSONAJE") {
        const partes = valor.split("|").map((p) => p.trim());
        const id = partes[0] ?? "";
        const nombre = partes[1] ?? id;
        const vozTexto = (partes[2] ?? "").trim();
        let voz: VozAsignada | undefined;
        if (vozTexto) {
          const [motorBruto, nombreVoz] = vozTexto.split(":");
          const motor = (motorBruto ?? "").trim().toLowerCase() as MotorVoz;
          if (!["sapi", "gemini", "archivo", "nada"].includes(motor)) {
            errores.push(`Personaje «${id}»: motor de voz desconocido «${motorBruto}». Usá sapi, gemini, archivo o nada.`);
          } else {
            voz = { motor, nombre: (nombreVoz ?? "").trim() || undefined };
            for (const ajuste of partes.slice(3)) {
              const m = ajuste.match(/^(vel|tono)\s*(-?\d+)$/i);
              if (!m) continue;
              const n = Number(m[2]);
              if (m[1].toLowerCase() === "vel") voz.velocidad = Math.max(-10, Math.min(10, n));
              else voz.tono = Math.max(-50, Math.min(50, n));
            }
          }
        }
        agregarPersonaje(id, nombre, voz);
        continue;
      }

      if (clave === "ESCENA") {
        escenaN += 1;
        const partes = valor.split("|").map((p) => p.trim());
        const descripcion = partes[0] ?? "";
        const fuente: FuenteMedio = descripcion.toLowerCase().startsWith("subida ")
          ? { modo: "subida", ruta: descripcion.slice(7).trim(), tipo: /\\.(mp4|mov|webm|mkv|avi)$/i.test(descripcion) ? "video" : "imagen" }
          : { modo: "generada", prompt: descripcion, tipo: "imagen" };
        const escena: EscenaGuion = { id: `escena-${escenaN}`, fuente, lineas: [] };
        for (const ajuste of partes.slice(1)) {
          const a = ajuste.toLowerCase();
          if (a === "movimiento") escena.movimiento = true;
          const mudo = a.match(/^mudo\s*([\d.,]+)$/);
          if (mudo) escena.segundosMudos = Number(mudo[1].replace(",", "."));
          if (a.startsWith("seed ")) escena.fuente.seed = Number(a.slice(5)) || undefined;
        }
        if (!descripcion) errores.push(`La escena ${escenaN} no dice qué imagen usar.`);
        escenas.push(escena);
        actual = escena;
        continue;
      }
      continue;
    }

    const dosPuntos = linea.indexOf(":");
    const posible = dosPuntos > 0 ? normalizarPersonaje(linea.slice(0, dosPuntos)) : "";
    const conocido = personajes.find((p) => p.id === posible);

    if (!actual) {
      // Texto antes de la primera escena: se crea una escena con imagen genérica.
      escenaN += 1;
      actual = { id: `escena-${escenaN}`, fuente: { modo: "generada", prompt: "fondo neutro, luz suave", tipo: "imagen" }, lineas: [] };
      escenas.push(actual);
      avisos.push("Había texto antes de la primera escena: se creó una escena de fondo neutro.");
    }

    if (dosPuntos > 0 && conocido) {
      const textoLinea = linea.slice(dosPuntos + 1).trim();
      if (!textoLinea) { errores.push(`Línea de «${conocido.nombre}» sin texto.`); continue; }
      actual.lineas.push({ id: idLinea(escenas.length - 1, actual.lineas.length), personaje: conocido.id, texto: textoLinea });
    } else {
      if (dosPuntos > 0 && posible && !conocido) {
        avisos.push(`«${linea.slice(0, dosPuntos)}» no es un personaje declarado: la línea va al narrador.`);
        const narrador = personajes.find((p) => p.id === "narrador");
        if (!narrador) agregarPersonaje("narrador", "Narrador");
        actual.lineas.push({ id: idLinea(escenas.length - 1, actual.lineas.length), personaje: "narrador", texto: linea.slice(dosPuntos + 1).trim() });
      } else {
        const narrador = personajes.find((p) => p.id === "narrador");
        if (!narrador) agregarPersonaje("narrador", "Narrador");
        actual.lineas.push({ id: idLinea(escenas.length - 1, actual.lineas.length), personaje: "narrador", texto: linea });
      }
    }
  }

  if (!personajes.length) agregarPersonaje("narrador", "Narrador");
  if (!escenas.length) errores.push("El guion no tiene ninguna escena (# ESCENA: …).");

  const guion: Guion = { titulo, fps: 30, ancho: 1920, alto: 1080, personajes, escenas };
  const problemas = validarGuion(guion);
  if (problemas.length) return { ok: false, errores: [...errores, ...problemas], avisos };
  if (errores.length) return { ok: false, errores, avisos };
  return { ok: true, guion, errores: [], avisos };
}

export function validarGuion(guion: Guion): string[] {
  const errores: string[] = [];
  if (!guion.escenas.length) errores.push("El guion no tiene escenas.");
  if (guion.fps <= 0) errores.push(`fps inválido: ${guion.fps}.`);

  let conAudio = 0;
  for (const e of guion.escenas) {
    if (!e.lineas.length && !(e.segundosMudos && e.segundosMudos > 0)) {
      errores.push(`La escena «${e.id}» no tiene líneas ni segundos mudos: no se sabe cuánto dura.`);
    }
    if (e.lineas.length && e.segundosMudos) {
      errores.push(`La escena «${e.id}» tiene líneas y además segundos mudos: elegí uno.`);
    }
    for (const l of e.lineas) {
      conAudio += 1;
      if (!l.texto.trim()) errores.push(`La línea «${l.id}» está vacía.`);
      if (!guion.personajes.some((p) => p.id === l.personaje)) {
        errores.push(`La línea «${l.id}» habla «${l.personaje}», que no está declarado con # PERSONAJE.`);
      }
    }
  }
  if (!conAudio) errores.push("El guion no tiene ninguna línea de voz: sería un video mudo (usá `# ESCENA: … | mudo 3` si eso es lo que querés).");

  for (const p of guion.personajes) {
    if (p.voz && p.voz.motor === "sapi" && !(p.voz.nombre ?? "").trim()) {
      errores.push(`El personaje «${p.id}» usa voz de SAPI pero no dice qué voz (sapi:Microsoft Sabina Desktop).`);
    }
    if (p.voz && p.voz.motor === "gemini" && !(p.voz.nombre ?? "").trim()) {
      errores.push(`El personaje «${p.id}» usa voz de Gemini pero no dice qué voz (gemini:Kore).`);
    }
  }
  return errores;
}

/**
 * Convierte el guion en escenas con duraciones MEDIDAS. Si falta la duración de
 * una línea, se devuelve el error con su id: el motor no estima para renderizar,
 * porque un 20% de error por línea se convierte en medio minuto de desfase.
 */
export function escenasResueltas(
  guion: Guion,
  duraciones: Record<string, number>,
  opciones: { permitirEstimacion?: boolean } = {},
): { escenas: EscenaResuelta[]; errores: string[]; avisos: string[] } {
  const errores: string[] = [];
  const avisos: string[] = [];
  const escenas: EscenaResuelta[] = [];

  for (const e of guion.escenas) {
    const tramos: TramoAudio[] = [];
    for (const l of e.lineas) {
      const medida = duraciones[l.id];
      if (!(medida > 0)) {
        if (!opciones.permitirEstimacion) {
          errores.push(`La línea «${l.id}» («${l.texto.slice(0, 40)}…») no tiene audio sintetizado ni duración medida.`);
          continue;
        }
        const est = estimarSegundos(l.texto);
        avisos.push(`La línea «${l.id}» se estimó en ${est.toFixed(2)} s (estimación, no medición).`);
        tramos.push({ id: l.id, segundos: est, texto: l.texto, personaje: l.personaje, pausaDespues: l.pausaDespues });
        continue;
      }
      tramos.push({ id: l.id, segundos: medida, texto: l.texto, personaje: l.personaje, pausaDespues: l.pausaDespues });
    }
    escenas.push({
      id: e.id,
      fuente: e.fuente,
      tramos,
      segundosMudos: e.segundosMudos,
      movimiento: e.movimiento,
    });
  }
  return { escenas, errores, avisos };
}

/** Duración estimada del guion completo: para saber si entra en 60 s antes de gastar CPU. */
export function duracionEstimada(guion: Guion): number {
  let total = 0;
  for (const e of guion.escenas) {
    if (!e.lineas.length) { total += e.segundosMudos ?? 3; continue; }
    for (const l of e.lineas) total += estimarSegundos(l.texto) + (l.pausaDespues ?? 0);
  }
  return Number(total.toFixed(2));
}
