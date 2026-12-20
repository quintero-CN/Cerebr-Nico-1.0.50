/**
 * video-mundo.ts — LA ÚNICA CAPA DE R22 QUE TOCA EL MUNDO
 * ========================================================
 *
 * Procesos, disco, red. Todo lo que `src/engine/video/*` decide se ejecuta
 * acá, y solo acá. Las "vallas vivas" del proyecto exigen que los módulos de
 * criterio no tengan fs ni child_process: este archivo es el lado de afuera,
 * invocado por el dispatcher de herramientas (`video-herramientas.ts`).
 *
 * Reglas del lado de afuera:
 *   · Escrituras SOLO adentro del workspace (raíz del proceso). Leer puede ser
 *     de cualquier lado (un upload del usuario con ruta absoluta es legítimo);
 *     escribir no.
 *   · Todo proceso tiene plazo y salida capturada: sin ffmpeg colgado.
 *   · Ninguna función "intenta y sigue": devuelven ok + motivo con nombre.
 *   · El estado de las pistas vive en `<workspace>/.cerebronico/video/` — un
 *     archivo JSON por pista, el mismo patrón dueño-único que memoria y RAG.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, renameSync, rmSync, statfsSync } from "node:fs";
import path from "node:path";
import os from "node:os";

import { COMANDO_LISTAR_VOCES, guionSapi, cuerpoGemini, type ItemSintesis } from "../src/engine/video/voces";
import { crearEstado, nuevoId, validarEstado, type EstadoPista } from "../src/engine/video/proyecto";
import type { Pista } from "../src/engine/video/pista";
import type { Guion } from "../src/engine/video/guion";
import { interpretarFfprobe, type Real } from "../src/engine/video/verificar";

// ─── Procesos ──────────────────────────────────────────────────────────────────

export function correr(bin: string, args: string[], plazoMs = 120_000): { ok: boolean; salida: string; error: string; codigo: number } {
  const r = spawnSync(bin, args, { encoding: "utf8", timeout: plazoMs, maxBuffer: 128 * 1024 * 1024, windowsHide: true });
  const salida = String(r.stdout ?? "");
  const error = String(r.stderr ?? "") + (r.error ? `\n${r.error.message}` : "");
  return { ok: r.status === 0 && !r.error, salida, error, codigo: r.status ?? -1 };
}

export function duracionDe(ruta: string): number {
  const r = correr("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", ruta], 30_000);
  const n = Number(String(r.salida).trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function ffprobeJson(ruta: string): string {
  const r = correr("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", ruta], 60_000);
  return r.ok ? r.salida : "";
}

export function realDe(ruta: string): { ok: boolean; real?: Real; error?: string } {
  const json = ffprobeJson(ruta);
  if (!json) return { ok: false, error: `ffprobe no pudo leer ${ruta}` };
  return interpretarFfprobe(json);
}

export function dimensionesDe(ruta: string): { ancho: number; alto: number } | null {
  const r = realDe(ruta);
  if (!r.ok || !r.real || !r.real.tieneVideo) return null;
  return { ancho: r.real.ancho, alto: r.real.alto };
}

// ─── Rutas ─────────────────────────────────────────────────────────────────────

/**
 * La raíz del workspace. En el CLI es el directorio desde donde se lanza; cuando
 * las herramientas las llama el MOTOR (R22 nativo) la fija el pack con la MISMA
 * raíz de obra confirmada que usa el editor de archivos (`fijarRaiz`), y se
 * restaura al terminar la llamada. Una sola autoridad: lo que el motor llama
 * «obra» es lo que acá se llama «workspace».
 */
export let RAIZ = process.cwd();

/**
 * Fija la raíz del workspace para la llamada en curso (`null` = la del proceso).
 * Devuelve la anterior para que el llamador pueda restaurarla sin adivinar.
 * No crea el directorio: si no existe, la escritura falla con su motivo.
 */
export function fijarRaiz(raiz: string | null): string {
  const anterior = RAIZ;
  RAIZ = raiz ? path.resolve(raiz) : process.cwd();
  return anterior;
}

/** Escrituras: solo adentro del workspace. Es el permiso mínimo de las herramientas de archivo del IDE. */
export function rutaDeEscritura(ruta: string): { ok: boolean; ruta?: string; error?: string } {
  const abs = path.resolve(RAIZ, ruta);
  const rel = path.relative(RAIZ, abs);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    return { ok: false, error: `la ruta de escritura está afuera del workspace: ${abs}. Escribí bajo ./salidas/ o ./.cerebronico/.` };
  }
  return { ok: true, ruta: abs };
}

export function asegurarDir(ruta: string): void {
  mkdirSync(ruta, { recursive: true });
}

export function espacioLibreGb(): number {
  try {
    const s = statfsSync(RAIZ);
    return Number(((s.bsize * s.bavail) / 1e9).toFixed(1));
  } catch {
    return -1;
  }
}

// ─── Estado de pistas (.cerebronico/video/) ────────────────────────────────────

export function carpetaEstado(): string {
  return process.env.VIDEO_R22_ESTADO || path.join(RAIZ, ".cerebronico", "video");
}

export function rutaEstado(id: string): string {
  if (!/^p-[\d-]+-[0-9a-f]{4}$/.test(id)) throw new Error(`id de pista inválido: «${id}»`);
  return path.join(carpetaEstado(), `${id}.json`);
}

/** Escritura atómica: temp + rename. Un corte de luz no deja estados a medio escribir. */
export function guardarEstado(estado: EstadoPista): { ok: boolean; error?: string } {
  const validacion = validarEstado(estado);
  if (!validacion.ok) return { ok: false, error: `el estado no valida: ${validacion.errores.join(" | ")}` };
  const destino = rutaEstado(estado.id);
  const temp = `${destino}.${process.pid}.tmp`;
  try {
    asegurarDir(path.dirname(destino));
    writeFileSync(temp, JSON.stringify(estado, null, 2), "utf8");
    renameSync(temp, destino);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: `no se pudo escribir ${destino}: ${(e as Error).message}` };
  }
}

export function leerEstado(id: string): { ok: boolean; estado?: EstadoPista; error?: string } {
  let bruto: string;
  try {
    bruto = readFileSync(rutaEstado(id), "utf8");
  } catch {
    return { ok: false, error: `no existe la pista «${id}» en ${carpetaEstado()} (--video_pista_listar para ver las que hay)` };
  }
  let datos: unknown;
  try { datos = JSON.parse(bruto); } catch (e) {
    return { ok: false, error: `el estado de «${id}» no es JSON válido: ${(e as Error).message}` };
  }
  const validacion = validarEstado(datos);
  if (!validacion.ok) return { ok: false, error: `estado de «${id}» inválido: ${validacion.errores.join(" | ")}` };
  return { ok: true, estado: datos as EstadoPista };
}

export function listarEstados(): EstadoPista[] {
  const dir = carpetaEstado();
  if (!existsSync(dir)) return [];
  const out: EstadoPista[] = [];
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".json")) continue;
    try {
      const datos = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
      if (validarEstado(datos).ok) out.push(datos as EstadoPista);
    } catch { /* archivo huérfano o corrupto: se ignora, listar no romperse */ }
  }
  return out.sort((a, b) => b.actualizado.localeCompare(a.actualizado));
}

export function borrarEstado(id: string): { ok: boolean; error?: string } {
  try {
    rmSync(rutaEstado(id));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Carpeta de materiales por pista (imágenes, wavs, srt, informes parciales). */
export function carpetaTrabajo(id: string): string {
  const dir = path.join(carpetaEstado(), "trabajo", id);
  asegurarDir(dir);
  return dir;
}

export function crearYGuardar(args: { titulo: string; pista: Pista; guionTexto?: string; guionArchivo?: string; opciones?: Record<string, unknown> }): { ok: boolean; estado?: EstadoPista; error?: string } {
  const id = nuevoId(new Date(), Math.floor(Math.random() * 0xffff));
  const estado = crearEstado(new Date(), { id, ...args });
  const guardado = guardarEstado(estado);
  return guardado.ok ? { ok: true, estado } : { ok: false, error: guardado.error };
}

// ─── Imágenes ──────────────────────────────────────────────────────────────────

/** Pollinations sin clave (la misma verdad de imageGen.ts): reintentos + validación de contenido. */
export async function bajarImagen(prompt: string, destino: string, ancho: number, alto: number, seed: number): Promise<{ ok: boolean; motivo?: string }> {
  if (existsSync(destino) && dimensionesDe(destino)) return { ok: true };
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${ancho}&height=${alto}&nologo=true&seed=${seed}`;
  let ultimo = "";
  for (let intento = 1; intento <= 3; intento++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      const tipo = res.headers.get("content-type") ?? "";
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (!res.ok) { ultimo = `HTTP ${res.status}`; throw new Error(ultimo); }
      if (!tipo.startsWith("image/") || bytes.length < 8_000) { ultimo = `respuesta no es imagen (${tipo || "sin tipo"}, ${bytes.length} bytes)`; throw new Error(ultimo); }
      writeFileSync(destino, bytes);
      if (!dimensionesDe(destino)) { ultimo = "el archivo descargado no se puede leer como imagen"; throw new Error(ultimo); }
      return { ok: true };
    } catch (e) {
      ultimo = (e as Error).message;
      if (intento < 3) await new Promise((r) => setTimeout(r, intento * 3_000));
    }
  }
  return { ok: false, motivo: ultimo };
}

// ─── Voces ─────────────────────────────────────────────────────────────────────

export function esWindows(): boolean { return process.platform === "win32"; }

export function listarVocesSapi(): string[] {
  if (!esWindows()) return [];
  const r = correr("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", COMANDO_LISTAR_VOCES], 60_000);
  if (!r.ok) return [];
  return r.salida.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

export function sintetizarSapi(item: ItemSintesis, ruta: string, vozElegida: string): { ok: boolean; motivo?: string } {
  const script = guionSapi({ ...item, voz: { ...item.voz, nombre: vozElegida } }, ruta);
  const r = correr("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], 180_000);
  if (!r.ok) return { ok: false, motivo: (r.error || r.salida).slice(0, 400) };
  if (!existsSync(ruta) || duracionDe(ruta) <= 0.05) return { ok: false, motivo: "SAPI no dejó un wav audible" };
  return { ok: true };
}

export async function sintetizarGemini(item: ItemSintesis, ruta: string, base = "http://127.0.0.1:5000"): Promise<{ ok: boolean; motivo?: string }> {
  try {
    const res = await fetch(`${base}/api/tts/gemini`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpoGemini(item)),
      signal: AbortSignal.timeout(150_000),
    });
    const texto = await res.text();
    let datos: { ok?: boolean; audioBase64?: string; motivo?: string } = {};
    try { datos = JSON.parse(texto); } catch { /* respuesta no JSON */ }
    if (!res.ok || !datos.ok || !datos.audioBase64) {
      return { ok: false, motivo: datos.motivo ?? `HTTP ${res.status}: ${texto.slice(0, 200)}` };
    }
    writeFileSync(ruta, Buffer.from(datos.audioBase64, "base64"));
    if (duracionDe(ruta) <= 0.05) return { ok: false, motivo: "el wav de Gemini no dura nada" };
    return { ok: true };
  } catch (e) {
    return { ok: false, motivo: (e as Error).message };
  }
}

/** Resolve qué voz SAPI usar de verdad: exacta > parcial > primera instalada (con aviso del motor). */
export function elegirVozInstalada(pedida: string, instaladas: string[]): { voz: string; exacta: boolean } {
  const exacta = instaladas.find((v) => v.toLowerCase() === pedida.toLowerCase());
  if (exacta) return { voz: exacta, exacta: true };
  const parcial = instaladas.find((v) => v.toLowerCase().includes(pedida.split(" ").pop()?.toLowerCase() ?? ""));
  if (parcial) return { voz: parcial, exacta: false };
  return { voz: instaladas[0] ?? "", exacta: false };
}

// ─── Síntesis del guion completo (para video_render con voz automática) ────────

export interface SintesisResultado {
  ok: boolean;
  duraciones: Record<string, number>;
  errores: string[];
  avisos: string[];
  sintetizadas: number;
  desdeCache: number;
}

export async function sintetizarGuionCompleto(
  guion: Guion,
  items: ItemSintesis[],
  carpeta: string,
  motor: "sapi" | "gemini",
  baseGemini = "http://127.0.0.1:5000",
): Promise<SintesisResultado> {
  void guion;
  const duraciones: Record<string, number> = {};
  const errores: string[] = [];
  const avisos: string[] = [];
  let sintetizadas = 0;
  let desdeCache = 0;

  let voces: string[] = [];
  if (motor === "sapi") {
    voces = listarVocesSapi();
    if (!voces.length) return { ok: false, duraciones, errores: ["no pude listar voces de SAPI: requiere Windows con PowerShell"], avisos, sintetizadas, desdeCache };
  }

  for (const item of items) {
    const ruta = path.join(carpeta, `${item.clave}.wav`);
    let r: { ok: boolean; motivo?: string };
    if (existsSync(ruta) && duracionDe(ruta) > 0.05) {
      r = { ok: true };
      desdeCache += 1;
    } else if (motor === "sapi") {
      const pedida = item.voz.nombre ?? voces[0];
      const elegida = elegirVozInstalada(pedida, voces);
      if (!elegida.exacta) avisos.push(`la voz «${pedida}» no está instalada; «${item.personaje}» usa «${elegida.voz}»`);
      r = sintetizarSapi(item, ruta, elegida.voz);
      sintetizadas += 1;
    } else {
      r = await sintetizarGemini(item, ruta, baseGemini);
      sintetizadas += 1;
    }
    if (!r.ok) { errores.push(`línea «${item.clave}»: ${r.motivo}`); continue; }
    const d = duracionDe(ruta);
    duraciones[item.clave] = d;
    const base = item.clave.replace(/-p\d+$/, "");
    duraciones[base] = (duraciones[base] ?? 0) + d;
  }
  return { ok: errores.length === 0, duraciones, errores, avisos, sintetizadas, desdeCache };
}

// ─── Informe ───────────────────────────────────────────────────────────────────

export function escribirInforme(ruta: string, lineas: string[]): void {
  writeFileSync(ruta, lineas.join("\n"), "utf8");
}

export function infoSistema() {
  return {
    plataforma: process.platform,
    cpu: os.cpus().length,
    memoriaGb: Number((os.totalmem() / 1e9).toFixed(1)),
    espacioLibreGb: espacioLibreGb(),
    workspace: RAIZ,
  };
}
