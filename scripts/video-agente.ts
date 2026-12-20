/**
 * video-agente.ts — EL MOTOR DE VIDEO AGÉNTICO, DE PUNTA A PUNTA (R21)
 * ====================================================================
 *
 * Guion escrito por el modelo (o por el usuario) → imágenes generadas a demanda
 * o subidas → voces por personaje → pista sincronizada al frame → MP4 verificado.
 *
 * Es el único archivo de R21 que toca el mundo: lee y escribe archivos, baja
 * imágenes, llama a PowerShell y a ffmpeg. Todo lo que decide está en
 * `src/engine/video/*` y es puro, para poder probarlo sin red ni binarios.
 *
 * USO
 * ---
 *   npx tsx scripts/video-agente.ts --guion guion.txt --salida pan.mp4
 *   npx tsx scripts/video-agente.ts --guion guion.txt --salida pan.mp4 --tts gemini
 *   npx tsx scripts/video-agente.ts --guion guion.txt --salida pan.mp4 --sin-voz
 *   npx tsx scripts/video-agente.ts --guion guion.txt --salida pan.mp4 --solo-pista
 *   npx tsx scripts/video-agente.ts --voces          (lista las voces de Windows)
 *
 * Códigos de salida: 0 = video verificado · 1 = error con causa · 2 = falta ffmpeg.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { parsearGuion, escenasResueltas, duracionEstimada, type Guion } from "../src/engine/video/guion";
import { planDeSintesis, guionSapi, COMANDO_LISTAR_VOCES, cuerpoGemini, repartoDeVoces, type ItemSintesis } from "../src/engine/video/voces";
import { construirPista, type Pista } from "../src/engine/video/pista";
import { comandoRender, lineaRender, tieneShortest, type MedioRender } from "../src/engine/video/render";
import { srtDesdePista } from "../src/engine/video/marcas";
import {
  interpretarFfprobe, verificarSalida, todoVerde, resumenVerificacion,
  planHojaDeContacto, argumentosFrame, argumentosWaveform, type Real,
} from "../src/engine/video/verificar";

// ─── Utilidades de proceso ───────────────────────────────────────────────────

function arg(nombre: string, porDefecto = ""): string {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : porDefecto;
}
const bandera = (nombre: string): boolean => process.argv.includes(`--${nombre}`);
const log = (s = ""): void => console.log(s);

function correr(bin: string, args: string[], plazoMs = 120_000): { ok: boolean; salida: string; error: string } {
  const r = spawnSync(bin, args, { encoding: "utf8", timeout: plazoMs, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  const salida = String(r.stdout ?? "");
  const error = String(r.stderr ?? "") + (r.error ? `\n${r.error.message}` : "");
  return { ok: r.status === 0 && !r.error, salida, error };
}

function duracionDe(ruta: string): number {
  const r = correr("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", ruta], 30_000);
  const n = Number(String(r.salida).trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function ffprobeJson(ruta: string): string {
  const r = correr("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", ruta], 60_000);
  return r.ok ? r.salida : "";
}

// ─── Pasos ───────────────────────────────────────────────────────────────────

async function bajarImagen(prompt: string, destino: string, ancho: number, alto: number, seed: number): Promise<{ ok: boolean; motivo?: string }> {
  if (existsSync(destino)) return { ok: true };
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
      return { ok: true };
    } catch (e) {
      ultimo = (e as Error).message;
      if (intento < 3) await new Promise((r) => setTimeout(r, intento * 3_000));
    }
  }
  return { ok: false, motivo: ultimo };
}

function vocesInstaladas(): string[] {
  const r = correr("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", COMANDO_LISTAR_VOCES], 60_000);
  if (!r.ok) return [];
  return r.salida.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

function sintetizarSapi(item: ItemSintesis, ruta: string, vozElegida: string): { ok: boolean; motivo?: string } {
  const guion = guionSapi({ ...item, voz: { ...item.voz, nombre: vozElegida } }, ruta);
  const r = correr("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", guion], 180_000);
  if (!r.ok) return { ok: false, motivo: (r.error || r.salida).slice(0, 400) };
  if (!existsSync(ruta) || duracionDe(ruta) <= 0.05) return { ok: false, motivo: "SAPI no dejó un wav audible" };
  return { ok: true };
}

async function sintetizarGemini(item: ItemSintesis, ruta: string): Promise<{ ok: boolean; motivo?: string }> {
  const cuerpo = cuerpoGemini(item);
  try {
    const res = await fetch("http://127.0.0.1:5000/api/tts/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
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

function escribirSrt(pista: Pista, ruta: string): void {
  writeFileSync(ruta, srtDesdePista(pista.subtitulos), "utf8");
}

function hojaDeContacto(video: string, pista: Pista, carpeta: string): { ok: boolean; archivo?: string; motivo?: string } {
  const tiempos = planHojaDeContacto(pista.clips, 12);
  if (!tiempos.length) return { ok: false, motivo: "la pista no tiene clips" };
  const frames: string[] = [];
  tiempos.forEach((t, i) => {
    const salida = path.join(carpeta, `frame-${String(i + 1).padStart(2, "0")}.png`);
    const r = correr("ffmpeg", argumentosFrame(video, t, salida), 60_000);
    if (r.ok && existsSync(salida)) frames.push(salida);
  });
  if (!frames.length) return { ok: false, motivo: "no se pudo extraer ningún frame" };
  const hoja = path.join(carpeta, "hoja-de-contacto.png");
  const columnas = Math.min(4, frames.length);
  const filas = Math.ceil(frames.length / columnas);
  const r = correr("ffmpeg", [
    "-y", "-framerate", "1", "-i", path.join(carpeta, "frame-%02d.png"),
    "-vf", `scale=480:-1,tile=${columnas}x${filas}:padding=8:color=#101010`,
    "-frames:v", "1", hoja,
  ], 120_000);
  return r.ok && existsSync(hoja) ? { ok: true, archivo: hoja } : { ok: false, motivo: (r.error || "tile falló").slice(0, 300) };
}

// ─── Principal ───────────────────────────────────────────────────────────────

async function principal(): Promise<number> {
  if (bandera("voces")) {
    const voces = vocesInstaladas();
    log(voces.length ? voces.join("\n") : "No pude listar voces de SAPI. ¿Está PowerShell disponible?");
    return voces.length ? 0 : 1;
  }

  const rutaGuion = arg("guion");
  if (!rutaGuion || !existsSync(rutaGuion)) {
    log("Falta --guion <archivo.txt>. Copiá guion-ejemplo.txt como punto de partida.");
    return 1;
  }
  const salida = path.resolve(arg("salida", "video-r21.mp4"));
  const carpeta = path.resolve(arg("carpeta", path.join(path.dirname(salida), ".r21-trabajo")));
  mkdirSync(carpeta, { recursive: true });
  mkdirSync(path.dirname(salida), { recursive: true });

  const hayFfmpeg = correr("ffmpeg", ["-version"], 20_000).ok;
  if (!hayFfmpeg) { log("No encuentro ffmpeg en el PATH. Instalalo o agregá su carpeta al PATH."); return 2; }

  const parseo = parsearGuion(readFileSync(rutaGuion, "utf8"));
  if (!parseo.ok || !parseo.guion) {
    log("El guion no se puede usar:");
    for (const e of parseo.errores) log(`  · ${e}`);
    return 1;
  }
  const guion: Guion = parseo.guion;
  guion.fps = Number(arg("fps", String(guion.fps))) || guion.fps;
  guion.ancho = Number(arg("ancho", String(guion.ancho))) || guion.ancho;
  guion.alto = Number(arg("alto", String(guion.alto))) || guion.alto;
  for (const a of parseo.avisos) log(`  aviso: ${a}`);

  log(`Guion «${guion.titulo}» · ${guion.escenas.length} escena(s) · ~${duracionEstimada(guion).toFixed(1)} s estimados · ${guion.ancho}x${guion.alto}@${guion.fps}`);
  log(`Reparto: ${repartoDeVoces(guion).map((r) => `${r.nombre} (${r.lineas}) → ${r.voz.motor}${r.voz.nombre ? `:${r.voz.nombre}` : ""}`).join(" · ")}`);

  // 1) Imágenes
  const medios: MedioRender[] = [];
  let semilla = Number(arg("semilla", "0")) || 0;
  for (const escena of guion.escenas) {
    if (escena.fuente.modo === "subida") {
      const ruta = path.resolve(escena.fuente.ruta ?? "");
      if (!existsSync(ruta)) { log(`  FALLA: la escena «${escena.id}» apunta a un archivo que no existe: ${ruta}`); return 1; }
      medios.push({ escena: escena.id, ruta, tipo: escena.fuente.tipo, duracionFuente: escena.fuente.tipo === "video" ? duracionDe(ruta) : null });
      continue;
    }
    const destino = path.join(carpeta, `${escena.id}.png`);
    const r = await bajarImagen(escena.fuente.prompt ?? "", destino, guion.ancho, guion.alto, escena.fuente.seed ?? semilla++);
    if (!r.ok) { log(`  FALLA generando la imagen de «${escena.id}»: ${r.motivo}`); return 1; }
    medios.push({ escena: escena.id, ruta: destino, tipo: "imagen", duracionFuente: null });
  }

  // 2) Voces
  const motor = bandera("sin-voz") ? "nada" : (arg("tts", "sapi") as "sapi" | "gemini" | "nada");
  const plan = planDeSintesis(guion, { motor, carpeta, defecto: arg("voz") ? { motor: motor === "gemini" ? "gemini" : "sapi", nombre: arg("voz") } : undefined, separador: path.sep });
  if (!plan.ok) { log("El reparto de voces tiene problemas:"); for (const e of plan.errores) log(`  · ${e}`); return 1; }

  const duraciones: Record<string, number> = {};
  if (plan.items.length) {
    let voces: string[] = [];
    if (motor === "sapi") {
      voces = vocesInstaladas();
      if (!voces.length) { log("No pude listar las voces de Windows: probá `npx tsx scripts/video-agente.ts --voces`."); return 1; }
      log(`Voces disponibles: ${voces.join(" · ")}`);
    }
    let fallidas = 0;
    for (const item of plan.items) {
      const ruta = path.join(carpeta, `${item.clave}.wav`);
      let r: { ok: boolean; motivo?: string };
      if (existsSync(ruta) && duracionDe(ruta) > 0.05) {
        r = { ok: true };                       // caché: re-correr no re-sintetiza
      } else if (motor === "sapi") {
        const pedida = item.voz.nombre ?? voces[0];
        const exacta = voces.find((v) => v.toLowerCase() === pedida.toLowerCase());
        const elegida = exacta ?? voces.find((v) => v.toLowerCase().includes(pedida.split(" ").pop()?.toLowerCase() ?? "")) ?? voces[0];
        if (!exacta) log(`  aviso: la voz «${pedida}» no está instalada; «${item.personaje}» usa «${elegida}».`);
        r = sintetizarSapi(item, ruta, elegida);
      } else if (motor === "gemini") {
        r = await sintetizarGemini(item, ruta);
      } else {
        r = { ok: false, motivo: "sin motor de voz" };
      }
      if (!r.ok) { log(`  FALLA sintetizando «${item.clave}»: ${r.motivo}`); fallidas += 1; continue; }
      const d = duracionDe(ruta);
      duraciones[item.clave] = d;
      const base = item.clave.replace(/-p\d+$/, "");
      duraciones[base] = (duraciones[base] ?? 0) + d;
      process.stdout.write(`  voz ${item.clave} (${d.toFixed(2)} s)          \r`);
    }
    process.stdout.write(" ".repeat(60) + "\r");
    if (fallidas) { log(`${fallidas} línea(s) sin voz. No sigo: un video con diálogo incompleto no se entrega.`); return 1; }
  }

  // 3) Pista
  const resueltas = escenasResueltas(guion, duraciones, { permitirEstimacion: bandera("solo-pista") });
  for (const a of resueltas.avisos) log(`  aviso: ${a}`);
  if (resueltas.errores.length) { log("La pista no se puede construir:"); for (const e of resueltas.errores) log(`  · ${e}`); return 1; }

  const armado = construirPista(resueltas.escenas, { fps: guion.fps, ancho: guion.ancho, alto: guion.alto, musica: arg("musica") || undefined });
  for (const a of armado.avisos) log(`  aviso: ${a}`);
  if (!armado.ok || !armado.pista) { log("La pista tiene errores:"); for (const e of armado.errores) log(`  · ${e}`); return 1; }
  const pista = armado.pista;
  log(`Pista: ${pista.clips.length} clip(s) · ${pista.tramos.length} tramo(s) · ${pista.duracion.toFixed(3)} s = ${pista.framesTotales} frames @ ${pista.fps} fps`);

  const rutaSrt = path.join(carpeta, "subtitulos.srt");
  escribirSrt(pista, rutaSrt);

  if (bandera("solo-pista")) {
    writeFileSync(path.join(carpeta, "pista.json"), JSON.stringify(pista, null, 2), "utf8");
    log(`Listo: pista y subtítulos en ${carpeta}. No se renderizó (--solo-pista).`);
    return 0;
  }

  // 4) Render
  const modoSubs = (arg("subtitulos", "quemar") as "quemar" | "mux" | "no");
  const wavs: Record<string, string> = {};
  for (const t of pista.tramos) if (!t.silencio) wavs[t.clave] = path.join(carpeta, `${t.clave}.wav`);

  const armar = (sinMovimiento: boolean) => comandoRender(pista, {
    salida,
    medios,
    wavs,
    calidad: (arg("calidad", "final") as "final" | "proxy"),
    musica: arg("musica") || undefined,
    volumenMusica: Number(arg("volumen-musica", "0.18")) || 0.18,
    subtitulos: modoSubs === "no" ? { modo: "no" } : modoSubs === "mux" ? { modo: "mux", ruta: rutaSrt } : { modo: "quemar", ruta: rutaSrt },
    sinMovimiento,
  });

  let cmd = armar(false);
  if (!cmd.ok) { log("El render no se pudo armar:"); for (const e of cmd.errores) log(`  · ${e}`); return 1; }
  if (tieneShortest(cmd.argumentos)) { log("La línea contenía -shortest: abortado a propósito."); return 1; }

  log(`Renderizando ${cmd.duracion.toFixed(2)} s…`);
  let render = correr("ffmpeg", ["-hide_banner", "-loglevel", "warning", ...cmd.argumentos], 3_600_000);
  if (!render.ok && /zoompan|Error reinitializing|Invalid argument/i.test(render.error) && pista.clips.some((c) => c.movimiento)) {
    log("El movimiento (zoompan) falló en este ffmpeg: reintento sin movimiento.");
    cmd = armar(true);
    render = correr("ffmpeg", ["-hide_banner", "-loglevel", "warning", ...cmd.argumentos], 3_600_000);
  }
  if (!render.ok) {
    log("ffmpeg falló. Últimas líneas:");
    log(render.error.trim().split(/\r?\n/).slice(-12).join("\n"));
    return 1;
  }

  // 5) Verificación
  const info = interpretarFfprobe(ffprobeJson(salida));
  if (!info.ok || !info.real) { log(`No pude leer el MP4 resultante: ${info.error}`); return 1; }
  const real: Real = info.real;
  const chequeos = verificarSalida(
    { duracion: pista.duracion, ancho: pista.ancho, alto: pista.alto, fps: pista.fps, tieneAudio: pista.tramos.some((t) => !t.silencio) },
    real,
  );
  log("");
  log(resumenVerificacion(chequeos));

  const hoja = hojaDeContacto(salida, pista, carpeta);
  const onda = path.join(carpeta, "onda.png");
  correr("ffmpeg", argumentosWaveform(salida, onda), 120_000);

  const informe = [
    `# Informe del video — ${guion.titulo}`,
    "",
    `- **Salida:** ${salida}`,
    `- **Duración:** ${real.duracion.toFixed(3)} s (pista: ${pista.duracion.toFixed(3)} s, ${pista.framesTotales} frames @ ${pista.fps} fps)`,
    `- **Cuadro:** ${real.ancho}x${real.alto} · ${real.codecVideo} · ${real.codecAudio} · ${real.bitrateKbps} kb/s`,
    `- **Escenas:** ${pista.clips.length} · **Tramos de audio:** ${pista.tramos.length}`,
    `- **Veredicto:** ${todoVerde(chequeos) ? "VERIFICADO" : "HAY FALLAS"}`,
    "",
    "## Comprobaciones",
    "",
    ...chequeos.map((c) => `- ${c.ok ? "OK" : "FALLA"} · **${c.nombre}**: ${c.detalle}`),
    "",
    "## Reparto",
    "",
    ...repartoDeVoces(guion).map((r) => `- ${r.nombre}: ${r.lineas} línea(s) · ${r.voz.motor}${r.voz.nombre ? ` «${r.voz.nombre}»` : ""}`),
    "",
    "## Archivos de trabajo",
    "",
    `- Pista y subtítulos: \`${rutaSrt}\``,
    hoja.ok ? `- Hoja de contacto: \`${hoja.archivo}\`` : `- Hoja de contacto: no se pudo (${hoja.motivo})`,
    existsSync(onda) ? `- Onda: \`${onda}\`` : "- Onda: no se pudo",
    "",
    "## Línea de render (reproducible a mano)",
    "",
    "```",
    lineaRender(cmd.argumentos), // se guarda para que el render sea auditable
    "```",
    "",
    `Escenas generadas: ${guion.escenas.filter((e) => e.fuente.modo === "generada").length} · escenas con archivo propio: ${guion.escenas.filter((e) => e.fuente.modo === "subida").length}`,
    `Carpeta de trabajo: \`${carpeta}\``,
  ].join("\n");
  const rutaInforme = path.join(path.dirname(salida), "INFORME-VIDEO-R21.md");
  writeFileSync(rutaInforme, informe, "utf8");

  log("");
  log(`Informe: ${rutaInforme}`);
  log(`Video:   ${salida}`);
  const verde = todoVerde(chequeos);
  log(todoVerde(chequeos) ? "VEREDICTO: VIDEO VERIFICADO" : "VEREDICTO: HAY FALLAS (mirá el informe)");
  return verde ? 0 : 1;
}

principal()
  .then((codigo) => process.exit(codigo))
  .catch((e) => { console.error("Error inesperado:", e); process.exit(1); });
