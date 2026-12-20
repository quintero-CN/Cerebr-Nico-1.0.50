/**
 * packVideo.ts — EL MOTOR DE VIDEO Y AUDIO, NATIVO EN CEREBRONICO (R22-NATIVO)
 * ============================================================================
 *
 * QUÉ PROBLEMA CIERRA
 * ───────────────────
 * R22 entregó el taller (21 herramientas JSON-in/JSON-out) pero el agente de
 * CerebroNico solo lo alcanzaba por DOS caminos externos: lanzar `npx tsx`
 * (necesita Node + tsx vivos y no viaja en el EXE) o pegar un bloque a mano en
 * el `toolRegistry`. Las dos cosas dejan la capacidad afuera del motor: si el
 * usuario abre la IDE y pide un video, el modelo no tiene esa herramienta en su
 * catálogo y no hay forma de que la descubra.
 *
 * Este pack la mete adentro, con las mismas tres capas de R22 intactas:
 *   · criterio puro  → `src/engine/video/*` (sin fs, sin procesos)
 *   · mundo          → `scripts/video-mundo.ts` (el único con child_process)
 *   · herramientas   → `scripts/video-herramientas.ts` (JSON in / JSON out)
 * Acá solo se TRADUCE el registro (esquema español → JSON Schema), se VALIDA
 * con el mismo criterio que el CLI y se DESPACHA en proceso, sin `npx`.
 *
 * REGLAS QUE NO SE NEGOCIAN
 * ─────────────────────────
 *   · La raíz donde se escribe es la OBRA CONFIRMADA de la sesión (la misma
 *     que usa `write_file`), no la carpeta de instalación. Sin obra confirmada
 *     no se escribe: se devuelve `{ok:false}` con el motivo, no se adivina.
 *   · stdout del CLI y respuesta del motor son el MISMO contrato: un JSON
 *     `{ok:true,…}` o `{ok:false,error,causa?}`. El modelo puede parsearlo.
 *   · Un fallo de la herramienta NO tumba el turno: se convierte en JSON con
 *     el nombre de la herramienta y el mensaje. Nada de prometer que se hizo.
 *   · Las llamadas se serializan: ffmpeg ya bloquea el proceso y dos renders
 *     en paralelo solo se pisan los archivos temporales.
 *
 * MONTAJE (server.ts, junto a documentos):
 *   registrarPackVideo();
 *   if (ES_HERRAMIENTA_VIDEO(name)) return ejecutarHerramientaVideo(name, args, { resolverRaizObra: () => resolveSafePath(".") });
 */
import path from "node:path";
import { registerToolPack, type ToolSpec } from "./toolRegistry";
import { HERRAMIENTAS } from "../../scripts/video-herramientas";
import { fijarRaiz } from "../../scripts/video-mundo";
import { aJsonSchema, erroresDeArgumentos } from "./video/esquemaNativo";

export const PACK_ID = "video";

/**
 * Las que un modelo chico puede permitirse cuando el tope de 14 aprieta: el
 * camino corto del taller (mirar el entorno, planificar, renderizar, verificar).
 * Las demás se ofrecen enteras a los modelos grandes y a la nube.
 */
const BARATAS = new Set([
  "motor_estado",
  "video_guion_validar",
  "video_pista_crear",
  "video_estilos",
  "video_lectura",
  "video_render",
  "video_verificar",
]);

const DESTRUCTIVAS = new Set(["video_pista_borrar"]);

/**
 * El catálogo se construye UNA vez desde el registro real de R22: si mañana el
 * taller suma una herramienta, el pack la ve sin tocar este archivo (y sin
 * repetir descripciones que se desincronicen).
 */
function construirTools(): ToolSpec[] {
  return Object.entries(HERRAMIENTAS).map(([nombre, h]) => ({
    name: nombre,
    pack: PACK_ID,
    description: `${h.descripcion} Responde SIEMPRE un JSON {ok:true,…} o {ok:false,error,causa?}.`,
    parameters: aJsonSchema(h.esquema),
    requires: { sandbox: true },
    cheap: BARATAS.has(nombre),
    destructive: DESTRUCTIVAS.has(nombre),
  }));
}

const TOOLS: ToolSpec[] = construirTools();
const NOMBRES = new Set(TOOLS.map((t) => t.name));

/** Idempotente: registrar dos veces reemplaza el mismo pack sin ruido. */
export function registrarPackVideo(): void {
  registerToolPack({
    id: PACK_ID,
    label: "Video y audio",
    description: "Crear, editar, medir y verificar video y audio con ffmpeg: pistas, voz, música, subtítulos, transiciones y formatos.",
    tools: TOOLS,
  });
}

/** ¿La llamada del modelo es de este pack? Se despacha ANTES del switch del núcleo. */
export function ES_HERRAMIENTA_VIDEO(name: string): boolean {
  return NOMBRES.has(name);
}

/** Para la suite: lo DECLARADO (specs) y lo DESPACHADO (esta tabla) son el mismo set. */
export const HERRAMIENTAS_VIDEO: readonly string[] = Object.freeze([...NOMBRES]);

/** Las specs, para el censo y las pruebas (no se re-generan: son las registradas). */
export function specsVideo(): ToolSpec[] {
  return TOOLS.map((t) => ({ ...t }));
}

export interface ContextoVideo {
  /**
   * La raíz de obra confirmada de la sesión. Se INYECTA (el pack no conoce
   * `PROJECT_ROOT`): en server.ts es `resolveSafePath(".")`, que ya rechaza la
   * raíz de datos y las rutas que se escapan. Si lanza, no hay obra: no se escribe.
   */
  resolverRaizObra: () => string;
}

// Una sola cola: dos renders a la vez comparten ffmpeg, CPU y temporales.
let cola: Promise<unknown> = Promise.resolve();
function enCola<T>(fn: () => Promise<T>): Promise<T> {
  const turno = cola.then(fn, fn);
  cola = turno.then(
    () => undefined,
    () => undefined,
  );
  return turno;
}

const json = (v: unknown): string => JSON.stringify(v);

/**
 * Ejecuta una herramienta del taller EN PROCESO y devuelve SIEMPRE un string
 * JSON (es lo que el lazo del agente sabe leer, igual que documentos).
 */
export async function ejecutarHerramientaVideo(name: string, args: unknown, ctx: ContextoVideo): Promise<string> {
  const h = HERRAMIENTAS[name];
  if (!h) {
    return json({ ok: false, error: `herramienta de video desconocida: ${name}`, disponibles: [...NOMBRES].sort() });
  }

  let raiz: string;
  try {
    raiz = String(ctx?.resolverRaizObra?.() ?? "");
  } catch (e) {
    return json({
      ok: false,
      error: `no hay una obra abierta donde escribir el video: ${(e as Error)?.message || e}`,
      causa: "abrí o creá un trabajo en el IDE y repetí la llamada; el motor no escribe en la carpeta de instalación",
    });
  }
  if (!raiz || !path.isAbsolute(raiz)) {
    return json({ ok: false, error: `la raíz de obra no es una ruta absoluta: «${raiz}»` });
  }

  const entrada = (args && typeof args === "object" && !Array.isArray(args) ? args : {}) as Record<string, unknown>;
  const errores = erroresDeArgumentos(h.esquema, entrada);
  if (errores.length > 0) {
    return json({ ok: false, error: "argumentos inválidos", causa: errores });
  }

  return enCola(async () => {
    const anterior = fijarRaiz(raiz);
    const t0 = Date.now();
    try {
      const r = await h.ejecutar(entrada);
      return json({ ...r, raiz, ms: Date.now() - t0 });
    } catch (e) {
      const err = e as Error;
      return json({
        ok: false,
        error: `la herramienta ${name} falló: ${err?.message || String(e)}`,
        raiz,
        ms: Date.now() - t0,
      });
    } finally {
      fijarRaiz(anterior);
    }
  });
}
