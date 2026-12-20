/**
 * proyecto.ts — UN ARCHIVO, UN DUEÑO: LA PISTA GUARDADA (R22)
 * ============================================================
 *
 * Las herramientas del agente no pueden depender de memoria de proceso: cada
 * llamada es un mundo nuevo. El estado vive en `.cerebronico/video/<id>.json`,
 * con el mismo patrón que la memoria y el RAG del proyecto: un archivo, un
 * dueño, ninguna copia flotando. Acá se define el CONTENEDOR (versión, hashes,
 * historial, renders); leer y escribir disco es del orquestador.
 *
 * El `hashPista` es la huella del tiempo: dos pistas con el mismo hash suenan
 * igual, así que el render puede servir del caché sin volver a gastar CPU.
 *
 * PURIDAD: transforma objetos; el fs vive en scripts/video-mundo.ts.
 */

import { createHash, createHashLargo } from "./hash-puro";
import type { Pista } from "./pista";
import type { Operacion } from "./edicion";

export const VERSION_ESTADO = 1;

export interface RegistroRender {
  /** hash(pista + opciones): la clave del caché idempotente. */
  claveCache: string;
  archivo: string;
  en: string;
  verificado: boolean;
  duracionReal?: number;
}

export interface EstadoPista {
  version: number;
  id: string;
  titulo: string;
  creado: string;
  actualizado: string;
  /** Fuente del guion: archivo o texto (se guarda el texto para poder recrear). */
  guionTexto?: string;
  guionArchivo?: string;
  /** Opciones con las que se creó (fps/cuadro/música): para reproducir la pista. */
  opciones: Record<string, unknown>;
  pista: Pista;
  hash: string;
  /** Historial de ediciones: qué ops, cuándo, cómo quedó el resumen. */
  operaciones: Array<{ en: string; resumen: string[]; duracionAntes: number; duracionDespues: number }>;
  renders: RegistroRender[];
}

/** Id legible y ordenable en el tiempo: p-AAAAMMDD-HHMMSS-xxxx. */
export function nuevoId(ahora: Date, semilla: number): string {
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  const s = (semilla >>> 0).toString(16).padStart(4, "0").slice(-4);
  return `p-${ahora.getFullYear()}${p(ahora.getMonth() + 1)}${p(ahora.getDate())}-${p(ahora.getHours())}${p(ahora.getMinutes())}${p(ahora.getSeconds())}-${s}`;
}

/** Serialización canónica: claves ordenadas, sin espacios. Mismo objeto → mismo texto. */
export function canonico(obj: unknown): string {
  if (obj === undefined) return "null";
  if (obj === null || typeof obj !== "object") return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(canonico).join(",")}]`;
  const claves = Object.keys(obj as Record<string, unknown>).sort();
  return `{${claves.map((k) => `${JSON.stringify(k)}:${canonico((obj as Record<string, unknown>)[k])}`).join(",")}}`;
}

/** Huella de la pista: solo lo que afecta al tiempo y al cuadro. */
export function hashPista(pista: Pista): string {
  const esencial = {
    fps: pista.fps, ancho: pista.ancho, alto: pista.alto,
    clips: pista.clips.map((c) => ({ id: c.id, esc: c.escena, f: c.frames, m: c.movimiento ? 1 : 0 })),
    tramos: pista.tramos.map((t) => ({ k: t.clave, f: t.frames, s: t.silencio ? 1 : 0 })),
  };
  return createHashLargo(canonico(esencial));
}

export function crearEstado(ahora: Date, datos: { id: string; titulo: string; pista: Pista; guionTexto?: string; guionArchivo?: string; opciones?: Record<string, unknown> }): EstadoPista {
  const iso = ahora.toISOString();
  return {
    version: VERSION_ESTADO,
    id: datos.id,
    titulo: datos.titulo,
    creado: iso,
    actualizado: iso,
    guionTexto: datos.guionTexto,
    guionArchivo: datos.guionArchivo,
    opciones: datos.opciones ?? {},
    pista: datos.pista,
    hash: hashPista(datos.pista),
    operaciones: [],
    renders: [],
  };
}

export function registrarEdicion(estado: EstadoPista, ahora: Date, pistaNueva: Pista, resumen: string[]): EstadoPista {
  const antes = estado.pista.duracion;
  const nuevo: EstadoPista = {
    ...estado,
    pista: pistaNueva,
    hash: hashPista(pistaNueva),
    actualizado: ahora.toISOString(),
    operaciones: [...estado.operaciones, { en: ahora.toISOString(), resumen, duracionAntes: antes, duracionDespues: pistaNueva.duracion }],
  };
  return nuevo;
}

/** Clave de caché de render: pista + opciones normalizadas. Cambió algo → cambió la clave. */
export function claveCacheRender(hashP: string, opciones: Record<string, unknown>): string {
  return createHashLargo(`${hashP}|${canonico(opciones)}`);
}

export interface ValidacionEstado {
  ok: boolean;
  errores: string[];
}

export function validarEstado(bruto: unknown): ValidacionEstado {
  const errores: string[] = [];
  if (!bruto || typeof bruto !== "object") return { ok: false, errores: ["El estado no es un objeto."] };
  const e = bruto as Partial<EstadoPista>;
  if (e.version !== VERSION_ESTADO) errores.push(`versión de estado ${e.version} ≠ ${VERSION_ESTADO}: este archivo es de otro R; regeneralo o migrá a mano.`);
  if (!e.id || !/^p-[\d-]+-[0-9a-f]{4}$/.test(e.id)) errores.push(`id de pista inválido: «${e.id}».`);
  if (!e.pista || !Array.isArray(e.pista.clips) || !Array.isArray(e.pista.tramos)) errores.push("el estado no trae pista con clips/tramos.");
  else if (hashPista(e.pista) !== e.hash) errores.push("el hash no coincide con la pista: el archivo fue editado a mano (o corrupto). No lo tomo: recreala.");
  if (!Array.isArray(e.operaciones) || !Array.isArray(e.renders)) errores.push("faltan operaciones/renders.");
  return { ok: errores.length === 0, errores };
}

/** Diff entre dos versiones de una pista: qué clips cambiaron de tamaño/orden. */
export function diffEstados(anterior: EstadoPista, nuevo: EstadoPista): string[] {
  const diffs: string[] = [];
  const antes = new Map(anterior.pista.clips.map((c) => [c.escena, c]));
  const despues = new Map(nuevo.pista.clips.map((c) => [c.escena, c]));
  for (const [esc, c] of antes) {
    const d = despues.get(esc);
    if (!d) { diffs.push(`salido «${esc}» (${c.frames} f)`); continue; }
    if (d.frames !== c.frames) diffs.push(`«${esc}»: ${c.frames} → ${d.frames} f`);
    if (d.movimiento !== c.movimiento) diffs.push(`«${esc}»: movimiento ${c.movimiento ? "on" : "off"} → ${d.movimiento ? "on" : "off"}`);
  }
  for (const esc of despues.keys()) if (!antes.has(esc)) diffs.push(`entrada «${esc}» (${despues.get(esc)!.frames} f)`);
  const ordenAntes = anterior.pista.clips.map((c) => c.escena).join(",");
  const ordenNuevo = nuevo.pista.clips.map((c) => c.escena).join(",");
  if (ordenAntes !== ordenNuevo && !diffs.some((d) => d.startsWith("entrada") || d.startsWith("salido"))) diffs.push("orden cambiado");
  diffs.push(`duración ${anterior.pista.duracion.toFixed(2)} → ${nuevo.pista.duracion.toFixed(2)} s`);
  return diffs;
}

/** Lo que ve el modelo: una línea por clip, con tiempo e imagen. No el JSON entero. */
export function vistaModelo(estado: EstadoPista): string[] {
  const p = estado.pista;
  const porClip = new Map<string, { habladas: number; silencio: number; texto: string }>();
  let i = 0;
  for (const clip of p.clips) {
    const tramos: typeof p.tramos = [];
    let faltan = clip.frames;
    while (faltan > 0 && i < p.tramos.length) { const t = p.tramos[i++]; tramos.push(t); faltan -= t.frames; }
    const habladas = tramos.filter((t) => !t.silencio);
    porClip.set(clip.id, {
      habladas: habladas.length,
      silencio: tramos.length - habladas.length,
      texto: habladas.map((t) => t.texto?.slice(0, 46) ?? "").filter(Boolean).join(" / "),
    });
  }
  return p.clips.map((c, n) => {
    const info = porClip.get(c.id)!;
    const fuente = c.fuente.modo === "subida" ? c.fuente.ruta : `gen:«${(c.fuente.prompt ?? "").slice(0, 40)}»`;
    return `${String(n + 1).padStart(2, "0")} · ${c.desde.toFixed(2).padStart(7)}s → ${c.hasta.toFixed(2).padStart(7)}s · ${c.id} · ${info.habladas ? `${info.habladas} voz` : "mudo"}${c.movimiento ? " · KenBurns" : ""} · ${fuente}${info.texto ? ` · ${info.texto}` : ""}`;
  });
}

/** Operación legible para el historial. */
export function describirOperacion(op: Operacion): string {
  switch (op.tipo) {
    case "quitar_clip": return `quitar ${op.clip}`;
    case "mover_clip": return `mover ${op.clip} → ${op.a}`;
    case "reordenar": return `reordenar [${op.orden.join(", ")}]`;
    case "insertar_escena": return `insertar escena${op.lineas?.length ? ` (${op.lineas.length} líneas)` : ` muda ${op.silencio ?? 3}s`}`;
    case "recortar_silencio": return `recortar silencio ${op.lado} de ${op.clip}`;
    case "cambiar_movimiento": return `movimiento ${op.movimiento ? "on" : "off"} en ${op.clip}`;
    case "cambiar_fuente": return `fuente de ${op.clip} → ${op.fuente.modo}`;
    case "poner_pausa": return `pausa ${op.segundos}s tras ${op.linea}`;
    case "reemplazar_linea": return `reemplazar audio ${op.clave} (${op.segundos}s)`;
    case "extender_escena": return `extender ${op.clip} ${op.frames}f`;
    case "snap_a_marcas": return `snap a ${op.marcas.length} marcas`;
    case "fijar_fps": return `fps → ${op.fps}`;
    default: return "operación";
  }
}
