/**
 * lectura.ts — ¿EL SUBTÍTULO SE ALCANZA A LEER? (R22.1)
 * =====================================================
 *
 * Idea portada de `lemo-opuscar` (`core/render/readcheck.mjs`): la pantalla no
 * se juzga por bonita sino por LEGIBLE. Un subtítulo de 63 caracteres que dura
 * 1,1 s no está «un poco rápido»: no se lee, y el video entero se hunde aunque
 * la imagen sea perfecta.
 *
 * Lo que se mide, con la cuenta a la vista:
 *   · CPS (caracteres por segundo) = caracteres / duración del cue.
 *     Desde 17 cps se lee incómodo; desde 20 cps, no se lee.
 *   · Duración mínima del cue (1,0 s; por debajo, parpadea).
 *   · Ancho de línea (42 caracteres es el techo habitual en pantalla grande) y
 *     número de líneas (2).
 *   · Cuánto le FALTA al cue para entrar en el ritmo pedido (`faltaSegundos`):
 *     es el número que el agente necesita para alargar el tramo en la pista.
 *
 * Lo que NO hace: no mueve tiempos (los tiempos son de la pista) y no reescribe
 * texto. Diagnostica y, si se lo piden, dice cuánto habría que alargar.
 *
 * PURIDAD: cues en un arreglo, números afuera. Sin fs, sin ffmpeg.
 */

export interface CueLectura {
  n: number;
  desde: number;
  hasta: number;
  texto: string;
}

export interface OpcionesLectura {
  /** CPS a partir del cual se avisa (blando). Por defecto 17. */
  maxCps?: number;
  /** CPS a partir del cual es ilegible (duro). Por defecto 20. */
  cpsDuro?: number;
  /** Duración mínima de un cue en segundos. Por defecto 1,0. */
  minSegundos?: number;
  /** Caracteres máximos por línea. Por defecto 42. */
  maxCaracteresLinea?: number;
  /** Líneas máximas por cue. Por defecto 2. */
  maxLineas?: number;
}

export type Gravedad = "duro" | "blando";

export interface ProblemaLectura {
  tipo: "rapido" | "corto" | "linea-larga" | "demasiadas-lineas" | "tiempo-invalido" | "vacio";
  gravedad: Gravedad;
  detalle: string;
}

export interface DiagnosticoCue {
  n: number;
  desde: number;
  hasta: number;
  duracion: number;
  caracteres: number;
  palabras: number;
  cps: number;
  lineas: number;
  lineaMasLarga: number;
  problemas: ProblemaLectura[];
  /** Segundos que le faltan para entrar en `maxCps` (0 si ya entra). */
  faltaSegundos: number;
  veredicto: "ok" | "con-avisos" | "con-fallas";
}

export interface ResultadoLectura {
  ok: boolean;
  cues: DiagnosticoCue[];
  resumen: {
    cues: number;
    ok: number;
    conAvisos: number;
    conFallas: number;
    cpsMedio: number;
    cpsMaximo: number;
    duracionTotal: number;
    caracteresTotales: number;
    /** Lo que hay que alargar en total para que todo entre en `maxCps`. */
    faltaSegundosTotal: number;
  };
  /** Una línea por cue problemático, con su número: es lo que va al informe. */
  faltas: string[];
  avisos: string[];
  opciones: Required<OpcionesLectura>;
}

const DEFAULTS: Required<OpcionesLectura> = {
  maxCps: 17,
  cpsDuro: 20,
  minSegundos: 1.0,
  maxCaracteresLinea: 42,
  maxLineas: 2,
};

/** Caracteres que se LEEN: sin contar espacios repetidos ni marcas de formato ASS. */
export function caracteresLegibles(texto: string): number {
  const limpio = texto
    .replace(/\{[^}]*\}/g, "")      // etiquetas ASS: {\an8}…
    .replace(/<[^>]+>/g, "")          // <i>…</i>
    .replace(/\s+/g, " ")
    .trim();
  return limpio.length;
}

export function medirLectura(cues: CueLectura[], opciones: OpcionesLectura = {}): ResultadoLectura {
  const op: Required<OpcionesLectura> = {
    maxCps: numeroPositivo(opciones.maxCps, DEFAULTS.maxCps),
    cpsDuro: numeroPositivo(opciones.cpsDuro, DEFAULTS.cpsDuro),
    minSegundos: numeroPositivo(opciones.minSegundos, DEFAULTS.minSegundos),
    maxCaracteresLinea: numeroPositivo(opciones.maxCaracteresLinea, DEFAULTS.maxCaracteresLinea),
    maxLineas: numeroPositivo(opciones.maxLineas, DEFAULTS.maxLineas),
  };
  const avisos: string[] = [];
  if (op.cpsDuro <= op.maxCps) avisos.push(`cpsDuro (${op.cpsDuro}) no es mayor que maxCps (${op.maxCps}): el aviso blando nunca se va a ver.`);

  const salida: DiagnosticoCue[] = [];
  const faltas: string[] = [];
  let duracionTotal = 0;
  let caracteresTotales = 0;
  let cpsSuma = 0;
  let cpsMaximo = 0;

  for (const c of cues) {
    const duracion = Number((c.hasta - c.desde).toFixed(3));
    const caracteres = caracteresLegibles(c.texto);
    const palabras = c.texto.trim() ? c.texto.trim().split(/\s+/).length : 0;
    const lineasTexto = c.texto.split(/\r?\n/).map((l) => l.replace(/\{[^}]*\}/g, "").trim()).filter(Boolean);
    const lineas = Math.max(1, lineasTexto.length);
    const lineaMasLarga = Math.max(0, ...lineasTexto.map((l) => l.length));
    const problemas: ProblemaLectura[] = [];

    if (caracteres === 0) {
      problemas.push({ tipo: "vacio", gravedad: "duro", detalle: "el cue no tiene texto legible." });
    }
    if (!(duracion > 0)) {
      problemas.push({ tipo: "tiempo-invalido", gravedad: "duro", detalle: `duración ${duracion} s: el cue no dura nada.` });
    }

    const cps = duracion > 0 ? Number((caracteres / duracion).toFixed(2)) : 0;
    if (duracion > 0 && caracteres > 0) {
      if (cps > op.cpsDuro) {
        problemas.push({ tipo: "rapido", gravedad: "duro", detalle: `${cps} cps sobre ${caracteres} caracteres en ${duracion} s: por encima de ${op.cpsDuro} cps no se lee.` });
      } else if (cps > op.maxCps) {
        problemas.push({ tipo: "rapido", gravedad: "blando", detalle: `${cps} cps: por encima de ${op.maxCps} cps se lee incómodo.` });
      }
    }
    if (duracion > 0 && duracion < op.minSegundos) {
      problemas.push({
        tipo: "corto",
        gravedad: duracion < op.minSegundos / 2 ? "duro" : "blando",
        detalle: `${duracion} s de pantalla: menos de ${op.minSegundos} s no se alcanza a leer.`,
      });
    }
    if (lineaMasLarga > op.maxCaracteresLinea) {
      problemas.push({ tipo: "linea-larga", gravedad: "blando", detalle: `una línea de ${lineaMasLarga} caracteres (techo ${op.maxCaracteresLinea}): reenvolvé con subtitulos_transformar.` });
    }
    if (lineas > op.maxLineas) {
      problemas.push({ tipo: "demasiadas-lineas", gravedad: "blando", detalle: `${lineas} líneas (techo ${op.maxLineas}).` });
    }

    const faltaSegundos = cps > op.maxCps ? Number(Math.max(0, caracteres / op.maxCps - duracion).toFixed(3)) : 0;
    const hayDuro = problemas.some((p) => p.gravedad === "duro");
    const hayBlando = problemas.some((p) => p.gravedad === "blando");

    salida.push({
      n: c.n,
      desde: c.desde,
      hasta: c.hasta,
      duracion,
      caracteres,
      palabras,
      cps,
      lineas,
      lineaMasLarga,
      problemas,
      faltaSegundos,
      veredicto: hayDuro ? "con-fallas" : hayBlando ? "con-avisos" : "ok",
    });

    duracionTotal += duracion > 0 ? duracion : 0;
    caracteresTotales += caracteres;
    cpsSuma += cps;
    if (cps > cpsMaximo) cpsMaximo = cps;

    if (problemas.length) {
      const peor = hayDuro ? "FALLA" : "aviso";
      faltas.push(`cue ${c.n} (${peor}): ${problemas.map((p) => p.detalle).join(" ")}${faltaSegundos > 0 ? ` Faltan ${faltaSegundos} s.` : ""}`);
    }
  }

  const conFallas = salida.filter((c) => c.veredicto === "con-fallas").length;
  const conAvisos = salida.filter((c) => c.veredicto === "con-avisos").length;

  return {
    ok: conFallas === 0,
    cues: salida,
    resumen: {
      cues: salida.length,
      ok: salida.length - conFallas - conAvisos,
      conAvisos,
      conFallas,
      cpsMedio: salida.length ? Number((cpsSuma / salida.length).toFixed(2)) : 0,
      cpsMaximo,
      duracionTotal: Number(duracionTotal.toFixed(3)),
      caracteresTotales,
      faltaSegundosTotal: Number(salida.reduce((s, c) => s + c.faltaSegundos, 0).toFixed(3)),
    },
    faltas,
    avisos,
    opciones: op,
  };
}

function numeroPositivo(v: unknown, porDefecto: number): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : porDefecto;
}

/** Texto corto para el informe: la línea de veredicto con los tres números. */
export function lineaDeLectura(r: ResultadoLectura): string {
  const s = r.resumen;
  return `${r.ok ? "LEGIBLE" : "HAY FALLAS DE LECTURA"} · ${s.cues} cue(s) · ${s.ok} ok, ${s.conAvisos} con aviso(s), ${s.conFallas} con falla(s) · cps medio ${s.cpsMedio}, máximo ${s.cpsMaximo}`;
}
