/**
 * CerebroNico IDE - Carpeta de chats guardados (v3.3)
 * ============================================================
 * Lógica pura de la carpeta de chats (sin React): generación de IDs,
 * títulos derivados y archivado. Extraída de App.tsx para que el
 * componente sólo orqueste estado y estos helpers puedan probarse solos.
 */

import type { ChatMessage, SavedChat } from "../types";

/** Título legible a partir del primer mensaje del usuario. */
export function deriveChatTitle(msgs: ChatMessage[]): string {
  const firstUser = msgs.find((m) => m.role === "user");
  if (!firstUser) return "Chat sin título";
  const clean = firstUser.content.replace(/\s+/g, " ").trim();
  if (!clean) return "Adjuntos sin texto";
  return clean.length > 46 ? clean.slice(0, 46) + "…" : clean;
}

/** ID único para un chat guardado. */
export function makeChatId(): string {
  return "chat-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
}

/**
 * Construye el SavedChat listo para archivar.
 * Devuelve null si la conversación está vacía (nada que guardar).
 */
export function buildArchivedChat(
  messages: ChatMessage[],
  title?: string
): SavedChat | null {
  if (messages.length === 0) return null;
  return {
    id: makeChatId(),
    title: (title && title.trim()) || deriveChatTitle(messages),
    createdAt: messages[0]?.timestamp || Date.now(),
    updatedAt: messages[messages.length - 1]?.timestamp || Date.now(),
    messages,
  };
}

/**
 * v1.0.44 · LA FIRMA DE UN HILO
 * =============================
 * 🐞 «los borro y se van acumulando» (Mario, 21/11). `buildArchivedChat` crea
 * un id NUEVO cada vez que se archiva, así que abrir un chat guardado archivaba
 * otra vez el hilo actual con otro id: dos copias del mismo contenido, y a la
 * siguiente apertura, tres. La carpeta crecía sola.
 *
 * La firma compara el contenido completo; el primer id estable identifica la conversación.
 * Dos copias con la misma firma son la misma conversación, se llamen como se
 * llamen.
 */
export function firmaDeHilo(messages: ChatMessage[]): string {
  if (!messages.length) return "";
  return JSON.stringify(messages);
}

/**
 * Archiva el hilo actual SIN duplicar: si ya hay un chat guardado con la misma
 * firma, se actualiza ese (misma id, `updatedAt` nuevo) en vez de crear otro.
 * De paso, el chat recién guardado pasa al frente, que es lo que el usuario
 * espera ver.
 */
export function archivarSinDuplicar(
  previos: SavedChat[],
  messages: ChatMessage[],
  title?: string
): SavedChat[] {
  const archived = buildArchivedChat(messages, title);
  if (!archived) return previos;
  const firma = firmaDeHilo(archived.messages);
  // El primer mensaje identifica el hilo aunque se agreguen turnos o se edite
  // texto del mismo tamaño. Sin id estable sólo se deduplica contenido exacto.
  const primero = messages[0];
  const existente = previos.find((c) => firmaDeHilo(c.messages) === firma ||
    (!!primero.id && c.messages[0]?.id === primero.id && c.messages[0]?.role === primero.role));
  if (!existente) return [archived, ...previos];
  const actualizado: SavedChat = {
    ...existente,
    title: title?.trim() || existente.title || archived.title,
    updatedAt: Math.max(Date.now(), (existente.updatedAt || 0) + 1, archived.updatedAt),
    messages: archived.messages,
  };
  return [actualizado, ...previos.filter((c) => c.id !== existente.id)];
}

/** Limpiar descarta únicamente el hilo activo, incluidas sus copias archivadas. */
export function descartarHiloActual(previos: SavedChat[], messages: ChatMessage[], at = Date.now()) {
  const firma = firmaDeHilo(messages), primero = messages[0];
  const coincide = (c: SavedChat) => !!primero && (
    (!!primero.id && c.messages[0]?.id === primero.id && c.messages[0]?.role === primero.role) ||
    firmaDeHilo(c.messages) === firma);
  const retirados = previos.filter(coincide);
  return {
    chats: previos.filter(c => !coincide(c)),
    eliminados: retirados.map(c => ({id:c.id, at:Math.max(at, c.updatedAt || 0)})),
  };
}
