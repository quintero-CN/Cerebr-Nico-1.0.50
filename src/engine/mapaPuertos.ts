/**
 * mapaPuertos.ts — QUÉ ES CADA PUERTO, ATADO AL NÚMERO Y NO A LA POSICIÓN (v1.0.50)
 * ==============================================================================
 * EL DEFECTO QUE ESTE MÓDULO CIERRA. La Hoja de ruta pintaba su bloque de
 * reconexión desde una lista escrita a mano en `PlanificationPanel.tsx` donde
 * `:5100` decía «sandbox» y `:5102` decía «sandbox (respaldo)». Los dos datos
 * eran falsos: `:5100` es la MEMORIA híbrida (Hindsight) y `:5102` el CREADOR de
 * sitios; el sandbox es `:3500`. El daño no es cosmético: cuando `:5100` se caía,
 * la hoja anunciaba «se pierde: el agente no puede ejecutar lo que escribe» —una
 * consecuencia del sandbox— y el usuario salía a arreglar el puerto equivocado.
 *
 * LA CAUSA. Los nombres vivían en una lista paralela al inventario real
 * (`PORTS` en `src/constants.ts`). Dos listas del mismo sistema siempre divergen.
 * Y peor: la asociación se hacía por POSICIÓN —`PUERTOS[i]` contra la i-ésima
 * señal— de modo que bastaba que una entrada se filtrara (un puerto apagado, una
 * sonda sin respuesta) para que los nombres se corrieran un lugar y cada fila
 * hablara de otro servicio. Ese es el desplazamiento de índices que hay que
 * hacer imposible, no documentar.
 *
 * LA REGLA. Acá no hay listas paralelas ni índices: hay UNA tabla, ordenada por
 * número de puerto, y cada nombre y cada consecuencia se leen SIEMPRE por su
 * puerto (`fichaDePuerto(5100)`), o por la clave estable de telemetría
 * (`claveDePuerto(5100) === "port5100"`). `PORTS` es la única semilla de los
 * números: acá no se escribe un literal de puerto.
 *
 * QUÉ NO HACE. No sondea, no lee disco, no decide si un puerto está sano: eso lo
 * mide la telemetría del servidor. Este módulo sólo sabe QUÉ ES cada puerto y
 * QUÉ SE PIERDE si está abajo. El color lo pone la medición, nunca esta tabla:
 * corregir una etiqueta no puede pintar de verde un servicio caído.
 */
import { PORTS } from "../constants";
import type { LineaDePuerto } from "./hojaDeRuta";

/** Una ficha del inventario: el puerto es la identidad, el resto es su cara. */
export interface FichaDePuerto {
  /** El número. Sale de `PORTS`: nunca se escribe el literal acá. */
  puerto: number;
  /** Clave estable de telemetría y de la tabla de interruptores: `port3000`. */
  clave: string;
  /** Nombre corto del servicio, el que se lee en la fila de la hoja. */
  servicio: string;
  /** Para qué sirve, en dos o tres palabras («memoria de largo plazo»). */
  para: string;
  /** Palabra corta del tipo (lo que antes decía «sandbox» mal puesto). */
  tipo: string;
  /** Qué se pierde de verdad si el puerto está abajo. */
  sePierde: string;
  /**
   * El servicio que levanta ese puerto. Es un dato del inventario, no del
   * sondeo: si cambia, se agrega la etiqueta correspondiente y la prueba lo lee.
   */
  etiqueta: "memoria" | "creador" | "motor" | "sandbox" | "puente" | "ide" | "inferencia";
}

/**
 * EL INVENTARIO. Orden ascendente por número de puerto, como el arranque y el
 * system prompt. Cada fila se busca por `puerto`; nadie consume este arreglo por
 * índice, y la prueba impide que alguien vuelva a hacerlo.
 */
export const FICHAS_DE_PUERTO: ReadonlyArray<FichaDePuerto> = [
  {
    puerto: PORTS.IDE,
    clave: "port3000",
    servicio: "IDE",
    para: "el servidor de la app",
    tipo: "interfaz",
    sePierde: "el chat no puede hablar con el motor",
    etiqueta: "ide",
  },
  {
    puerto: PORTS.SANDBOX,
    clave: "port3500",
    servicio: "Sandbox",
    para: "preview",
    tipo: "entorno de prueba",
    sePierde: "no hay vista previa del proyecto",
    etiqueta: "sandbox",
  },
  {
    puerto: PORTS.BRIDGE,
    clave: "port5000",
    servicio: "Puente PC",
    para: "herramientas de PC",
    tipo: "puente",
    sePierde: "no se puede leer ni escribir en la carpeta vinculada",
    etiqueta: "puente",
  },
  {
    puerto: PORTS.MEMORY,
    clave: "port5100",
    servicio: "Memoria híbrida (Hindsight)",
    para: "memoria de largo plazo",
    tipo: "memoria",
    sePierde: "el agente pierde las herramientas de memoria (memory_*): no recuerda hechos ni páginas entre turnos",
    etiqueta: "memoria",
  },
  {
    puerto: PORTS.CREATOR,
    clave: "port5102",
    servicio: "Creador de sitios",
    para: "crear sitios web",
    tipo: "creador",
    sePierde: "no se pueden crear ni regenerar sitios del creador",
    etiqueta: "creador",
  },
  {
    puerto: PORTS.CEREBRO,
    clave: "port5103",
    servicio: "Motor del cerebro",
    para: "memoria y planes",
    tipo: "motor",
    sePierde: "el motor no consolida hechos ni páginas hasta que lo despierten",
    etiqueta: "motor",
  },
  {
    puerto: PORTS.OLLAMA,
    clave: "port11434",
    servicio: "Inferencia local",
    para: "Ollama",
    tipo: "inferencia",
    sePierde: "los modelos de la casa (y los de pago manejados desde acá) van sin índice ni pre-chequeo",
    etiqueta: "inferencia",
  },
];

/** La clave estable de telemetría de un puerto (`5100` → `port5100`). */
export const claveDePuerto = (puerto: number): string => `port${Number(puerto)}`;

/**
 * La ficha de un puerto, POR SU NÚMERO. Devuelve `undefined` si el número no
 * está en el inventario: un puerto desconocido no hereda el nombre del vecino
 * (eso era, exactamente, el desplazamiento de índices).
 */
export function fichaDePuerto(puerto: number): FichaDePuerto | undefined {
  return FICHAS_DE_PUERTO.find((f) => f.puerto === Number(puerto));
}

/**
 * La ficha de una clave de telemetría (`port5100` → la de :5100). Se usa cuando
 * lo que llega es la clave y no el número.
 */
export function fichaDeClave(clave: string): FichaDePuerto | undefined {
  const limpia = String(clave || "").toLowerCase();
  const numero = Number(limpia.replace(/^port/, ""));
  return Number.isFinite(numero) ? fichaDePuerto(numero) : undefined;
}

/** Los siete números, en el orden del inventario. */
export const puertosDelInventario = (): number[] => FICHAS_DE_PUERTO.map((f) => f.puerto);

/** El nombre de fila del puerto, por número. Cadena vacía si no está en el inventario. */
export const servicioDePuerto = (puerto: number): string => fichaDePuerto(puerto)?.servicio || "";

/**
 * Quién levanta el puerto, en palabras del inventario. Se usa para el párrafo del
 * entorno de prueba (`:3500`) de la hoja: antes salía de `PUERTOS.find(...).quien`
 * sobre la lista escrita a mano, que era justo la que mentía.
 */
export const etiquetaDePuerto = (puerto: number): string => fichaDePuerto(puerto)?.tipo || "";

/** Entrada de medición: lo que el servidor midió, por clave estable. */
export interface MedicionDePuertos {
  /** `{ port5100: false, port3500: true, ... }` tal cual llega de la telemetría. */
  [clave: string]: boolean | undefined;
}

export interface OpcionesDeFilas {
  /** La muestra: se lee por clave estable, jamás por posición. */
  medido?: MedicionDePuertos | null;
  /** Claves (`port5100`) o números que vienen de una lectura anterior válida. */
  heredados?: Array<string | number> | null;
  /** Motivos por clave (`port5100`) o por número. */
  motivos?: Record<string, string> | null;
  /** Interruptor por clave o por número: `"apagado"` = orden del usuario. */
  interruptores?: Record<string, string> | null;
}

/**
 * LAS FILAS DE PUERTOS, CONSTRUIDAS POR EL INVENTARIO Y NO POR LA MUESTRA.
 *
 * Ésta es la función que impide el desplazamiento: se recorre `FICHAS_DE_PUERTO`
 * (siempre los siete, siempre en el mismo orden) y para cada ficha se busca SU
 * medición por clave estable. Al revés —recorrer la muestra o una lista filtrada
 * e ir tomando nombres por índice— un puerto sin señal corre los nombres un
 * lugar y cada fila habla de otro servicio.
 *
 * `vivo` sale EXCLUSIVAMENTE de la medición: esta función no puede pintar de
 * verde lo que el servidor no midió como vivo.
 */
export function filasDePuertos(opciones: OpcionesDeFilas = {}): LineaDePuerto[] {
  const medido = opciones.medido || {};
  const heredados = Array.isArray(opciones.heredados) ? opciones.heredados : [];
  const motivos = opciones.motivos || {};
  const interruptores = opciones.interruptores || {};

  const lee = (mapa: Record<string, boolean | string | undefined>, f: FichaDePuerto) => {
    const porClave = mapa[f.clave];
    if (porClave !== undefined) return porClave;
    return mapa[String(f.puerto)];
  };
  const heredadoVale = (f: FichaDePuerto): boolean =>
    heredados.some((h) => String(h) === f.clave || String(h) === String(f.puerto));

  return FICHAS_DE_PUERTO.map((f) => {
    const medicion = lee(medido as Record<string, boolean | undefined>, f);
    const motivo = (lee(motivos as Record<string, string | undefined>, f) as string) || "";
    const interruptor = (lee(interruptores as Record<string, string | undefined>, f) as string) || "";
    return {
      puerto: f.puerto,
      quien: f.servicio,
      para: f.para,
      sePierde: f.sePierde,
      // La vida la dicta la MEDICIÓN: ni el inventario ni el interruptor la cambian.
      vivo: medicion === true,
      ...(medicion === false && heredadoVale(f) ? { heredado: true } : {}),
      ...(motivo ? { motivo } : {}),
      ...(interruptor ? { interruptor } : {}),
    } as LineaDePuerto;
  });
}

/**
 * Autocomprobación del inventario: sin puertos repetidos, claves coherentes con
 * el número y el sandbox en su sitio. Devuelve la lista de defectos encontrados
 * (vacía = sano). La usan la prueba y el diagnóstico; no lanza.
 */
export function defectosDelInventario(): string[] {
  const fallos: string[] = [];
  const vistosPuerto = new Set<number>();
  const vistosClave = new Set<string>();
  for (const f of FICHAS_DE_PUERTO) {
    if (vistosPuerto.has(f.puerto)) fallos.push(`puerto repetido en el inventario: :${f.puerto}`);
    vistosPuerto.add(f.puerto);
    if (vistosClave.has(f.clave)) fallos.push(`clave repetida en el inventario: ${f.clave}`);
    vistosClave.add(f.clave);
    if (f.clave !== claveDePuerto(f.puerto)) fallos.push(`clave que no corresponde al puerto :${f.puerto} (${f.clave})`);
    if (!f.servicio.trim()) fallos.push(`el puerto :${f.puerto} no tiene nombre`);
    if (!f.sePierde.trim()) fallos.push(`el puerto :${f.puerto} no dice qué se pierde`);
  }
  // El sandbox es :3500 y la memoria :5100 — los dos cruces que estaban mal.
  if (fichaDePuerto(PORTS.SANDBOX)?.etiqueta !== "sandbox") fallos.push(":3500 no está marcado como sandbox");
  if (fichaDePuerto(PORTS.MEMORY)?.etiqueta !== "memoria") fallos.push(`${":" + PORTS.MEMORY} no está marcado como memoria`);
  if (fichaDePuerto(PORTS.CREATOR)?.etiqueta !== "creador") fallos.push(`${":" + PORTS.CREATOR} no está marcado como creador`);
  return fallos;
}
