/**
 * esquemaNativo.ts — EL ESQUEMA DE R22 HABLADO EN EL IDIOMA DEL MOTOR (R22-NATIVO)
 * ================================================================================
 *
 * QUÉ DEFECTO CIERRA
 * ──────────────────
 * Las 21 herramientas del taller de video declaran su entrada en un esquema
 * propio (`{tipo, properties, minimo, maximo}`, en español) porque nacieron para
 * un CLI que valida y despacha solo. El `toolRegistry` de CerebroNico habla JSON
 * Schema (`{type, properties, minimum, maximum}`) porque es lo que Ollama,
 * Gemini y OpenAI aceptan. Conectar los dos sin traducir habría dejado al modelo
 * con `properties: {}`: la herramienta visible y todos sus argumentos
 * rechazados por el proveedor — el mismo defecto H-16/H-17 que ya se pagó una
 * vez con el puente MCP.
 *
 * QUÉ HACE Y QUÉ NO
 * ─────────────────
 * Traduce (puro, sin fs ni procesos) y valida con el MISMO criterio que el CLI
 * de R22: obligatorios, tipos, enum, mínimo y máximo. La validación ocurre en
 * el pack, antes de ejecutar: un argumento inválido devuelve `{ok:false}` con
 * la causa por parámetro en vez de reventar dentro de ffmpeg.
 *
 * Capa PURA: `npx tsx tests/videoNativo.test.ts`
 */

/** El esquema tal como lo declara `scripts/video-herramientas.ts` (R22). */
export interface EsquemaR22 {
  tipo?: "object" | "string" | "number" | "boolean" | "array";
  description?: string;
  required?: string[];
  properties?: Record<string, EsquemaR22>;
  items?: EsquemaR22;
  enum?: unknown[];
  minimo?: number;
  maximo?: number;
  ejemplo?: unknown;
}

/** Lo que el `toolRegistry` espera: JSON Schema para el proveedor. */
export interface EsquemaJson {
  type: "object";
  properties: Record<string, unknown>;
  required?: string[];
}

/**
 * Traduce un esquema R22 a JSON Schema. Lo que no se declara NO se inventa:
 * un objeto sin `properties` sale como objeto vacío (el modelo no recibe
 * parámetros falsos) y un número sin límites sale sin `minimum`/`maximum`.
 */
export function aJsonSchema(esquema: EsquemaR22 | undefined | null): EsquemaJson {
  const e = esquema ?? {};
  const properties: Record<string, unknown> = {};
  for (const [clave, sub] of Object.entries(e.properties ?? {})) {
    properties[clave] = uno(sub);
  }
  const salida: EsquemaJson = { type: "object", properties };
  if (Array.isArray(e.required) && e.required.length > 0) salida.required = [...e.required];
  return salida;
}

function uno(e: EsquemaR22): Record<string, unknown> {
  const salida: Record<string, unknown> = {};
  if (e.tipo) salida.type = e.tipo;
  if (typeof e.description === "string" && e.description) salida.description = e.description;
  if (Array.isArray(e.enum) && e.enum.length > 0) salida.enum = [...e.enum];
  if (typeof e.minimo === "number" && Number.isFinite(e.minimo)) salida.minimum = e.minimo;
  if (typeof e.maximo === "number" && Number.isFinite(e.maximo)) salida.maximum = e.maximo;
  if (e.tipo === "object") {
    const props: Record<string, unknown> = {};
    for (const [clave, sub] of Object.entries(e.properties ?? {})) props[clave] = uno(sub);
    salida.properties = props;
    if (Array.isArray(e.required) && e.required.length > 0) salida.required = [...e.required];
  }
  if (e.tipo === "array" && e.items) salida.items = uno(e.items);
  return salida;
}

/**
 * Los mismos errores que da el CLI de R22, en el mismo idioma y con la misma
 * ruta (`$.opciones.fps`). Copiarlos a propósito: si el CLI y el motor nativo
 * divergen, el agente aprende dos contratos para la misma herramienta.
 */
export function erroresDeArgumentos(esquema: EsquemaR22 | undefined | null, valor: unknown, rutaRaiz = "$"): string[] {
  const errores: string[] = [];
  const checar = (e: EsquemaR22, v: unknown, ruta: string): void => {
    if (e.tipo === "object") {
      if (!v || typeof v !== "object" || Array.isArray(v)) {
        errores.push(`${ruta}: se espera un objeto.`);
        return;
      }
      for (const r of e.required ?? []) {
        if ((v as Record<string, unknown>)[r] === undefined) {
          errores.push(`${ruta}.${r}: obligatorio. ${e.properties?.[r]?.description ?? ""}`);
        }
      }
      for (const [k, sub] of Object.entries(e.properties ?? {})) {
        if ((v as Record<string, unknown>)[k] !== undefined) checar(sub, (v as Record<string, unknown>)[k], `${ruta}.${k}`);
      }
      return;
    }
    if (e.tipo === "string") {
      if (typeof v !== "string") {
        errores.push(`${ruta}: se espera texto, llegó ${typeof v}.`);
        return;
      }
      if (e.enum && !e.enum.includes(v)) errores.push(`${ruta}: «${v}» no es uno de [${e.enum.join(", ")}].`);
      return;
    }
    if (e.tipo === "number") {
      if (typeof v !== "number" || !Number.isFinite(v)) {
        errores.push(`${ruta}: se espera un número.`);
        return;
      }
      if (e.minimo !== undefined && v < e.minimo) errores.push(`${ruta}: ${v} es menor que el mínimo ${e.minimo}.`);
      if (e.maximo !== undefined && v > e.maximo) errores.push(`${ruta}: ${v} es mayor que el máximo ${e.maximo}.`);
      return;
    }
    if (e.tipo === "boolean") {
      if (typeof v !== "boolean") errores.push(`${ruta}: se espera true/false.`);
      return;
    }
    if (e.tipo === "array") {
      if (!Array.isArray(v)) {
        errores.push(`${ruta}: se espera una lista.`);
        return;
      }
      if (e.items) v.forEach((x, i) => checar(e.items!, x, `${ruta}[${i}]`));
    }
  };
  checar(esquema ?? {}, valor, rutaRaiz);
  return errores;
}

/**
 * Censo de un esquema para la suite: cuántos parámetros declara y cuáles son
 * obligatorios. Sirve para comprobar que la traducción no perdió ninguno.
 */
export function censoDeEsquema(esquema: EsquemaR22 | undefined | null): { parametros: string[]; obligatorios: string[] } {
  return {
    parametros: Object.keys(esquema?.properties ?? {}),
    obligatorios: [...(esquema?.required ?? [])],
  };
}
