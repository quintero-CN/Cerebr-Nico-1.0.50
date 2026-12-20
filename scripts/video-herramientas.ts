/**
 * video-herramientas.ts — LAS MANOS DEL AGENTE PARA VIDEO Y AUDIO (R22)
 * ======================================================================
 *
 * Un solo archivo, muchas herramientas, JSON para entrar y JSON para salir.
 * Así el agente del IDE no escribe argumentos de ffmpeg: pide capacidades.
 *
 *   npx tsx scripts/video-herramientas.ts --listar
 *   npx tsx scripts/video-herramientas.ts --esquema video_render
 *   npx tsx scripts/video-herramientas.ts --ejecutar video_pista_crear --json '{"guion":"..."}'
 *   npx tsx scripts/video-herramientas.ts --ejecutar video_render --archivo args.json
 *
 * Contratos:
 *   · stdout es SIEMPRE un objeto JSON: {ok:true, ...} o {ok:false, error, causa?}.
 *     El agente puede parsear sin adivinar.
 *   · exit 0 = ok · 1 = error de criterio/falla · 2 = falta una herramienta del sistema.
 *   · Escribe solo adentro del workspace; lee de donde el usuario le diga.
 *   · Las pistas (planes de video) viven en .cerebronico/video/<id>.json y son
 *     editables con operaciones, versionadas, con historial.
 *
 * Este archivo TOCA EL MUNDO (procesos, disco, red) y por eso vive en scripts/,
 * del mismo lado que video-agente.ts. El criterio está en src/engine/video/*.
 */

import { existsSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import path from "node:path";

import { parsearGuion, escenasResueltas, duracionEstimada, type Guion, type MotorVoz } from "../src/engine/video/guion";
import { construirPista, type Pista } from "../src/engine/video/pista";
import { comandoRender, lineaRender, tieneShortest, PRESETS, type MedioRender, type SfxRender, type EncimadoRender } from "../src/engine/video/render";
import { planificarTransiciones, resumenTransiciones } from "../src/engine/video/transiciones";
import { cadenaAudioFx, type OpcionesAudioFx } from "../src/engine/video/audiofx";
import { aplicarOperaciones, resumenPista, type Operacion } from "../src/engine/video/edicion";
import { registrarEdicion, hashPista, claveCacheRender, vistaModelo, describirOperacion } from "../src/engine/video/proyecto";
import { buscarFormato, FORMATOS, encajarCuadro, cadenaDesenfoque, chequearDuracion, fuenteSubtitulo, type ModoEncajeCuadro } from "../src/engine/video/formatos";
import { parsearSilencios, marcasDeFrase, grillaDeGolpes, resumenMarcas, type Marca } from "../src/engine/video/marcas";
import { parsearEbur128, parsearVolumedetect, veredictoAudio, argumentosMediciones, type MedidaCompleta } from "../src/engine/video/analisis";
import { parsearSrt, escribirSrt, aVtt, aAss, desplazar, reenvolver, fusionarCercanas, type Cue, type EstiloAss } from "../src/engine/video/subtitulos";
import { verificarSalida, todoVerde, resumenVerificacion, planHojaDeContacto, argumentosFrame, argumentosWaveform } from "../src/engine/video/verificar";
import { planDeSintesis, repartoDeVoces } from "../src/engine/video/voces";
import type { EfectosVideo } from "../src/engine/video/efectos";
import { buscarEstilo, categoriasDeEstilos, listarEstilos, planDeEstilo, promptDeImagen } from "../src/engine/video/estilos";
import { medirLectura, lineaDeLectura, type CueLectura } from "../src/engine/video/lectura";
import { generarFoley, wavDeMuestras, tiposFoley, esTipoFoley } from "../src/engine/video/foley";
import {
  correr, duracionDe, realDe, dimensionesDe, rutaDeEscritura, asegurarDir,
  carpetaTrabajo, crearYGuardar, leerEstado, listarEstados, borrarEstado, guardarEstado,
  bajarImagen, listarVocesSapi, sintetizarSapi, sintetizarGemini, elegirVozInstalada,
  sintetizarGuionCompleto, escribirInforme, infoSistema, esWindows, RAIZ,
} from "./video-mundo";

// ─── Mini validador de esquemas (suficiente para errores claros al modelo) ────

interface Esquema {
  tipo?: "object" | "string" | "number" | "boolean" | "array";
  description?: string;
  required?: string[];
  properties?: Record<string, Esquema>;
  items?: Esquema;
  enum?: unknown[];
  minimo?: number;
  maximo?: number;
  ejemplo?: unknown;
}

function validar(esquema: Esquema, valor: unknown, rutaRaiz = "$"): string[] {
  const errores: string[] = [];
  const checar = (e: Esquema, v: unknown, ruta: string) => {
    if (e.tipo === "object") {
      if (!v || typeof v !== "object" || Array.isArray(v)) { errores.push(`${ruta}: se espera un objeto.`); return; }
      for (const r of e.required ?? []) {
        if ((v as Record<string, unknown>)[r] === undefined) errores.push(`${ruta}.${r}: obligatorio. ${e.properties?.[r]?.description ?? ""}`);
      }
      for (const [k, sub] of Object.entries(e.properties ?? {})) {
        if ((v as Record<string, unknown>)[k] !== undefined) checar(sub, (v as Record<string, unknown>)[k], `${ruta}.${k}`);
      }
      return;
    }
    if (e.tipo === "string") { if (typeof v !== "string") { errores.push(`${ruta}: se espera texto, llegó ${typeof v}.`); return; } if (e.enum && !e.enum.includes(v)) errores.push(`${ruta}: «${v}» no es uno de [${e.enum.join(", ")}].`); return; }
    if (e.tipo === "number") {
      if (typeof v !== "number" || !Number.isFinite(v)) { errores.push(`${ruta}: se espera un número.`); return; }
      if (e.minimo !== undefined && v < e.minimo) errores.push(`${ruta}: ${v} es menor que el mínimo ${e.minimo}.`);
      if (e.maximo !== undefined && v > e.maximo) errores.push(`${ruta}: ${v} es mayor que el máximo ${e.maximo}.`);
      return;
    }
    if (e.tipo === "boolean") { if (typeof v !== "boolean") errores.push(`${ruta}: se espera true/false.`); return; }
    if (e.tipo === "array") {
      if (!Array.isArray(v)) { errores.push(`${ruta}: se espera una lista.`); return; }
      if (e.items) v.forEach((x, i) => checar(e.items!, x, `${ruta}[${i}]`));
    }
  };
  checar(esquema, valor, rutaRaiz);
  return errores;
}

// ─── Tipos del registro ────────────────────────────────────────────────────────

export interface Respuesta { ok: boolean; [clave: string]: unknown }
type Args = Record<string, any>;
interface Herramienta {
  descripcion: string;
  esquema: Esquema;
  ejemplo: Args;
  ejecutar: (a: Args) => Promise<Respuesta> | Respuesta;
}

const err = (error: string, causa?: unknown): Respuesta => ({ ok: false, error, ...(causa !== undefined ? { causa } : {}) });
const ahoraIso = () => new Date().toISOString();
const cerca = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

function textoOGuion(a: Args): { ok: boolean; texto?: string; error?: string } {
  if (typeof a.guion === "string" && a.guion.trim()) return { ok: true, texto: a.guion };
  if (typeof a.archivo === "string" && a.archivo) {
    try { return { ok: true, texto: readFileSync(a.archivo, "utf8") }; }
    catch { return { ok: false, error: `no puedo leer el guion en ${a.archivo}` }; }
  }
  return { ok: false, error: "pasá `guion` (texto) o `archivo` (ruta)." };
}

// ─── El registro ───────────────────────────────────────────────────────────────

export const HERRAMIENTAS: Record<string, Herramienta> = {};

function registrar(nombre: string, descripcion: string, esquema: Esquema, ejemplo: Args, ejecutar: Herramienta["ejecutar"]): void {
  HERRAMIENTAS[nombre] = { descripcion, esquema, ejemplo, ejecutar };
}

// ─── 1. motor_estado ───────────────────────────────────────────────────────────

registrar("motor_estado",
  "Qué puede hacer este entorno HOY: ffmpeg y sus filtros, voces SAPI, Gemini TTS, disco. Pedilo antes de prometer un render.",
  { tipo: "object", properties: { ping: { tipo: "boolean", description: "probar también el endpoint /api/tts/gemini (lento 2 s)" } } },
  {},
  async (a) => {
    const ff = correr("ffmpeg", ["-version"], 20_000);
    const fp = correr("ffprobe", ["-version"], 20_000);
    const versionFf = ff.ok ? (ff.salida.split("\n")[0] ?? "").slice(0, 60) : null;
    const major = versionFf ? Number((versionFf.match(/ffmpeg version\s*n?(\d+)/)?.[1] ?? "0")) : 0;
    const filtrosNecesarios = ["xfade", "sidechaincompress", "zoompan", "loudnorm", "subtitles", "drawtext", "tile", "silencedetect", "ebur128", "adelay", "amix", "atempo", "asetrate", "agate", "gblur", "aecho", "tpad", "concat", "drawbox", "overlay", "vignette", "equalizer", "highpass", "lowpass", "bandpass", "acompressor"];
    let disponibles: string[] = [];
    if (ff.ok) {
      const listado = correr("ffmpeg", ["-hide_banner", "-filters"], 30_000);
      disponibles = filtrosNecesarios.filter((f) => new RegExp(`^\\s*\\S+\\s+${f}\\b`, "m").test(listado.salida));
    }
    const voces = esWindows() ? listarVocesSapi() : [];
    const geminiKey = Boolean(process.env.GEMINI_API_KEY);
    let geminiEndpoint = false;
    if (a.ping === true) {
      try {
        const res = await fetch("http://127.0.0.1:5000/api/tts/gemini", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "ping", voice: "Kore" }), signal: AbortSignal.timeout(5_000) });
        geminiEndpoint = res.status < 500;
      } catch { geminiEndpoint = false; }
    }
    return {
      ok: true,
      ffmpeg: versionFf, ffmpegMajor: major, ffprobe: fp.ok,
      filtros: Object.fromEntries(filtrosNecesarios.map((f) => [f, disponibles.includes(f)])),
      xfade: disponibles.includes("xfade") && major >= 4,
      transicionesOk: disponibles.includes("xfade") && major >= 6,
      sapi: { windows: esWindows(), voces },
      gemini: { clave: geminiKey, endpointProbado: a.ping === true ? geminiEndpoint : null },
      sistema: infoSistema(),
      estado: { carpeta: path.join(RAIZ, ".cerebronico", "video"), pistas: listarEstados().length },
      limitaciones: [
        ...(fp.ok ? [] : ["ffprobe no está en el PATH: sin él no hay verificación ni render"]),
        ...(major < 6 ? ["ffmpeg viejo: algunas transiciones xfade modernas no existen; usar fade/dissolve"] : []),
        ...(disponibles.includes("subtitles") ? [] : ["el filtro subtitles no está compilado: subtítulos solo en modo mux (pista aparte)"]),
        ...(disponibles.includes("drawtext") ? [] : ["drawtext no está compilado: marca de agua solo con imagen, no con texto"]),
      ],
    };
  });

// ─── 2. video_guion_validar ────────────────────────────────────────────────────

registrar("video_guion_validar",
  "Lee un guion del formato R21 (TITULO/PERSONAJE/ESCENA) y devuelve errores con línea, duración estimada, reparto de voces y presupuesto de trabajo. No crea nada.",
  {
    tipo: "object",
    properties: {
      guion: { tipo: "string", description: "el texto del guion" },
      archivo: { tipo: "string", description: "o la ruta del .txt" },
    },
  },
  { guion: "# TITULO: Demo\n# PERSONAJE: narrador | Narrador | sapi:Microsoft Sabina Desktop\n# ESCENA: mesa con harina\nnarrador: Hola." },
  (a) => {
    const t = textoOGuion(a);
    if (!t.ok) return err(t.error!);
    const leido = parsearGuion(t.texto!);
    const g = leido.guion;
    return {
      ok: leido.ok,
      errores: leido.errores,
      avisos: leido.avisos,
      titulo: g?.titulo,
      escenas: g?.escenas.length ?? 0,
      lineas: g ? g.escenas.reduce((s, e) => s + e.lineas.length, 0) : 0,
      personajes: g ? repartoDeVoces(g).map((r) => ({ personaje: r.personaje, lineas: r.lineas, voz: `${r.voz.motor}${r.voz.nombre ? `:${r.voz.nombre}` : ""}`, origen: r.voz.origen })) : [],
      duracionEstimadaSegundos: g ? duracionEstimada(g) : 0,
      cuadro: g ? `${g.ancho}x${g.alto}@${g.fps}` : null,
    };
  });

// ─── 3. video_pista_crear ──────────────────────────────────────────────────────

registrar("video_pista_crear",
  "De un guion a una PISTA guardada (plan de clips y tiempos, audio ESTIMADO). No sintetiza ni renderiza: planificar cuesta milisegundos y se puede iterar.",
  {
    tipo: "object",
    properties: {
      guion: { tipo: "string" }, archivo: { tipo: "string" },
      opciones: {
        tipo: "object",
        properties: {
          fps: { tipo: "number", minimo: 1, maximo: 120, description: "default 30" },
          ancho: { tipo: "number" }, alto: { tipo: "number" },
          musica: { tipo: "string", description: "ruta de música de fondo (loop)" },
          segundos_mudos: { tipo: "number", description: "duración default de escena muda (3)" },
        },
      },
    },
  },
  { guion: "# TITULO: Demo\n# ESCENA: algo\nnarrador: hola." },
  (a) => {
    const t = textoOGuion(a);
    if (!t.ok) return err(t.error!);
    const leido = parsearGuion(t.texto!);
    if (!leido.ok || !leido.guion) return err("el guion no valida", leido.errores);
    const guion: Guion = leido.guion;
    const op = (a.opciones ?? {}) as Args;
    if (op.fps) guion.fps = Number(op.fps);
    if (op.ancho) guion.ancho = Number(op.ancho);
    if (op.alto) guion.alto = Number(op.alto);

    const resueltas = escenasResueltas(guion, {}, { permitirEstimacion: true });
    if (resueltas.errores.length) return err("el guion no se pudo resolver en escenas", resueltas.errores);
    const armado = construirPista(resueltas.escenas, {
      fps: guion.fps, ancho: guion.ancho, alto: guion.alto,
      musica: op.musica ? String(op.musica) : undefined,
      segundosMudosPorDefecto: op.segundos_mudos ? Number(op.segundos_mudos) : undefined,
    });
    if (!armado.ok || !armado.pista) return err("la pista no se pudo construir", armado.errores);

    const guardado = crearYGuardar({
      titulo: guion.titulo, pista: armado.pista, guionTexto: t.texto,
      guionArchivo: typeof a.archivo === "string" ? a.archivo : undefined,
      opciones: { estimado: true, fps: guion.fps, ancho: guion.ancho, alto: guion.alto },
    });
    if (!guardado.ok) return err(guardado.error!);
    const p = armado.pista;
    return {
      ok: true,
      id: guardado.estado!.id,
      titulo: guion.titulo,
      resumen: resumenPista(p),
      clips: p.clips.map((c) => ({ id: c.id, escena: c.escena, desde: c.desde, hasta: c.hasta, frames: c.frames })),
      avisos: [...leido.avisos, ...resueltas.avisos, ...armado.avisos, "los tiempos son ESTIMADOS: video_render los reemplaza con el audio medido"],
      trabajo: carpetaTrabajo(guardado.estado!.id),
    };
  });

// ─── 4. video_pista_ver ────────────────────────────────────────────────────────

registrar("video_pista_ver",
  "Cómo está una pista guardada: vista de líneas por clip, duraciones, historial de ediciones y renders previos. `completo:true` devuelve el JSON de la pista.",
  {
    tipo: "object", required: ["id"],
    properties: { id: { tipo: "string" }, completo: { tipo: "boolean" } },
  },
  { id: "p-20251219-101500-ab12" },
  (a) => {
    const l = leerEstado(String(a.id));
    if (!l.ok) return err(l.error!);
    const e = l.estado!;
    const base: Respuesta = {
      ok: true, id: e.id, titulo: e.titulo, hash: e.hash,
      resumen: resumenPista(e.pista),
      vista: vistaModelo(e),
      audio: e.pista.tramos.filter((t) => !t.silencio).length ? "hay líneas de voz (video_render exige el wav o voz_automatica)" : "pista muda",
      operaciones: e.operaciones.map((o, i) => `${i + 1}. ${o.resumen.join("; ")} (${o.duracionAntes.toFixed(2)} → ${o.duracionDespues.toFixed(2)} s)`),
      renders: e.renders.map((r) => ({ archivo: r.archivo, verificado: r.verificado, en: r.en })),
    };
    if (a.completo === true) return { ...base, pista: e.pista };
    return base;
  });

// ─── 5. video_pista_listar ─────────────────────────────────────────────────────

registrar("video_pista_listar", "Todas las pistas guardadas en el workspace, con estado.", { tipo: "object" }, {}, () => ({
  ok: true,
  carpeta: path.join(RAIZ, ".cerebronico", "video"),
  pistas: listarEstados().map((e) => ({
    id: e.id, titulo: e.titulo, actualizado: e.actualizado,
    clips: e.pista.clips.length, duracion: Number(e.pista.duracion.toFixed(2)),
    renders: e.renders.length, verificado: e.renders.some((r) => r.verificado),
  })),
}));

// ─── 6. video_pista_ajustar ────────────────────────────────────────────────────

registrar("video_pista_ajustar",
  "Edita una pista con OPERACIONES nombradas (mover_clip, quitar_clip, reordenar, insertar_escena, recortar_silencio, cambiar_movimiento, cambiar_fuente, poner_pausa, reemplazar_linea, extender_escena, snap_a_marcas, fijar_fps). Devuelve la pista nueva; la anterior queda en el historial.",
  {
    tipo: "object", required: ["id", "operaciones"],
    properties: {
      id: { tipo: "string" },
      operaciones: { tipo: "array", items: { tipo: "object", required: ["tipo"], properties: { tipo: { tipo: "string", enum: ["quitar_clip", "mover_clip", "reordenar", "insertar_escena", "recortar_silencio", "cambiar_movimiento", "cambiar_fuente", "poner_pausa", "reemplazar_linea", "extender_escena", "snap_a_marcas", "fijar_fps"] } } }, description: "ver docs: cada tipo pide sus propios campos (clip, a, fuente, segundos...)" },
    },
  },
  { id: "p-...", "operaciones": [{ tipo: "cambiar_movimiento", clip: "clip-2", movimiento: true }] },
  async (a) => {
    const l = leerEstado(String(a.id));
    if (!l.ok) return err(l.error!);
    const e = l.estado!;
    const ops = a.operaciones as Operacion[];

    // azúcar: snap_a_marcas puede traer marcas_desde:{archivo,modo} y las calculamos
    for (const op of ops) {
      const o = op as Operacion & { marcas_desde?: { archivo: string; modo?: string } };
      if (o.tipo === "snap_a_marcas" && !(o as Args).marcas?.length && o.marcas_desde) {
        const marcas = await marcasDeArchivo(o.marcas_desde.archivo, o.marcas_desde.modo ?? "frase");
        if (!marcas.ok) return err(`no pude sacar marcas de ${o.marcas_desde.archivo}`, marcas.error);
        (o as Args).marcas = marcas.marcas;
      }
    }

    const r = aplicarOperaciones(e.pista, ops);
    if (!r.ok) return err("las operaciones no se aplicaron", { errores: r.errores, diffsAplicadosAntesDelError: r.diffs });
    const resumenHistorial = [...ops.map((o) => describirOperacion(o)), ...(r.diffs.length ? r.diffs : ["(sin cambios materiales)"])];
    const nuevo = registrarEdicion(e, new Date(), r.pista!, resumenHistorial);
    const g = guardarEstado(nuevo);
    if (!g.ok) return err(g.error!);
    return {
      ok: true, id: e.id,
      resumen: resumenPista(nuevo.pista),
      diffs: r.diffs, avisos: r.avisos,
      duracion: nuevo.pista.duracion,
      vista: vistaModelo(nuevo),
    };
  });

async function marcasDeArchivo(archivo: string, modo: string): Promise<{ ok: boolean; marcas?: Marca[]; error?: string }> {
  if (!existsSync(archivo)) return { ok: false, error: `no existe ${archivo}` };
  const dur = duracionDe(archivo);
  if (!(dur > 0)) return { ok: false, error: `${archivo} no tiene duración medible` };
  const det = correr("ffmpeg", ["-hide_banner", "-nostats", "-i", archivo, "-af", "silencedetect=noise=-30dB:d=0.25", "-f", "null", "-"], 300_000);
  const silencios = parsearSilencios(det.error + det.salida);
  if (modo === "golpes") return { ok: true, marcas: grillaDeGolpes(120, dur) };
  return { ok: true, marcas: marcasDeFrase(silencios) };
}

// ─── 7. video_pista_borrar ─────────────────────────────────────────────────────

registrar("video_pista_borrar",
  "Borra una pista guardada. destructivo: pide confirmar:'si'. Con borrar_trabajo también la carpeta de materiales.",
  { tipo: "object", required: ["id", "confirmar"], properties: { id: { tipo: "string" }, confirmar: { tipo: "string", enum: ["si"] }, borrar_trabajo: { tipo: "boolean" } } },
  { id: "p-...", confirmar: "si" },
  (a) => {
    if (a.confirmar !== "si") return err("confirmar tiene que ser la cadena «si»: no borro a medias.");
    const b = borrarEstado(String(a.id));
    if (!b.ok) return err(b.error!);
    if (a.borrar_trabajo === true) {
      try { writeFileSync(path.join(carpetaTrabajo(String(a.id)), ".borrado"), "", "utf8"); } catch { /* la carpeta la limpia el usuario si quiere */ }
    }
    return { ok: true, borrado: a.id, nota: "los wavs/imágenes de trabajo quedan en la carpeta de trabajo; borrala si querés espacio" };
  });

// ─── 8. audio_marcas ───────────────────────────────────────────────────────────

registrar("audio_marcas",
  "Los instantes que importan de un audio: cortes de frase (silencios reales) o grilla de golpes por BPM. Salida: lista de marcas + resumen, para snap_a_marcas o para cortar en ideas.",
  {
    tipo: "object", required: ["archivo"],
    properties: {
      archivo: { tipo: "string" },
      modo: { tipo: "string", enum: ["frase", "silencios", "golpes", "todas"], description: "default frase" },
      bpm: { tipo: "number", minimo: 30, maximo: 240, description: "para golpes (grilla declarada, no detectada)" },
      min_pausa: { tipo: "number", minimo: 0.05, maximo: 5, description: "umbral de pausa que corta frase, default 0.25 s" },
      cada: { tipo: "number", minimo: 1, maximo: 16, description: "un corte cada N negras (golpes)" },
    },
  },
  { archivo: "musica.mp3", modo: "golpes", bpm: 120 },
  (a) => {
    const archivo = String(a.archivo);
    if (!existsSync(archivo)) return err(`no existe el archivo: ${archivo}`);
    const dur = duracionDe(archivo);
    if (!(dur > 0)) return err(`no le encuentro duración a ${archivo} (¿es audio?)`);
    const modo = String(a.modo ?? "frase");
    const det = correr("ffmpeg", ["-hide_banner", "-nostats", "-i", archivo, "-af", `silencedetect=noise=-30dB:d=${Math.max(0.05, Number(a.min_pausa ?? 0.25) * 0.8)}`, "-f", "null", "-"], 600_000);
    const silencios = parsearSilencios(det.error + det.salida);
    const marcas: Marca[] = [];
    if (modo === "frase" || modo === "todas") marcas.push(...marcasDeFrase(silencios, { minPausa: Number(a.min_pausa ?? 0.25) }));
    if (modo === "silencios" || modo === "todas") marcas.push(...silencios.map((s) => ({ t: Number(s.desde.toFixed(3)), tipo: "silencio" as const })));
    if (modo === "golpes" || modo === "todas") {
      const bpm = Number(a.bpm ?? 0);
      if (!(bpm > 0)) return err("modo golpes necesita bpm (la grilla se declara, no se adivina; detección automática es R21.3)");
      marcas.push(...grillaDeGolpes(bpm, dur, { cada: a.cada ? Number(a.cada) : undefined }));
    }
    return { ok: true, archivo, duracion: Number(dur.toFixed(3)), modo, marcas, resumen: resumenMarcas(marcas) };
  });

// ─── 9. audio_medir ───────────────────────────────────────────────────────────

registrar("audio_medir",
  "Mide un archivo de audio o video: duración, LUFS integrado, true peak, rango, pico y veredicto contra objetivo de plataforma. Todo medido, nada declarado.",
  {
    tipo: "object", required: ["archivo"],
    properties: { archivo: { tipo: "string" }, objetivo_lufs: { tipo: "number", minimo: -30, maximo: 0, description: "default -14 (YouTube); podcast -16" } },
  },
  { archivo: "salidas/pan.mp4" },
  (a) => {
    const archivo = String(a.archivo);
    if (!existsSync(archivo)) return err(`no existe ${archivo}`);
    const dur = duracionDe(archivo);
    if (!(dur > 0)) return err(`${archivo} no tiene duración medible`);
    const m = argumentosMediciones(archivo);
    const eb = correr("ffmpeg", m.ebur128, 600_000);
    const vd = correr("ffmpeg", m.volumedetect, 300_000);
    const loudness = parsearEbur128(eb.error + eb.salida);
    const volumen = parsearVolumedetect(vd.error + vd.salida);
    const medida: MedidaCompleta = { duracion: dur, loudness, volumen };
    const chequeos = veredictoAudio(medida, { objetivoI: a.objetivo_lufs !== undefined ? Number(a.objetivo_lufs) : undefined });
    // `ok` = la medición se pudo hacer; `pasaObjetivo` = el audio cumple la norma.
    return { ok: true, pasaObjetivo: todoVerde(chequeos), duracion: Number(dur.toFixed(3)), lufs: loudness.integradoLufs, lraLu: loudness.rangoLu, truePeakDb: loudness.picoVerdaderoDb, picoDb: volumen.picoDb, mediaDb: volumen.mediaDb, chequeos, resumen: resumenVerificacion(chequeos) };
  });

// ─── 10. audio_procesar ────────────────────────────────────────────────────────

registrar("audio_procesar",
  "Aplica una cadena de efectos de audio a un archivo: filtra, ecualiza, comprime, cambia tono (sin tocar la duración) o velocidad (declarando el cambio). Devuelve el archivo nuevo medido antes/después.",
  {
    tipo: "object", required: ["archivo"],
    properties: {
      archivo: { tipo: "string" },
      salida: { tipo: "string", description: "default: mismo nombre + .fx.wav bajo ./salidas/" },
      fx: { tipo: "object", description: "cadena: altaPasada, bajaPasada, ecualizacion[], compresor{umbralDb,ratio}, puerta{umbralDb}, eco{retardosMs[]}, reverberacion 0..1, tono ±12 semitonos, velocidad 0.5..4, gananciaDb, radio, normalizacion{iLufs}, fundidoEntrada, fundidoSalida" },
    },
  },
  { archivo: "voz.wav", fx: { altaPasada: 90, compresor: { umbralDb: -18, ratio: 4 }, normalizacion: { iLufs: -16 } } },
  (a) => {
    const archivo = String(a.archivo);
    if (!existsSync(archivo)) return err(`no existe ${archivo}`);
    const durAntes = duracionDe(archivo);
    if (!(durAntes > 0)) return err(`${archivo} no es un audio medible`);
    const cadena = cadenaAudioFx((a.fx ?? {}) as OpcionesAudioFx, durAntes);
    if (!cadena.ok) return err("la cadena de audio no es válida", cadena.errores);
    if (!cadena.filtros.length) return err("cadena vacía: no pediste ningún efecto");
    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", `${path.basename(archivo, path.extname(archivo))}.fx.wav`)));
    if (!rEsc.ok) return err(rEsc.error!);
    const salida = rEsc.ruta!;
    asegurarDir(path.dirname(salida));
    const r = correr("ffmpeg", ["-y", "-hide_banner", "-loglevel", "warning", "-i", archivo, "-af", cadena.filtros.join(","), salida], 600_000);
    if (!r.ok) return err("ffmpeg falló aplicando la cadena", r.error.split(/\r?\n/).slice(-6).join(" · "));
    const durDespues = duracionDe(salida);
    const esperado = durAntes * cadena.duracionRelativa;
    const tolerancia = Math.max(0.15, durAntes * 0.03);
    return {
      ok: cerca(durDespues, esperado, tolerancia),
      salida, duracionAntes: Number(durAntes.toFixed(3)), duracionDespues: Number(durDespues.toFixed(3)),
      duracionEsperada: Number(esperado.toFixed(3)),
      cadena: cadena.filtros, avisos: cadena.avisos,
      ...(cerca(durDespues, esperado, tolerancia) ? {} : { error: `la duración salió ${durDespues.toFixed(2)} y se esperaba ${esperado.toFixed(2)}: la cadena cambió el tiempo de otro modo` }),
    };
  });

// ─── 11. audio_extraer / audio_unir ────────────────────────────────────────────

registrar("audio_extraer",
  "Saca el audio de un video (wav para medir/editar, mp3 para entregar).",
  {
    tipo: "object", required: ["video"],
    properties: { video: { tipo: "string" }, salida: { tipo: "string" }, formato: { tipo: "string", enum: ["wav", "mp3"], description: "default wav" } },
  },
  { video: "salidas/pan.mp4" },
  (a) => {
    const video = String(a.video);
    if (!existsSync(video)) return err(`no existe ${video}`);
    const fmt = String(a.formato ?? "wav");
    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", `${path.basename(video, path.extname(video))}.${fmt}`)));
    if (!rEsc.ok) return err(rEsc.error!);
    asegurarDir(path.dirname(rEsc.ruta!));
    const codec = fmt === "wav" ? ["-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2"] : ["-c:a", "libmp3lame", "-b:a", "192k"];
    const r = correr("ffmpeg", ["-y", "-hide_banner", "-loglevel", "warning", "-i", video, "-vn", ...codec, rEsc.ruta!], 300_000);
    if (!r.ok) return err("no pude extraer el audio", r.error.split(/\r?\n/).slice(-4).join(" · "));
    const d = duracionDe(rEsc.ruta!);
    if (!(d > 0.05)) return err("el audio extraído no dura nada: el video no tiene audio");
    return { ok: true, salida: rEsc.ruta, duracion: Number(d.toFixed(3)) };
  });

// ─── 12. voz_sintetizar / voces_listar ────────────────────────────────────────

registrar("voz_sintetizar",
  "Sintetiza UN texto con UNA voz y devuelve el wav con duración MEDIDA. SAPI (Windows, gratis, offline) o Gemini (necesita CerebroNico arriba y GEMINI_API_KEY).",
  {
    tipo: "object", required: ["texto"],
    properties: {
      texto: { tipo: "string" },
      motor: { tipo: "string", enum: ["sapi", "gemini"], description: "default sapi en Windows, gemini si hay clave" },
      voz: { tipo: "string", description: "nombre SAPI o id Gemini (Kore, Puck…)" },
      velocidad: { tipo: "number", minimo: -10, maximo: 10 },
      tono: { tipo: "number", minimo: -50, maximo: 50 },
      salida: { tipo: "string" },
    },
  },
  { texto: "Buenas noches.", voz: "Microsoft Sabina Desktop" },
  async (a) => {
    const motor: MotorVoz = (a.motor as MotorVoz) ?? (esWindows() ? "sapi" : process.env.GEMINI_API_KEY ? "gemini" : "sapi");
    if (motor !== "sapi" && motor !== "gemini") return err("voz_sintetizar: motor tiene que ser sapi o gemini");
    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", "voz", `voz-${Date.now()}.wav`)));
    if (!rEsc.ok) return err(rEsc.error!);
    asegurarDir(path.dirname(rEsc.ruta!));
    const item = {
      clave: "voz-libre", escena: "-", personaje: "voz", texto: String(a.texto),
      voz: { motor, nombre: a.voz ? String(a.voz) : motor === "gemini" ? "Kore" : "Microsoft Sabina Desktop", velocidad: a.velocidad as number | undefined, tono: a.tono as number | undefined, origen: "defecto" as const },
      ruta: rEsc.ruta!,
    };
    if (motor === "gemini") {
      const r = await sintetizarGemini(item, rEsc.ruta!);
      if (!r.ok) return err(`Gemini TTS: ${r.motivo}`, "¿está CerebroNico arriba en 127.0.0.1:5000 y GEMINI_API_KEY definida?");
    } else {
      if (!esWindows()) return err("SAPI es de Windows: en este sistema usá motor:gemini (o corré en Windows)");
      const instaladas = listarVocesSapi();
      if (!instaladas.length) return err("no pude listar voces de SAPI en este Windows (¿paquete de idioma?)");
      const pedida = item.voz.nombre ?? instaladas[0];
      const elegida = elegirVozInstalada(String(pedida), instaladas);
      const r = sintetizarSapi(item, rEsc.ruta!, elegida.voz);
      if (!r.ok) return err(`SAPI: ${r.motivo}`);
      if (!elegida.exacta) return { ok: true, salida: rEsc.ruta, duracion: Number(duracionDe(rEsc.ruta!).toFixed(3)), aviso: `la voz pedida no está instalada: usé «${elegida.voz}»` };
    }
    return { ok: true, salida: rEsc.ruta, duracion: Number(duracionDe(rEsc.ruta!).toFixed(3)), motor };
  });

registrar("voces_listar", "Las voces de Windows (SAPI) realmente instaladas. En no-Windows dice qué usar.", { tipo: "object" }, {}, () => {
  if (!esWindows()) return { ok: true, windows: false, voces: [], nota: "este sistema no es Windows: para TTS usá voz_sintetizar motor:gemini o la herramienta `archivo` con wavs grabados" };
  const voces = listarVocesSapi();
  return { ok: voces.length > 0, windows: true, voces, ...(voces.length ? {} : { error: "Windows no reporta voces: instalá el paquete de voz (Configuración → Hora e idioma → Voz)" }) };
});

// ─── 13. imagen_obtener ────────────────────────────────────────────────────────

registrar("imagen_obtener",
  "Consigue una imagen para una escena: la genera (pollinations, sin clave, con seed estable) o copia/toma un archivo tuyo, y la VALIDA como imagen legible. Cachea: la misma escena no se paga dos veces.",
  {
    tipo: "object",
    required: [],
    properties: {
      prompt: { tipo: "string", description: "para generar" },
      archivo: { tipo: "string", description: "o para usar un archivo propio" },
      salida: { tipo: "string", description: "default ./salidas/imagenes/<nombre o hash>.png" },
      ancho: { tipo: "number", minimo: 128, maximo: 4096 }, alto: { tipo: "number", minimo: 128, maximo: 4096 },
      seed: { tipo: "number", description: "misma seed → misma imagen al reintentar" },
    },
  },
  { prompt: "mesa de madera con harina, luz de tarde", ancho: 1920, alto: 1080, seed: 42 },
  async (a) => {
    if (!a.prompt && !a.archivo) return err("imagen_obtener necesita `prompt` (generar) o `archivo` (propio)");
    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", "imagenes", a.prompt ? `gen-${Math.abs(hashRapido(String(a.prompt)))}.png` : path.basename(String(a.archivo)))));
    if (!rEsc.ok) return err(rEsc.error!);
    asegurarDir(path.dirname(rEsc.ruta!));
    if (a.archivo) {
      if (!existsSync(String(a.archivo))) return err(`el archivo no existe: ${a.archivo}`);
      if (!existsSync(rEsc.ruta!)) copyFileSync(String(a.archivo), rEsc.ruta!);
      const dim = dimensionesDe(rEsc.ruta!);
      if (!dim) return err(`el archivo copiado no se puede leer como imagen: ${rEsc.ruta}`);
      return { ok: true, origen: "propio", salida: rEsc.ruta, ancho: dim.ancho, alto: dim.alto };
    }
    if (existsSync(rEsc.ruta!)) {
      const dim = dimensionesDe(rEsc.ruta!);
      if (dim) return { ok: true, origen: "caché", salida: rEsc.ruta, ancho: dim.ancho, alto: dim.alto };
    }
    const r = await bajarImagen(String(a.prompt), rEsc.ruta!, Number(a.ancho ?? 1024), Number(a.alto ?? 576), Number(a.seed ?? hashRapido(String(a.prompt)) & 0xffff));
    if (!r.ok) return err(`no pude generar la imagen: ${r.motivo}`, "revisá la red o probá con `archivo` propio");
    const dim = dimensionesDe(rEsc.ruta!);
    return { ok: true, origen: "generada", salida: rEsc.ruta, ancho: dim?.ancho, alto: dim?.alto };
  });

function hashRapido(s: string): number {
  let h = 0;
  for (const ch of s) { h = (h * 31 + (ch.codePointAt(0) ?? 0)) | 0; }
  return h;
}

// ─── 14. video_render (la herramienta grande) ─────────────────────────────────

registrar("video_render",
  "Renderiza una pista guardada a MP4 VERIFICADO: baja/valda imágenes, sintetiza lo que falte (voz_automatica), reajusta la pista al audio medido, aplica transiciones pagadas con silencio, sfx, música con ducking, efectos y subtítulos; al final ffprobe manda: verificado o HAY FALLAS, nunca 'parece que anda'. Caché idempotente: misma pista + mismas opciones no vuelve a gastar CPU.",
  {
    tipo: "object", required: ["pista_id"],
    properties: {
      pista_id: { tipo: "string" },
      salida: { tipo: "string", description: "default ./salidas/video-<id>.mp4" },
      calidad: { tipo: "string", enum: ["final", "proxy"], description: "proxy = 854x480 crf28, para iterar" },
      formato: { tipo: "string", enum: FORMATOS.map((f) => f.id), description: "reencuadra al formato del destino (crop centro)" },
      voz_automatica: { tipo: "boolean", description: "default true: sintetiza las líneas que no tengan wav" },
      motor_voz: { tipo: "string", enum: ["sapi", "gemini"] },
      audio_dir: { tipo: "string", description: "carpeta con wavs por clave de línea (e01-l01.wav)" },
      transicion: { tipo: "object", properties: { nombre: { tipo: "string" }, duracion: { tipo: "number", minimo: 0.03, maximo: 3 }, modo: { tipo: "string", enum: ["auto", "estricto"] }, fronteras: { tipo: "array" } } },
      musica: { tipo: "object", properties: { archivo: { tipo: "string" }, volumen: { tipo: "number", minimo: 0, maximo: 1 }, ducking: { tipo: "object" } } },
      sfx: { tipo: "array", items: { tipo: "object", required: ["archivo", "desde"], properties: { archivo: { tipo: "string" }, desde: { tipo: "number" }, gananciaDb: { tipo: "number" } } } },
      efectos: { tipo: "object", description: "fundidoEntrada/fundidoSalida, brillo/contraste/saturacion/gamma, vineta, recuadro{grosor,color}, marcaDeAgua{archivo|texto,fuente,posicion,opacidad,tamano}" },
      subtitulos: { tipo: "object", properties: { modo: { tipo: "string", enum: ["quemar", "mux", "no"] }, estilo: { tipo: "object", description: "{tamano,color,fuente,contorno,margenVertical,alineacion} → quema con ASS" } } },
      sin_movimiento: { tipo: "boolean" },
      forzar: { tipo: "boolean", description: "ignora el caché" },
    },
  },
  { pista_id: "p-…", calidad: "proxy", transicion: { nombre: "fade", duracion: 0.4 } },
  async (a) => {
    const l = leerEstado(String(a.pista_id));
    if (!l.ok) return err(l.error!);
    const e = l.estado!;
    const t0 = Date.now();

    // 0. opciones canónicas para el caché
    const opcionesCache = {
      salida: a.salida ?? null, calidad: a.calidad ?? "final", formato: a.formato ?? null,
      motor_voz: a.motor_voz ?? null, voz_automatica: a.voz_automatica !== false,
      transicion: a.transicion ?? null, musica: a.musica ?? null, sfx: a.sfx ?? [],
      efectos: a.efectos ?? null, subtitulos: a.subtitulos ?? null, sin_movimiento: a.sin_movimiento ?? false,
    };
    const clave = claveCacheRender(e.hash, opcionesCache);
    const previo = e.renders.find((r) => r.claveCache === clave);
    if (previo && a.forzar !== true && existsSync(previo.archivo)) {
      return { ok: true, cacheado: true, salida: previo.archivo, verificado: previo.verificado, duracionReal: previo.duracionReal, nota: "misma pista + mismas opciones: no vuelvo a renderizar (--forzar para ignorar)" };
    }

    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", `video-${e.id}.mp4`)));
    if (!rEsc.ok) return err(rEsc.error!);
    const salida = rEsc.ruta!;
    asegurarDir(path.dirname(salida));
    const trabajo = carpetaTrabajo(e.id);

    // 1. formato/fps: reencuadrar no toca el tiempo; cambiar fps sí (requantiza)
    let pista: Pista = e.pista;
    const avisos: string[] = [];
    if (a.formato) {
      const f = buscarFormato(String(a.formato));
      if (!f) return err(`formato desconocido: ${a.formato}`);
      const ok = chequearDuracion(pista.duracion, f);
      if (!ok.entra) return err(`la pista no entra en ${f.nombre}: ${ok.aviso}`);
      if (ok.aviso) avisos.push(ok.aviso);
      if (pista.ancho !== f.ancho || pista.alto !== f.alto) {
        pista = { ...pista, ancho: f.ancho, alto: f.alto };
        avisos.push(`cuadro forzado a ${f.ancho}x${f.alto} (${f.nombre}): el render recorta al centro (crop)`);
      }
      if (pista.fps !== f.fps) {
        const rr = aplicarOperaciones(pista, [{ tipo: "fijar_fps", fps: f.fps }]);
        if (!rr.ok) return err("no pude requantizar el fps", rr.errores);
        pista = rr.pista!;
      }
    }

    // 2. materiales por clip
    const medios: MedioRender[] = [];
    for (const clip of pista.clips) {
      if (clip.fuente.modo === "subida") {
        const ruta = path.resolve(RAIZ, clip.fuente.ruta ?? "");
        if (!existsSync(ruta)) return err(`la escena «${clip.escena}» apunta a un archivo que no existe: ${ruta}`);
        medios.push({ escena: clip.escena, ruta, tipo: clip.fuente.tipo, duracionFuente: clip.fuente.tipo === "video" ? duracionDe(ruta) : null });
        continue;
      }
      const destino = path.join(trabajo, `${clip.escena}.png`);
      if (!existsSync(destino) || !dimensionesDe(destino)) {
        const r = await bajarImagen(clip.fuente.prompt ?? "", destino, pista.ancho, pista.alto, clip.fuente.seed ?? hashRapido(clip.escena) & 0xffff);
        if (!r.ok) return err(`no pude conseguir la imagen de «${clip.escena}»: ${r.motivo}`);
      }
      medios.push({ escena: clip.escena, ruta: destino, tipo: "imagen", duracionFuente: null });
    }

    // 3. audio: wavs existentes + voz_automatica; la MEDIDA manda sobre la pista
    const wavs: Record<string, string> = {};
    const faltantes = pista.tramos.filter((t) => !t.silencio && !existsSync(path.join(trabajo, `${t.clave}.wav`)));
    if (a.audio_dir) {
      for (const t of pista.tramos) {
        if (t.silencio) continue;
        const candidato = path.resolve(RAIZ, String(a.audio_dir), `${t.clave}.wav`);
        if (existsSync(candidato) && duracionDe(candidato) > 0.05) wavs[t.clave] = candidato;
      }
    }
    for (const t of pista.tramos) {
      if (t.silencio || wavs[t.clave]) continue;
      const local = path.join(trabajo, `${t.clave}.wav`);
      if (existsSync(local) && duracionDe(local) > 0.05) wavs[t.clave] = local;
    }
    if (faltantes.length && a.voz_automatica !== false && e.guionTexto) {
      const leido = parsearGuion(e.guionTexto);
      if (leido.ok && leido.guion) {
        const motor = (a.motor_voz as "sapi" | "gemini") ?? (esWindows() ? "sapi" : "gemini");
        const plan = planDeSintesis(leido.guion, { motor, carpeta: trabajo, defecto: motor === "gemini" ? { motor: "gemini", nombre: "Kore" } : undefined, separador: path.sep });
        if (!plan.ok) return err("el plan de voces del guion no cierra", plan.errores);
        const sint = await sintetizarGuionCompleto(leido.guion, plan.items, trabajo, motor);
        avisos.push(...sint.avisos);
        if (!sint.ok) return err(`voz automática: ${sint.errores.length} línea(s) sin audio`, sint.errores.slice(0, 6));
        avisos.push(`voz ${motor}: ${sint.sintetizadas} sintetizada(s), ${sint.desdeCache} cacheada(s)`);
        for (const t of pista.tramos) {
          if (t.silencio || wavs[t.clave]) continue;
          const local = path.join(trabajo, `${t.clave}.wav`);
          if (existsSync(local)) wavs[t.clave] = local;
        }
      }
    }
    const sinAudio = pista.tramos.filter((t) => !t.silencio && !wavs[t.clave]);
    if (sinAudio.length) {
      return err(`faltan ${sinAudio.length} wav(s) de voz y la voz automática no los resolvió`, {
        tramos: sinAudio.map((t) => t.clave),
        hint: "usá voz_automatica:true con el guion cargado, o audio_dir con los wavs por clave, o video_pista_ajustar→reemplazar_linea",
      });
    }

    // reajuste: cada tramo con wav medido que difiera de la pista (>=1 frame) se actualiza
    const ops: Operacion[] = [];
    for (const t of pista.tramos) {
      if (t.silencio || !wavs[t.clave]) continue;
      const medida = duracionDe(wavs[t.clave]);
      const esperado = Math.max(1, Math.round(medida * pista.fps));
      if (esperado !== t.frames) ops.push({ tipo: "reemplazar_linea", clip: clipDeTramo(pista, t.clave) ?? "clip-1", clave: t.clave, segundos: Number((esperado / pista.fps).toFixed(6)) });
    }
    if (ops.length) {
      const rr = aplicarOperaciones(pista, ops);
      if (!rr.ok) return err("el reajuste automático por audio medido falló", rr.errores);
      pista = rr.pista!;
      avisos.push(`pista reajustada a la duración MEDIDA de ${ops.length} línea(s) (los tiempos estimados no se renderizan)`);
      e.pista = pista;
      e.hash = hashPista(pista);
      e.operaciones.push({ en: ahoraIso(), resumen: [`reajuste automático por audio medido (${ops.length})`], duracionAntes: e.operaciones.length ? e.operaciones[e.operaciones.length - 1].duracionDespues : pista.duracion, duracionDespues: pista.duracion });
      e.actualizado = ahoraIso();
      const g = guardarEstado(e);
      if (!g.ok) return err(g.error!);
    }

    // 4. subtítulos (mismos tiempos de la pista)
    const subOp = (a.subtitulos ?? {}) as { modo?: string; estilo?: EstiloAss };
    const modoSubs = subOp.modo ?? "quemar";
    let rutaSubs: string | undefined;
    if (modoSubs !== "no") {
      const cues: Cue[] = pista.subtitulos.map((s, i) => ({ n: i + 1, desde: s.desde, hasta: s.hasta, texto: s.texto }));
      if (subOp.estilo || modoSubs === "quemar") {
        const estilo: EstiloAss = subOp.estilo ?? {};
        if (!estilo.tamano) estilo.tamano = fuenteSubtitulo(pista.alto, pista.alto > pista.ancho ? 1.6 : 1);
        if (pista.alto > pista.ancho && !estilo.margenVertical) estilo.margenVertical = Math.round(pista.alto * 0.18);
        if (pista.alto > pista.ancho && !estilo.alineacion) estilo.alineacion = 8;
        rutaSubs = path.join(trabajo, "subtitulos.ass");
        writeFileSync(rutaSubs, aAss(reenvolver(fusionarCercanas(cues), 40, 3), { ancho: pista.ancho, alto: pista.alto }, estilo), "utf8");
      }
      if (!subOp.estilo && modoSubs === "quemar") {
        rutaSubs = path.join(trabajo, "subtitulos.srt");
        writeFileSync(rutaSubs, escribirSrt(cues), "utf8");
      }
      if (modoSubs === "mux") {
        rutaSubs = path.join(trabajo, "subtitulos.srt");
        writeFileSync(rutaSubs, escribirSrt(cues), "utf8");
      }
    }

    // 5. plan de transiciones (paga con silencio o no se aplica)
    let plan = null as ReturnType<typeof planificarTransiciones> | null;
    if (a.transicion) {
      plan = planificarTransiciones(pista, {
        nombre: String((a.transicion as Args).nombre ?? "fade"),
        duracion: Number((a.transicion as Args).duracion ?? 0.5),
        modo: ((a.transicion as Args).modo as "auto" | "estricto") ?? "auto",
        fronteras: (a.transicion as Args).fronteras as number[] | undefined,
      });
      if (!plan.ok) return err("el plan de transiciones no cierra", plan.errores);
      if (!plan.aplicadas.length) avisos.push(`transición ${plan.nombre}: ${resumenTransiciones(plan)}`);
    }

    // 6. render
    const sfxRutas: SfxRender[] | undefined = (a.sfx as Array<{ archivo: string; desde: number; gananciaDb?: number }> | undefined)?.map((s) => ({
      ruta: path.resolve(RAIZ, String(s.archivo)), desde: Number(s.desde), gananciaDb: s.gananciaDb !== undefined ? Number(s.gananciaDb) : undefined,
    }));
    for (const s of sfxRutas ?? []) if (!existsSync(s.ruta)) return err(`el sfx pedido no existe: ${s.ruta}`);
    if (a.musica && !existsSync(String((a.musica as Args).archivo))) return err(`la música pedida no existe: ${(a.musica as Args).archivo}`);
    const efectosResueltos = a.efectos ? (JSON.parse(JSON.stringify(a.efectos)) as EfectosVideo & { marcaDeAgua?: { archivo?: string } }) : undefined;
    if (efectosResueltos?.marcaDeAgua?.archivo) {
      const logo = path.resolve(RAIZ, String(efectosResueltos.marcaDeAgua.archivo));
      if (!existsSync(logo)) return err(`el logo de la marca de agua no existe: ${logo}`);
      efectosResueltos.marcaDeAgua.archivo = logo;
    }
    const buildOpts = (sinMovimiento: boolean) => ({
      salida,
      medios,
      wavs,
      calidad: (a.calidad as "final" | "proxy") ?? "final" as "final" | "proxy",
      musica: a.musica ? String((a.musica as Args).archivo) : undefined,
      volumenMusica: a.musica && (a.musica as Args).volumen !== undefined ? Number((a.musica as Args).volumen) : undefined,
      ducking: a.musica ? ((a.musica as Args).ducking as Args) : undefined,
      subtitulos: (modoSubs === "no" || !rutaSubs ? { modo: "no" } : modoSubs === "mux" ? { modo: "mux", ruta: rutaSubs } : { modo: "quemar", ruta: rutaSubs }) as { modo: "quemar" | "mux" | "no"; ruta?: string },
      sinMovimiento,
      transiciones: plan ?? undefined,
      sfx: sfxRutas,
      efectos: efectosResueltos,
      encimados: a.encimados as EncimadoRender[] | undefined,
    });
    const cmd = comandoRender(pista, buildOpts(a.sin_movimiento === true));
    if (!cmd.ok) return err("el render no se pudo armar", cmd.errores);
    if (tieneShortest(cmd.argumentos)) return err("defecto -shortest detectado antes de ejecutar: abortado");
    escribirInforme(path.join(trabajo, "render.sh.txt"), [lineaRender(cmd.argumentos)]);

    const runFfmpeg = (sinMov: boolean) => {
      const c = sinMov ? comandoRender(pista, buildOpts(true)) : cmd;
      return { c, r: correr("ffmpeg", ["-hide_banner", "-loglevel", "warning", ...c.argumentos], 3_600_000) };
    };

    let intento = runFfmpeg(false);
    if (!intento.r.ok && /zoompan|Error reinitializing|Invalid argument/i.test(intento.r.error) && pista.clips.some((c) => c.movimiento)) {
      avisos.push("el movimiento (zoompan) falló en este ffmpeg: reintenté sin movimiento.");
      intento = runFfmpeg(true);
    }
    if (!intento.r.ok) return err("ffmpeg falló renderizando", intento.r.error.trim().split(/\r?\n/).slice(-10).join(" · "));

    // 7. verificación con ffprobe manda
    const info = realDe(salida);
    if (!info.ok || !info.real) return err("no pude leer el MP4 resultante", info.error);
    const esperadoAudio = pista.tramos.some((t) => !t.silencio) || Boolean(a.musica) || Boolean((a.sfx as SfxRender[] | undefined)?.length);
    // Se verifica contra el cuadro QUE PIDIÓ EL PRESET (proxy es 854x480 a
    // propósito; R21 comparaba contra la pista y marcaba una falsa FALLA).
    const cuadroEsperado = PRESETS[(a.calidad as "final" | "proxy") ?? "final"].escala(pista);
    const chequeos = verificarSalida({ duracion: cmd.duracion, ancho: cuadroEsperado.ancho, alto: cuadroEsperado.alto, fps: pista.fps, tieneAudio: esperadoAudio }, info.real);
    const verificado = todoVerde(chequeos);

    // previews: hoja de contacto + onda
    const tiempos = planHojaDeContacto(pista.clips, 12);
    const frames: string[] = [];
    tiempos.forEach((t, i) => {
      const f = path.join(trabajo, `frame-${String(i + 1).padStart(2, "0")}.png`);
      if (correr("ffmpeg", argumentosFrame(salida, t, f), 60_000).ok && existsSync(f)) frames.push(f);
    });
    let hojaContacto: string | null = null;
    if (frames.length) {
      const hoja = path.join(trabajo, "hoja-de-contacto.png");
      const columnas = Math.min(4, frames.length);
      const filas = Math.ceil(frames.length / columnas);
      const r = correr("ffmpeg", ["-y", "-framerate", "1", "-i", path.join(trabajo, "frame-%02d.png"), "-vf", `scale=480:-1,tile=${columnas}x${filas}:padding=8:color=#101010`, "-frames:v", "1", hoja], 120_000);
      hojaContacto = r.ok && existsSync(hoja) ? hoja : null;
    }
    const onda = path.join(trabajo, "onda.png");
    const ondaOk = correr("ffmpeg", argumentosWaveform(salida, onda), 120_000).ok && existsSync(onda);

    e.renders.push({ claveCache: clave, archivo: salida, en: ahoraIso(), verificado, duracionReal: info.real.duracion });
    const g = guardarEstado(e);
    if (!g.ok) avisos.push(`render hecho pero el estado no se actualizó: ${g.error}`);

    const ms = Date.now() - t0;
    const informe = [
      `# Informe del render — ${e.titulo} (${e.id})`,
      "",
      `- **Salida:** ${salida}`,
      `- **Duración:** ${info.real.duracion.toFixed(3)} s (esperada ${cmd.duracion.toFixed(3)} s)`,
      `- **Cuadro:** ${info.real.ancho}x${info.real.alto} · ${info.real.codecVideo} · ${info.real.codecAudio} · ${info.real.bitrateKbps} kb/s`,
      `- **Veredicto:** ${verificado ? "VERIFICADO" : "HAY FALLAS"}`,
      `- **Pared:** ${(ms / 1000).toFixed(1)} s`,
      "",
      "## Comprobaciones",
      "",
      ...chequeos.map((c) => `- ${c.ok ? "OK" : "FALLA"} · **${c.nombre}**: ${c.detalle}`),
      "",
      ...(plan ? [`## Transiciones: ${resumenTransiciones(plan)}`, ...plan.omitidas.map((o) => `- corte duro en frontera ${o.frontera + 1}: ${o.motivo}`), ""] : []),
      ...(avisos.length ? ["## Avisos", "", ...avisos.map((x) => `- ${x}`), ""] : []),
      "## Línea de render (reproducible a mano)",
      "",
      "```",
      lineaRender(intento.c.argumentos),
      "```",
    ].join("\n");
    const rutaInforme = path.join(path.dirname(salida), `INFORME-VIDEO-${e.id}.md`);
    escribirInforme(rutaInforme, [informe]);

    return {
      ok: verificado,
      salido: verificado,
      salida,
      verificado,
      duracionEsperada: Number(cmd.duracion.toFixed(3)),
      duracionReal: Number(info.real.duracion.toFixed(3)),
      cuadros: `${info.real.ancho}x${info.real.alto}@${info.real.fps.toFixed(2)}`,
      chequeos,
      resumen: resumenVerificacion(chequeos),
      transiciones: plan ? { resumen: resumenTransiciones(plan), omitidas: plan.omitidas } : undefined,
      avisos,
      informe: rutaInforme,
      hojaDeContacto: hojaContacto,
      onda: ondaOk ? onda : null,
      subtitulos: rutaSubs ?? null,
      segundosPared: Number((ms / 1000).toFixed(1)),
      claveCache: clave.slice(0, 12),
      ...(verificado ? {} : { error: "HAY FALLAS: mirá los chequeos" }),
    };
  });

function clipDeTramo(pista: Pista, clave: string): string | null {
  let acum = 0;
  let tIdx = 0;
  for (const clip of pista.clips) {
    let faltan = clip.frames;
    while (faltan > 0 && tIdx < pista.tramos.length) {
      if (pista.tramos[tIdx].clave === clave) return clip.id;
      faltan -= pista.tramos[tIdx].frames;
      tIdx += 1;
    }
    acum += clip.frames;
  }
  void acum;
  return null;
}

// ─── 15. video_verificar ─────────────────────────────────────────────────────

registrar("video_verificar",
  "Mide un MP4 (o compara contra una pista guardada) con ffprobe: duración, cuadro, fps, pistas, y —si se pasó la pista— veredicto ±1,5 frames. Verde leído, no declarado.",
  {
    tipo: "object", required: ["archivo"],
    properties: { archivo: { tipo: "string" }, pista_id: { tipo: "string", description: "contra qué pista se verifica (si no, chequeo estructural)" }, medir_audio: { tipo: "boolean", description: "agrega loudness/veredicto (ebur128, lento)" } },
  },
  { archivo: "salidas/video-p-….mp4", pista_id: "p-…" },
  (a) => {
    const archivo = String(a.archivo);
    if (!existsSync(archivo)) return err(`no existe ${archivo}`);
    const info = realDe(archivo);
    if (!info.ok || !info.real) return err("ffprobe no pudo leer el archivo", info.error);
    const real = info.real;
    let chequeos = undefined as ReturnType<typeof verificarSalida> | undefined;
    if (a.pista_id) {
      const l = leerEstado(String(a.pista_id));
      if (!l.ok) return err(l.error!);
      const p = l.estado!.pista;
      chequeos = verificarSalida({ duracion: p.duracion, ancho: p.ancho, alto: p.alto, fps: p.fps, tieneAudio: p.tramos.some((t) => !t.silencio) }, real);
    } else {
      chequeos = verificarSalida({ duracion: real.duracion, ancho: real.ancho, alto: real.alto, fps: real.fps || 30, tieneAudio: real.tieneAudio }, real);
    }
    const salida: Respuesta = { ok: todoVerde(chequeos), archivo, duracion: real.duracion, cuadro: `${real.ancho}x${real.alto}`, fps: real.fps, video: real.codecVideo, audio: real.codecAudio || null, bitrateKbps: real.bitrateKbps, chequeos, resumen: resumenVerificacion(chequeos) };
    if (a.medir_audio === true && real.tieneAudio) {
      const m = argumentosMediciones(archivo);
      const eb = correr("ffmpeg", m.ebur128, 600_000);
      const loud = parsearEbur128(eb.error + eb.salida);
      salida.loudness = { lufs: loud.integradoLufs, truePeakDb: loud.picoVerdaderoDb, lraLu: loud.rangoLu };
    }
    return salida;
  });

// ─── 16. video_preview ─────────────────────────────────────────────────────────

registrar("video_preview",
  "Artefactos para MIRAR sin reproducir: hoja de contacto (un frame por clip) y onda de audio PNG. Con pista_id usa los cortes reales; sin ella, 8 tiempos parejos.",
  { tipo: "object", required: ["archivo"], properties: { archivo: { tipo: "string" }, pista_id: { tipo: "string" }, t: { tipo: "array", items: { tipo: "number" }, description: "instantes propios (opcional)" } } },
  { archivo: "salidas/video-p-….mp4" },
  (a) => {
    const archivo = String(a.archivo);
    if (!existsSync(archivo)) return err(`no existe ${archivo}`);
    const info = realDe(archivo);
    if (!info.ok) return err("no puedo leer el video", info.error);
    const dur = info.real!.duracion;
    let tiempos: number[] = [];
    if (a.pista_id) {
      const l = leerEstado(String(a.pista_id));
      if (l.ok) tiempos = planHojaDeContacto(l.estado!.pista.clips, 12);
    }
    if (!tiempos.length) {
      const n = Array.isArray(a.t) && a.t.length ? (a.t as number[]) : Array.from({ length: 8 }, (_, i) => ((i + 0.5) / 8) * dur);
      tiempos = n.map(Number);
    }
    const trabajo = a.pista_id ? carpetaTrabajo(String(a.pista_id)) : path.join("salidas", "preview");
    asegurarDir(path.join(RAIZ, trabajo));
    const dir = path.isAbsolute(trabajo) ? trabajo : path.join(RAIZ, trabajo);
    const frames: string[] = [];
    tiempos.forEach((t, i) => {
      const f = path.join(dir, `pv-${String(i + 1).padStart(2, "0")}.png`);
      if (correr("ffmpeg", argumentosFrame(archivo, Math.min(t, Math.max(0, dur - 0.05)), f), 60_000).ok && existsSync(f)) frames.push(f);
    });
    if (!frames.length) return err("no se pudo extraer ningún frame (¿el archivo tiene video?)");
    const hoja = path.join(dir, `hoja-de-contacto-${Date.now()}.png`);
    const columnas = Math.min(4, frames.length);
    const filas = Math.ceil(frames.length / columnas);
    const numerados = path.join(dir, "pv-numerado");
    asegurarDir(numerados);
    frames.forEach((f, i) => { try { copyFileSync(f, path.join(numerados, `${String(i + 1).padStart(2, "0")}.png`)); } catch { /* ya está */ } });
    const r = correr("ffmpeg", ["-y", "-framerate", "1", "-i", path.join(numerados, "%02d.png"), "-vf", `scale=480:-1,tile=${columnas}x${filas}:padding=8:color=#101010`, "-frames:v", "1", hoja], 120_000);
    const onda = path.join(dir, `onda-${Date.now()}.png`);
    const ondaOk = info.real!.tieneAudio ? (correr("ffmpeg", argumentosWaveform(archivo, onda), 120_000).ok && existsSync(onda)) : false;
    return { ok: r.ok && existsSync(hoja), hojaDeContacto: r.ok ? hoja : null, onda: ondaOk ? onda : null, frames: frames.length, tiempos };
  });

// ─── 17. video_adaptar ───────────────────────────────────────────────────────

registrar("video_adaptar",
  "Reencuadra un video terminado al formato de otra plataforma (16:9 → 9:16 para reels, 1:1 para feed, etc.). Modos: recortar al centro, barras, o la misma imagen desenfocada de fondo. Verifica resolución y duración después.",
  {
    tipo: "object", required: ["archivo", "formato"],
    properties: {
      archivo: { tipo: "string" },
      formato: { tipo: "string", enum: FORMATOS.map((f) => f.id) },
      fit: { tipo: "string", enum: ["recortar", "barras", "desenfoque"], description: "default: recortar si recorta poco, desenfoque si el cambio de relación es grande" },
      salida: { tipo: "string" },
      calidad: { tipo: "string", enum: ["final", "proxy"] },
    },
  },
  { archivo: "salidas/video-p-….mp4", formato: "short", fit: "desenfoque" },
  (a) => {
    const archivo = String(a.archivo);
    if (!existsSync(archivo)) return err(`no existe ${archivo}`);
    const f = buscarFormato(String(a.formato));
    if (!f) return err(`formato desconocido: ${a.formato}`);
    const info = realDe(archivo);
    if (!info.ok || !info.real) return err("no puedo leer el video original", info.error);
    const origen = { ancho: info.real.ancho, alto: info.real.alto };
    const dur = info.real.duracion;
    const ok = chequearDuracion(dur, f);
    const avisos: string[] = [];
    if (ok.aviso) avisos.push(ok.aviso);
    if (!ok.entra) return err(`no entra en ${f.nombre}: ${ok.aviso}`);

    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", `${path.basename(archivo, path.extname(archivo))}-${f.id}.mp4`)));
    if (!rEsc.ok) return err(rEsc.error!);
    asegurarDir(path.dirname(rEsc.ruta!));

    const crudos = (a.fit as ModoEncajeCuadro | undefined) ?? (origen.ancho === f.ancho && origen.alto === f.alto ? "recortar"
      : Math.abs(origen.ancho / origen.alto - f.ancho / f.alto) > 0.6 ? "desenfoque" : "recortar");
    const args: string[] = ["-y", "-hide_banner", "-loglevel", "warning", "-i", archivo];
    let videoLabel: string | null = null;
    const filters: string[] = [];
    if (origen.ancho === f.ancho && origen.alto === f.alto) {
      filters.push("fps=" + f.fps);
    } else if (crudos === "desenfoque") {
      const cadena = cadenaDesenfoque(origen, f);
      const grafo = cadena.filtros.map((x) => x.replace("[base]", "[0:v]")).join(";").replace("[encajado]", "[outv]") + ";[outv]fps=" + f.fps + "[outv2]";
      args.push("-filter_complex", grafo);
      videoLabel = "outv2";
      avisos.push("reencuadre con fondo desenfocado: se ve todo el cuadro original.");
    } else {
      const encaje = encajarCuadro(origen, f, crudos);
      if (!encaje.ok) return err("no se pudo calcular el encaje", encaje.errores);
      avisos.push(...encaje.avisos);
      filters.push(...encaje.filtros, "fps=" + f.fps);
    }
    if (videoLabel) {
      args.push("-map", `[${videoLabel}]`, "-map", "0:a?");
    } else if (filters.length) {
      args.push("-vf", filters.join(","));
    }
    args.push("-c:v", "libx264", "-preset", a.calidad === "proxy" ? "veryfast" : "medium", "-crf", a.calidad === "proxy" ? "28" : "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", rEsc.ruta!);
    const r = correr("ffmpeg", args, 3_600_000);
    if (!r.ok) return err("ffmpeg falló al adaptar", r.error.split(/\r?\n/).slice(-8).join(" · "));
    const nuevo = realDe(rEsc.ruta!);
    if (!nuevo.ok) return err("no pude verificar el archivo adaptado", nuevo.error);
    const verificadoOk = nuevo.real!.ancho === f.ancho && nuevo.real!.alto === f.alto && Math.abs(nuevo.real!.duracion - dur) <= Math.max(0.25, 2 / f.fps);
    return {
      ok: verificadoOk, salida: rEsc.ruta, formato: f.id, fit: videoLabel ? "desenfoque" : crudos,
      esperado: `${f.ancho}x${f.alto}`, obtenido: `${nuevo.real!.ancho}x${nuevo.real!.alto}`,
      duracionOriginal: Number(dur.toFixed(3)), duracionNueva: Number(nuevo.real!.duracion.toFixed(3)),
      avisos, ...(verificadoOk ? {} : { error: "el archivo adaptado no coincide con lo esperado" }),
    };
  });

// ─── 18. video_recortar ────────────────────────────────────────────────────────

registrar("video_recortar",
  "Corta un segmento frame-exacto [desde,hasta) de un video. Re-encodea por default: el corte con -c copy cae al keyframe más cercano y 'robá' medio segundo; acá se mide el resultado.",
  {
    tipo: "object", required: ["archivo", "desde", "hasta"],
    properties: { archivo: { tipo: "string" }, desde: { tipo: "number", minimo: 0 }, hasta: { tipo: "number", minimo: 0.1 }, salida: { tipo: "string" }, rapido: { tipo: "boolean", description: "true = -c copy (corte en keyframe, sin reencodear; impreciso a propósito)" } },
  },
  { archivo: "salidas/video-p-….mp4", desde: 4.2, hasta: 9.8 },
  (a) => {
    const archivo = String(a.archivo);
    if (!existsSync(archivo)) return err(`no existe ${archivo}`);
    const info = realDe(archivo);
    if (!info.ok) return err("no puedo leer el video", info.error);
    const dur = info.real!.duracion;
    const desde = Number(a.desde); const hasta = Number(a.hasta);
    if (!(desde >= 0 && hasta > desde && hasta <= dur + 0.3)) return err(`ventana inválida: ${desde}..${hasta} para un video de ${dur.toFixed(2)} s`);
    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", `${path.basename(archivo, path.extname(archivo))}-seg.mp4`)));
    if (!rEsc.ok) return err(rEsc.error!);
    asegurarDir(path.dirname(rEsc.ruta!));
    const args = a.rapido === true
      ? ["-y", "-ss", desde.toFixed(3), "-i", archivo, "-t", (hasta - desde).toFixed(3), "-c", "copy", "-avoid_negative_ts", "make_zero", rEsc.ruta!]
      : ["-y", "-hide_banner", "-loglevel", "warning", "-ss", desde.toFixed(3), "-i", archivo, "-t", (hasta - desde).toFixed(3), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", rEsc.ruta!];
    const r = correr("ffmpeg", args, 1_800_000);
    if (!r.ok) return err("no se pudo recortar", r.error.split(/\r?\n/).slice(-6).join(" · "));
    const nuevo = realDe(rEsc.ruta!);
    if (!nuevo.ok) return err("no pude verificar el recorte", nuevo.error);
    const medido = nuevo.real!.duracion;
    const okCorte = a.rapido === true ? true : cerca(medido, hasta - desde, 0.25);
    return { ok: okCorte, salida: rEsc.ruta, esperado: Number((hasta - desde).toFixed(3)), medido: Number(medido.toFixed(3)), rapido: a.rapido === true, ...(okCorte ? {} : { error: "el recorte no midió lo esperado" }) };
  });

// ─── 19. video_gif ────────────────────────────────────────────────────────────

registrar("video_gif",
  "GIF con paleta propia (palettegen/paletteuse, no el GIF lavado de default), duración exacta vía -t y fps bajo para que pese poco. El error del filtro GIF de R21 (-vf junto a -filter_complex) no existe acá: un solo grafo.",
  {
    tipo: "object", required: ["archivo"],
    properties: {
      archivo: { tipo: "string" }, desde: { tipo: "number", minimo: 0 }, duracion: { tipo: "number", minimo: 0.2, maximo: 30 },
      ancho: { tipo: "number", minimo: 80, maximo: 1280 }, fps: { tipo: "number", minimo: 5, maximo: 30 }, salida: { tipo: "string" },
    },
  },
  { archivo: "salidas/video-p-….mp4", desde: 2, duracion: 4, ancho: 480, fps: 12 },
  (a) => {
    const archivo = String(a.archivo);
    if (!existsSync(archivo)) return err(`no existe ${archivo}`);
    const desde = Number(a.desde ?? 0);
    const durGif = Number(a.duracion ?? 4);
    const ancho = Number(a.ancho ?? 480);
    const fps = Number(a.fps ?? 12);
    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", `${path.basename(archivo, path.extname(archivo))}.gif`)));
    if (!rEsc.ok) return err(rEsc.error!);
    asegurarDir(path.dirname(rEsc.ruta!));
    const cadena = `fps=${fps},scale=${ancho}:-1:flags=lanczos,split[s0][s1];[s1]palettegen=max_colors=128:stats_mode=diff[p];[s0][p]paletteuse=dither=bayer:bayer_scale=4`;
    const r = correr("ffmpeg", ["-y", "-hide_banner", "-loglevel", "warning", "-ss", desde.toFixed(3), "-t", durGif.toFixed(3), "-i", archivo, "-filter_complex", cadena, rEsc.ruta!], 900_000);
    if (!r.ok) return err("no se pudo generar el GIF", r.error.split(/\r?\n/).slice(-6).join(" · "));
    const pesoMb = Number((existsSync(rEsc.ruta!) ? readFileSync(rEsc.ruta!).length / 1e6 : 0).toFixed(2));
    const nuevo = realDe(rEsc.ruta!);
    const medido = nuevo.ok && nuevo.real!.duracion > 0 ? nuevo.real!.duracion : durGif;
    return { ok: cerca(medido, durGif, 0.6), salida: rEsc.ruta, duracionEsperada: durGif, duracionMedida: Number(medido.toFixed(2)), pesoMb, aviso: pesoMb > 8 ? "GIF pesado: bajá ancho o fps (WhatsApp corta arriba de ~10 MB)" : undefined };
  });

// ─── 20. subtitulos_transformar ─────────────────────────────────────────────

registrar("subtitulos_transformar",
  "Subtítulos: SRT→VTT, SRT→ASS con estilo para quemar (tamaño/color/posición), desplazar tiempos, fusionar cue pegadas, reenvolver líneas largas. Los tiempos de la pista mandan; esto los da vuelta sin moverlos salvo que se pida.",
  {
    tipo: "object",
    properties: {
      archivo: { tipo: "string", description: "SRT de entrada (o pista_id para tomarlos de la pista)" },
      pista_id: { tipo: "string" },
      a: { tipo: "string", enum: ["srt", "vtt", "ass"], description: "formato de salida, default vtt" },
      salida: { tipo: "string" },
      desplazar: { tipo: "number", minimo: -600, maximo: 600, description: "segundos (puede ser negativo)" },
      fusionar_gap: { tipo: "number", minimo: 0, maximo: 2, description: "une cue separadas menos de N s" },
      max_chars: { tipo: "number", minimo: 16, maximo: 120, description: "reenvuelve a este ancho" },
      estilo: { tipo: "object", description: "para ASS: {tamano,color,fuente,contorno,margenVertical,alineacion}" },
      cuadro: { tipo: "object", properties: { ancho: { tipo: "number" }, alto: { tipo: "number" } }, description: "cuadro del video para ASS (default 1920x1080)" },
    },
  },
  { pista_id: "p-…", a: "ass", estilo: { tamano: 56, color: "yellow" }, cuadro: { ancho: 1080, alto: 1920 } },
  (a) => {
    let cues: Cue[];
    if (a.pista_id) {
      const l = leerEstado(String(a.pista_id));
      if (!l.ok) return err(l.error!);
      cues = l.estado!.pista.subtitulos.map((s, i) => ({ n: i + 1, desde: s.desde, hasta: s.hasta, texto: s.texto }));
    } else if (a.archivo) {
      if (!existsSync(String(a.archivo))) return err(`no existe ${a.archivo}`);
      const p = parsearSrt(readFileSync(String(a.archivo), "utf8"));
      if (p.errores.length && !p.cues.length) return err("el SRT no se pudo leer", p.errores);
      cues = p.cues;
    } else return err("necesito `archivo` (SRT) o `pista_id`.");

    if (a.desplazar !== undefined) cues = desplazar(cues, Number(a.desplazar));
    if (a.fusionar_gap !== undefined) cues = fusionarCercanas(cues, Number(a.fusionar_gap));
    if (a.max_chars !== undefined) cues = reenvolver(cues, Number(a.max_chars));

    const fmt = String(a.a ?? "vtt");
    const cuadro = (a.cuadro as { ancho?: number; alto?: number }) ?? {};
    const cuadroFinal = { ancho: Number(cuadro.ancho ?? 1920), alto: Number(cuadro.alto ?? 1080) };
    let texto = "";
    let extension = "vtt";
    if (fmt === "srt") { texto = escribirSrt(cues); extension = "srt"; }
    else if (fmt === "ass") { texto = aAss(cues, cuadroFinal, (a.estilo as EstiloAss) ?? {}); extension = "ass"; }
    else texto = aVtt(cues);

    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", `subtitulos.${extension}`)));
    if (!rEsc.ok) return err(rEsc.error!);
    asegurarDir(path.dirname(rEsc.ruta!));
    writeFileSync(rEsc.ruta!, texto, "utf8");
    return { ok: true, salida: rEsc.ruta, formato: fmt, cues: cues.length, avisos: p_avisos(cues) };
  });

function p_avisos(cues: Cue[]): string[] {
  const avisos: string[] = [];
  const cortas = cues.filter((c) => c.hasta - c.desde < 0.5).length;
  if (cortas) avisos.push(`${cortas} cue(s) duran menos de 0,5 s: se leen mal`);
  for (let i = 1; i < cues.length; i++) if (cues[i].desde < cues[i - 1].hasta - 0.01) avisos.push(`solape entre cue ${i} y ${i + 1}`);
  return avisos;
}

// ─── 22. video_estilos — la biblioteca de estilos de cine (R22.1) ─────────────

registrar("video_estilos",
  "Biblioteca de estilos de cine hechos en código: lista, muestra la receta de uno (paleta, efectos, tipografía, transición, audio) o devuelve el PLAN listo para pasar a video_render. Un estilo es una receta con nombre; no dibuja, gradúa.",
  {
    tipo: "object",
    properties: {
      accion: { tipo: "string", enum: ["listar", "ver", "plan", "prompt"], description: "default listar" },
      estilo: { tipo: "string", description: "id o nombre del estilo (tinta-china, 'Cine mudo', …): obligatorio para ver/plan/prompt" },
      categoria: { tipo: "string", description: "filtro para listar (Pintura, Pantallas, Impresión, Juegos…)" },
      intensidad: { tipo: "number", minimo: 0, maximo: 1, description: "0..1 para plan: atenúa lo graduable (grano, viñeta, contraste); lo estructural no se atenúa" },
      sujeto: { tipo: "string", description: "para prompt: de qué es la escena" },
      ancho: { tipo: "number", minimo: 128, maximo: 4096 },
      alto: { tipo: "number", minimo: 128, maximo: 4096 },
    },
  },
  { accion: "plan", estilo: "terminal-crt", intensidad: 0.8 },
  (a) => {
    const accion = String(a.accion ?? "listar");
    if (accion === "listar") {
      const lista = listarEstilos(a.categoria ? String(a.categoria) : undefined);
      if (a.categoria && !lista.length) {
        return err(`no hay estilos en la categoría «${a.categoria}»`, { categorias: categoriasDeEstilos() });
      }
      return { ok: true, total: lista.length, categorias: categoriasDeEstilos(), estilos: lista };
    }
    if (!a.estilo) return err(`${accion} necesita «estilo»`, { disponibles: listarEstilos().map((e) => e.id) });
    const estilo = buscarEstilo(String(a.estilo));
    if (!estilo) return err(`no conozco el estilo «${a.estilo}»`, { disponibles: listarEstilos().map((e) => e.id) });

    if (accion === "ver") {
      return {
        ok: true,
        id: estilo.id, nombre: estilo.nombre, categoria: estilo.categoria,
        cuando: estilo.cuando, motivo: estilo.motivo, prompt: estilo.prompt, paleta: estilo.paleta,
        receta: { efectos: estilo.efectos, subtitulos: estilo.subtitulos, transicion: estilo.transicion, audio: estilo.audio },
        mirar: estilo.mirar, reserva: estilo.reserva,
        uso: "pasá `accion:plan` y llevá efectos/subtitulos/transicion/musica a video_render",
      };
    }
    if (accion === "prompt") {
      if (!a.sujeto) return err("prompt necesita «sujeto»: de qué es la escena.");
      return { ok: true, estilo: estilo.id, prompt: promptDeImagen(estilo, String(a.sujeto)), paleta: estilo.paleta, uso: "usalo como `prompt` de escena en el guion o en imagen_obtener" };
    }
    if (accion !== "plan") return err(`acción desconocida: ${accion}. Usá listar, ver, plan o prompt.`);

    const cuadro = { ancho: Number(a.ancho ?? 1920), alto: Number(a.alto ?? 1080) };
    const plan = planDeEstilo(estilo, { intensidad: a.intensidad !== undefined ? Number(a.intensidad) : undefined, cuadro });
    if (!plan.ok) return err("el plan del estilo no cierra", plan.errores);
    return {
      ok: true,
      estilo: plan.estilo,
      para_video_render: {
        efectos: plan.efectos,
        subtitulos: plan.subtitulos,
        transicion: plan.transicion,
        musica: plan.musica,
      },
      audioFxVoz: plan.audioFxVoz ?? null,
      paleta: plan.paleta,
      mirar: plan.mirar,
      reserva: estilo.reserva,
      avisos: plan.avisos,
      nota: "el plan NO toca la pista: lleva esos campos a video_render (que verifica el resultado).",
    };
  });

// ─── 23. video_lectura — ¿el subtítulo se alcanza a leer? (R22.1) ─────────────

registrar("video_lectura",
  "Mide si los subtítulos se pueden LEER: caracteres por segundo (17 avisa, 20 no se lee), duración mínima, ancho de línea. Devuelve el veredicto por cue y cuántos segundos le faltan a cada uno. No mueve tiempos.",
  {
    tipo: "object",
    properties: {
      pista_id: { tipo: "string", description: "de dónde salen los subtítulos (o pasá archivo .srt)" },
      archivo: { tipo: "string" },
      max_cps: { tipo: "number", minimo: 5, maximo: 40, description: "techo blando de legibilidad, default 17" },
      cps_duro: { tipo: "number", minimo: 5, maximo: 60, description: "por encima de acá no se lee, default 20" },
      min_segundos: { tipo: "number", minimo: 0.2, maximo: 5, description: "duración mínima de un cue, default 1.0" },
      max_caracteres_linea: { tipo: "number", minimo: 16, maximo: 120, description: "default 42" },
      max_lineas: { tipo: "number", minimo: 1, maximo: 4, description: "default 2" },
    },
  },
  { pista_id: "p-20251219-101500-ab12" },
  (a) => {
    let cues: CueLectura[];
    if (a.pista_id) {
      const l = leerEstado(String(a.pista_id));
      if (!l.ok) return err(l.error!);
      cues = l.estado!.pista.subtitulos.map((s, i) => ({ n: i + 1, desde: s.desde, hasta: s.hasta, texto: s.texto }));
    } else if (a.archivo) {
      if (!existsSync(String(a.archivo))) return err(`no existe ${a.archivo}`);
      const p = parsearSrt(readFileSync(String(a.archivo), "utf8"));
      if (!p.cues.length) return err("el SRT no se pudo leer", p.errores);
      cues = p.cues;
    } else {
      return err("necesito `pista_id` (subtítulos de la pista) o `archivo` (un .srt).");
    }
    if (!cues.length) return err("no hay subtítulos que medir: la pista no tiene líneas o el SRT está vacío.");

    const r = medirLectura(cues, {
      maxCps: a.max_cps !== undefined ? Number(a.max_cps) : undefined,
      cpsDuro: a.cps_duro !== undefined ? Number(a.cps_duro) : undefined,
      minSegundos: a.min_segundos !== undefined ? Number(a.min_segundos) : undefined,
      maxCaracteresLinea: a.max_caracteres_linea !== undefined ? Number(a.max_caracteres_linea) : undefined,
      maxLineas: a.max_lineas !== undefined ? Number(a.max_lineas) : undefined,
    });
    const peores = r.cues.filter((c) => c.veredicto !== "ok").sort((x, y) => y.faltaSegundos - x.faltaSegundos).slice(0, 8);
    return {
      ok: r.ok,
      legible: r.ok,
      linea: lineaDeLectura(r),
      resumen: r.resumen,
      faltas: r.faltas,
      peores: peores.map((c) => ({ cue: c.n, cps: c.cps, duracion: c.duracion, faltaSegundos: c.faltaSegundos, veredicto: c.veredicto })),
      opciones: r.opciones,
      avisos: [
        ...r.avisos,
        ...(r.resumen.faltaSegundosTotal > 0 ? [`faltan ${r.resumen.faltaSegundosTotal} s en total: alargá esos tramos con video_pista_ajustar (extender_escena / reemplazar_linea) o partí el texto en dos cues.`] : []),
      ],
      ...(r.ok ? {} : { error: `${r.resumen.conFallas} cue(s) no se leen con el ritmo actual`, causa: r.faltas.slice(0, 6) }),
    };
  });

// ─── 24. sfx_generar — foley sintetizado, sin bajar nada (R22.1) ─────────────

registrar("sfx_generar",
  "Sintetiza un efecto de sonido (clic, tic, golpe, whoosh, campana, papel) a WAV de verdad y devuelve su duración MEDIDA. Determinista: misma semilla, mismas muestras. El wav sirve como `sfx` en video_render.",
  {
    tipo: "object", required: ["tipo"],
    properties: {
      tipo: { tipo: "string", enum: tiposFoley().map((t) => t.tipo), description: "clic, tic, golpe, whoosh, campana o papel" },
      duracion: { tipo: "number", minimo: 0.02, maximo: 10, description: "segundos; si no, la del tipo" },
      semilla: { tipo: "number", minimo: 0, maximo: 999999, description: "misma semilla → mismo sonido" },
      ganancia_db: { tipo: "number", minimo: -40, maximo: 0, description: "pico objetivo en dBFS, default -3" },
      sample_rate: { tipo: "number", minimo: 8000, maximo: 96000, description: "default 48000" },
      salida: { tipo: "string", description: "default ./salidas/sfx/<tipo>.wav" },
    },
  },
  { tipo: "whoosh", duracion: 0.5, semilla: 7 },
  (a) => {
    const tipo = String(a.tipo);
    if (!esTipoFoley(tipo)) return err(`tipo de sfx desconocido: ${tipo}`, { disponibles: tiposFoley().map((t) => t.tipo) });
    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", "sfx", `${tipo}${a.semilla !== undefined ? `-${a.semilla}` : ""}.wav`)));
    if (!rEsc.ok) return err(rEsc.error!);
    asegurarDir(path.dirname(rEsc.ruta!));
    const f = generarFoley(tipo, {
      duracion: a.duracion !== undefined ? Number(a.duracion) : undefined,
      semilla: a.semilla !== undefined ? Number(a.semilla) : 1,
      gananciaDb: a.ganancia_db !== undefined ? Number(a.ganancia_db) : undefined,
      sampleRate: a.sample_rate !== undefined ? Number(a.sample_rate) : undefined,
    });
    writeFileSync(rEsc.ruta!, wavDeMuestras(f.muestras, f.sampleRate));
    const medida = duracionDe(rEsc.ruta!);
    const cuadra = cerca(medida, f.duracion, 0.05);
    return {
      ok: cuadra,
      salida: rEsc.ruta,
      tipo: f.tipo,
      semilla: f.semilla,
      sampleRate: f.sampleRate,
      duracion: Number(medida.toFixed(3)),
      duracionSintetizada: f.duracion,
      pico: f.pico, rms: f.rms,
      bytes: f.muestras.length * 2 + 44,
      uso: `en video_render: sfx:[{archivo:"${rEsc.ruta}",desde:<segundos>}]`,
      ...(cuadra ? {} : { error: `el wav mide ${medida.toFixed(3)} s y se sintetizó ${f.duracion} s` }),
    };
  });

// ─── 25. audio_normalizar — dos pasadas a -14 LUFS (R22.1) ────────────────────

registrar("audio_normalizar",
  "Normaliza la sonoridad de un audio o la parte sonora de un video a un objetivo LUFS con loudnorm en DOS pasadas (mide, luego corrige con los valores medidos) y vuelve a medir para decir si quedó dentro de ±1 LU. Por defecto -14 LUFS (YouTube).",
  {
    tipo: "object", required: ["archivo"],
    properties: {
      archivo: { tipo: "string" },
      objetivo_lufs: { tipo: "number", minimo: -30, maximo: -5, description: "default -14 (YouTube); podcast -16" },
      true_peak_db: { tipo: "number", minimo: -9, maximo: -0.5, description: "techo de pico real, default -1.5" },
      salida: { tipo: "string", description: "default ./salidas/<nombre>.norm.wav" },
    },
  },
  { archivo: "salidas/pan.mp4", objetivo_lufs: -14 },
  (a) => {
    const archivo = String(a.archivo);
    if (!existsSync(archivo)) return err(`no existe ${archivo}`);
    const dur = duracionDe(archivo);
    if (!(dur > 0.05)) return err(`${archivo} no tiene audio medible`);
    const I = Number(a.objetivo_lufs ?? -14);
    const TP = Number(a.true_peak_db ?? -1.5);
    const LRA = 11;

    // Pasada 1: medir. loudnorm imprime un JSON al final del stderr.
    const filtro1 = `loudnorm=I=${I}:TP=${TP}:LRA=${LRA}:print_format=json`;
    const p1 = correr("ffmpeg", ["-hide_banner", "-nostats", "-i", archivo, "-af", filtro1, "-f", "null", "-"], 900_000);
    const texto = `${p1.error}\n${p1.salida}`;
    const jsonMed = texto.match(/\{[\s\S]*?\}/g)?.reverse().find((b) => b.includes("input_i"));
    if (!jsonMed) return err("loudnorm no devolvió sus mediciones", texto.split(/\r?\n/).slice(-6).join(" · "));
    let m: Record<string, string>;
    try { m = JSON.parse(jsonMed) as Record<string, string>; }
    catch { return err("no pude leer el JSON de la primera pasada de loudnorm"); }
    const medido = { i: Number(m.input_i), tp: Number(m.input_tp), lra: Number(m.input_lra), thresh: Number(m.input_thresh), offset: Number(m.target_offset) };
    if (![medido.i, medido.tp, medido.lra, medido.thresh].every((n) => Number.isFinite(n))) {
      return err("la primera pasada no dio números usables", m);
    }

    const rEsc = rutaDeEscritura(String(a.salida ?? path.join("salidas", `${path.basename(archivo, path.extname(archivo))}.norm.wav`)));
    if (!rEsc.ok) return err(rEsc.error!);
    asegurarDir(path.dirname(rEsc.ruta!));

    // Pasada 2: corregir con lo medido (lineal si loudnorm lo permite).
    const filtro2 = `loudnorm=I=${I}:TP=${TP}:LRA=${LRA}:measured_I=${medido.i}:measured_TP=${medido.tp}:measured_LRA=${medido.lra}:measured_thresh=${medido.thresh}:offset=${medido.offset}:linear=true:print_format=summary`;
    const p2 = correr("ffmpeg", ["-y", "-hide_banner", "-loglevel", "warning", "-i", archivo, "-vn", "-af", filtro2, "-ar", "48000", "-c:a", "pcm_s16le", rEsc.ruta!], 900_000);
    if (!p2.ok) return err("la segunda pasada de loudnorm falló", p2.error.split(/\r?\n/).slice(-6).join(" · "));

    const durNueva = duracionDe(rEsc.ruta!);
    if (!cerca(durNueva, dur, Math.max(0.25, dur * 0.02))) {
      return {
        ok: false, salida: rEsc.ruta,
        duracionOriginal: Number(dur.toFixed(3)), duracionNueva: Number(durNueva.toFixed(3)),
        error: "la normalización cambió la duración: no se entrega (el audio tiene que durar lo mismo)",
      };
    }

    // Tercera medición, independiente: ebur128 manda sobre lo que loudnorm dice de sí mismo.
    const mm = argumentosMediciones(rEsc.ruta!);
    const eb = correr("ffmpeg", mm.ebur128, 900_000);
    const loud = parsearEbur128(eb.error + eb.salida);
    const finalI = Number(loud.integradoLufs);
    const dentro = Number.isFinite(finalI) && Math.abs(finalI - I) <= 1.0;
    return {
      ok: dentro,
      salida: rEsc.ruta,
      objetivoLufs: I,
      medidoAntes: { lufs: medido.i, truePeakDb: medido.tp, rangoLu: medido.lra, umbral: medido.thresh, offset: medido.offset },
      medidoDespues: { lufs: finalI, truePeakDb: Number(loud.picoVerdaderoDb), rangoLu: Number(loud.rangoLu) },
      desvioLu: Number.isFinite(finalI) ? Number((finalI - I).toFixed(2)) : null,
      duracion: Number(durNueva.toFixed(3)),
      pasadas: 2,
      ...(dentro ? {} : { error: `quedó en ${finalI} LUFS, fuera de ±1 LU del objetivo ${I}`, causa: "audio muy corto o con silencios largos: loudnorm lineal no siempre alcanza, probá con el archivo entero o revisá el nivel de origen" }),
    };
  });


// ─── 21. helper interno usado por pista_ajustar: ya definido arriba ───────────

// ─── CLI ───────────────────────────────────────────────────────────────────────

function imprimir(json: unknown): void {
  console.log(JSON.stringify(json, null, 2));
}

function ayuda(): void {
  imprimir({
    uso: {
      listar: "npx tsx scripts/video-herramientas.ts --listar",
      esquema: "npx tsx scripts/video-herramientas.ts --esquema <herramienta>",
      ejecutar: "npx tsx scripts/video-herramientas.ts --ejecutar <herramienta> --json '{...}' | --archivo args.json",
      manifiesto: "npx tsx scripts/video-herramientas.ts --manifiesto  (JSON completo para el toolRegistry)",
    },
    nota: "stdout es siempre JSON. exit: 0 ok, 1 falla de criterio, 2 falta una herramienta del sistema.",
  });
}

export function manifiesto(): unknown {
  return {
    patch: "R22",
    generada: ahoraIso(),
    herramientas: Object.entries(HERRAMIENTAS).map(([nombre, h]) => ({ nombre, descripcion: h.descripcion, entrada: h.esquema, ejemplo: h.ejemplo })),
  };
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  const bandera = (n: string) => argv.includes(`--${n}`);
  const argValor = (n: string): string | null => {
    const i = argv.indexOf(`--${n}`);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : null;
  };

  if (bandera("listar") || argv.length === 0) {
    imprimir({ ok: true, herramientas: Object.entries(HERRAMIENTAS).map(([nombre, h]) => ({ nombre, descripcion: h.descripcion })) });
    return 0;
  }
  if (bandera("manifiesto")) { imprimir(manifiesto()); return 0; }
  const nombreEsquema = argValor("esquema");
  if (nombreEsquema) {
    const h = HERRAMIENTAS[nombreEsquema];
    if (!h) { imprimir({ ok: false, error: `herramienta desconocida: ${nombreEsquema}` }); return 1; }
    imprimir({ ok: true, nombre: nombreEsquema, descripcion: h.descripcion, entrada: h.esquema, ejemplo: h.ejemplo });
    return 0;
  }
  const nombre = argValor("ejecutar");
  if (!nombre) { imprimir({ ok: false, error: "falta --ejecutar <herramienta> (o --listar)" }); return 1; }
  const h = HERRAMIENTAS[nombre];
  if (!h) { imprimir({ ok: false, error: `herramienta desconocida: ${nombre}`, disponibles: Object.keys(HERRAMIENTAS) }); return 1; }

  let args: Args = {};
  const json = argValor("json");
  const archivoArgs = argValor("archivo");
  try {
    if (json) args = JSON.parse(json);
    else if (archivoArgs) args = JSON.parse(readFileSync(archivoArgs, "utf8"));
  } catch (e) {
    imprimir({ ok: false, error: `los argumentos no son JSON válido: ${(e as Error).message}` });
    return 1;
  }

  const errores = validar(h.esquema, args);
  if (errores.length) { imprimir({ ok: false, error: "argumentos inválidos", causa: errores }); return 1; }

  try {
    const r = await h.ejecutar(args);
    imprimir(r);
    return r.ok ? 0 : (String(r.error ?? "").includes("PATH") || String(r.error ?? "").includes("ffmpeg no") ? 2 : 1);
  } catch (e) {
    imprimir({ ok: false, error: `la herramienta ${nombre} explotó: ${(e as Error).message}`, traza: String((e as Error).stack ?? "").split("\n").slice(1, 4).join(" | ") });
    return 1;
  }
}

// Entrada directa: `npx tsx scripts/video-herramientas.ts …`. Si el archivo se
// importa (registro del toolRegistry), main() NO corre: solo se usan las piezas.
if (/video-herramientas\.[tj]s$/.test(process.argv[1] ?? "")) {
  main().then((c) => process.exit(c)).catch((e) => { imprimir({ ok: false, error: String(e) }); process.exit(1); });
}
