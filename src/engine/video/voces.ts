/**
 * voces.ts — UN PERSONAJE, UNA VOZ (R21)
 * =====================================
 *
 * El diálogo es lo que hace que un video parezca video y no una presentación de
 * diapositivas. Para eso hace falta que cada línea salga con la voz de SU
 * personaje, y que la voz sea la misma en todo el trabajo.
 *
 * Tres motores, en orden de disponibilidad:
 *
 *   · `sapi`   — System.Speech de Windows (PowerShell). Offline, gratis, sin
 *                clave, y con las voces que el usuario ya tenga instaladas.
 *                Devuelve WAV PCM: exactamente lo que ffmpeg necesita.
 *   · `gemini` — /api/tts/gemini de CerebroNico. Mejor calidad, requiere clave y
 *                el servidor arriba. Es el mismo endpoint que ya usa el chat:
 *                no se duplica el motor de voz, se lo reutiliza.
 *   · `nada`   — sin voz: la pista queda muda y se declara, no se finge.
 *
 * PURIDAD: criterio puro. Acá se decide QUIÉN habla y CÓMO se le pide la voz;
 * ejecutar PowerShell o llamar al endpoint es del orquestador
 * (`scripts/video-agente.ts`), no de este archivo.
 */

import type { Guion, LineaGuion, MotorVoz, Personaje, VozAsignada } from "./guion";

export interface VozResuelta extends VozAsignada {
  motor: MotorVoz;
  /** Por qué se eligió esta voz (para el informe, no para el usuario final). */
  origen: "personaje" | "narrador" | "defecto" | "sin-voz";
}

export interface ItemSintesis {
  clave: string;
  escena: string;
  personaje: string;
  texto: string;
  voz: VozResuelta;
  /** Ruta donde el orquestador debe dejar el wav. */
  ruta: string;
}

export interface PlanSintesis {
  ok: boolean;
  items: ItemSintesis[];
  errores: string[];
  avisos: string[];
}

/** Voces de SAPI que suelen estar en un Windows en español. No se asume: se prueba. */
export const VOCES_SAPI_CONOCIDAS = [
  "Microsoft Sabina Desktop",
  "Microsoft Helena Desktop",
  "Microsoft Laura Desktop",
  "Microsoft Pablo Desktop",
  "Microsoft Raul Desktop",
  "Microsoft David Desktop",
  "Microsoft Zira Desktop",
];

/** Limpia lo que el modelo escribe y que una voz leería como basura. */
export function limpiarParaVoz(texto: string): string {
  return texto
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]*)\*\*/g, "$1")
    .replace(/\*([^*]*)\*/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#_>]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Corta un texto largo en pedazos que el motor de voz digiera, respetando
 * frases. Se concatenan después: el corte no debe oírse.
 */
export function partirParaVoz(texto: string, maximo = 480): string[] {
  const limpio = limpiarParaVoz(texto);
  if (limpio.length <= maximo) return limpio ? [limpio] : [];
  const frases = limpio.match(/[^.!?…]+[.!?…]*\s*/g) ?? [limpio];
  const partes: string[] = [];
  let actual = "";
  for (const f of frases) {
    if ((actual + f).length > maximo && actual) { partes.push(actual.trim()); actual = ""; }
    if (f.length > maximo) {
      // Una sola frase gigante: se corta por comas y, si no alcanza, por longitud.
      for (const trozo of f.split(/(?<=,)\s+/)) {
        if ((actual + trozo).length > maximo && actual) { partes.push(actual.trim()); actual = ""; }
        if (trozo.length > maximo) {
          for (let i = 0; i < trozo.length; i += maximo) partes.push(trozo.slice(i, i + maximo).trim());
        } else actual += trozo + " ";
      }
      continue;
    }
    actual += f;
  }
  if (actual.trim()) partes.push(actual.trim());
  return partes.filter(Boolean);
}

/**
 * Resuelve la voz de un personaje con fallback declarado: si el personaje no
 * tiene voz, hereda la del narrador; si tampoco, la de defecto. Si no hay
 * ninguna, se dice —no se inventa una voz robótica en silencio—.
 */
export function resolverVoz(guion: Guion, personajeId: string, defecto?: VozAsignada): VozResuelta {
  const personaje = guion.personajes.find((p) => p.id === personajeId);
  if (personaje?.voz) return { ...personaje.voz, motor: personaje.voz.motor, origen: "personaje" };

  const narrador = guion.personajes.find((p) => p.id === "narrador");
  if (narrador?.voz) return { ...narrador.voz, motor: narrador.voz.motor, origen: "narrador" };

  if (defecto) return { ...defecto, motor: defecto.motor, origen: "defecto" };
  return { motor: "nada", origen: "sin-voz" };
}

/** Normaliza el nombre de la voz: SAPI distingue mayúsculas y espacios. */
export function nombreVozSapi(voz: VozAsignada): string {
  const pedido = (voz.nombre ?? "").trim();
  if (!pedido) return VOCES_SAPI_CONOCIDAS[0];
  const exacta = VOCES_SAPI_CONOCIDAS.find((v) => v.toLowerCase() === pedido.toLowerCase());
  return exacta ?? pedido;
}

/**
 * Plan de síntesis: una línea del guion = un wav = un tramo de la pista.
 * El nombre del archivo sale del id de la línea, así re-sintetizar no pisa audio
 * de otra corrida y borrar la carpeta temporal es seguro.
 */
export function planDeSintesis(
  guion: Guion,
  opciones: { motor: MotorVoz; carpeta: string; defecto?: VozAsignada; separador?: string },
): PlanSintesis {
  const sep = opciones.separador ?? "/";
  const errores: string[] = [];
  const avisos: string[] = [];
  const items: ItemSintesis[] = [];

  if (opciones.motor === "nada") {
    return { ok: true, items: [], errores: [], avisos: ["Sin motor de voz: el video va a salir mudo."] };
  }

  for (const escena of guion.escenas) {
    for (const linea of escena.lineas) {
      agregar(escena.id, linea);
    }
  }

  function agregar(escenaId: string, linea: LineaGuion) {
    const voz = resolverVoz(guion, linea.personaje, opciones.defecto);
    if (voz.motor === "nada") {
      errores.push(`La línea «${linea.id}» no tiene voz: el personaje «${linea.personaje}» no declara ninguna y no hay voz por defecto.`);
      return;
    }
    if (voz.motor === "sapi" && voz.origen === "sin-voz") {
      errores.push(`La línea «${linea.id}»: SAPI necesita un nombre de voz y no hay ninguno.`);
      return;
    }
    const partes = partirParaVoz(linea.texto);
    if (!partes.length) { errores.push(`La línea «${linea.id}» quedó vacía al limpiar el texto.`); return; }
    if (partes.length > 1) avisos.push(`La línea «${linea.id}» se parte en ${partes.length} pedidos de voz y se vuelven a unir.`);
    partes.forEach((texto, i) => {
      const clave = partes.length > 1 ? `${linea.id}-p${i + 1}` : linea.id;
      items.push({
        clave,
        escena: escenaId,
        personaje: linea.personaje,
        texto,
        voz,
        ruta: `${opciones.carpeta}${sep}${clave}.wav`,
      });
    });
  }

  return { ok: errores.length === 0, items, errores, avisos };
}

/** Escapa texto para meterlo en SSML sin romper el XML. */
export function escaparSsml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * SSML de una línea. El tono es lo que separa dos personajes que comparten la
 * misma voz del sistema: sin tono, dos personajes suenan igual y el diálogo se
 * vuelve un monólogo con puntuación rara.
 */
export function ssmlDeLinea(item: ItemSintesis): string {
  const vel = Math.max(-10, Math.min(10, Math.round(item.voz.velocidad ?? 0)));
  const tono = Math.max(-50, Math.min(50, Math.round(item.voz.tono ?? 0)));
  const pctVel = vel === 0 ? "0%" : `${vel > 0 ? "+" : "-"}${Math.abs(vel) * 10}%`;
  const pctTono = `${tono >= 0 ? "+" : "-"}${Math.abs(tono)}%`;
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="es-ES"><prosody rate="${pctVel}" pitch="${pctTono}">${escaparSsml(item.texto)}</prosody></speak>`;
}

/**
 * Script de PowerShell que sintetiza un wav con SAPI. Se devuelve como texto: el
 * orquestador lo ejecuta con `powershell -NoProfile -ExecutionPolicy Bypass`.
 * Se usa `SpeakSsml` porque `Rate` solo no da tono.
 */
export function guionSapi(item: ItemSintesis, rutaWav: string): string {
  const voz = nombreVozSapi(item.voz).replace(/'/g, "''");
  const destino = rutaWav.replace(/'/g, "''");
  const ssml = ssmlDeLinea(item).replace(/'/g, "''");
  return [
    "Add-Type -AssemblyName System.Speech",
    "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
    `$s.SelectVoice('${voz}')`,
    `$s.SetOutputToWaveFile('${destino}')`,
    `$s.SpeakSsml('${ssml}')`,
    "$s.Dispose()",
  ].join("; ");
}

/** Lista de voces instaladas, para que el usuario elija sin adivinar. */
export const COMANDO_LISTAR_VOCES =
  "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }";

/** Cuerpo del pedido a /api/tts/gemini (mismo contrato que usa el chat). */
export function cuerpoGemini(item: ItemSintesis): { text: string; voice: string } {
  return { text: item.texto, voice: (item.voz.nombre ?? "Kore").trim() };
}

/** Resumen del reparto: quién habla, cuántas líneas y con qué voz. */
export function repartoDeVoces(guion: Guion, defecto?: VozAsignada): Array<{ personaje: string; nombre: string; lineas: number; voz: VozResuelta }> {
  return guion.personajes.map((p: Personaje) => ({
    personaje: p.id,
    nombre: p.nombre,
    lineas: guion.escenas.reduce((s, e) => s + e.lineas.filter((l) => l.personaje === p.id).length, 0),
    voz: resolverVoz(guion, p.id, defecto),
  }));
}
