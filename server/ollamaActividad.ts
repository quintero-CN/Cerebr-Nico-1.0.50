import { colaInferenciaLocal } from "./colaLocal";
/** Coordinación local: cancelar solicitudes reales y dar prioridad al chat.
 * No mata procesos ni descarga modelos sin una orden explícita del usuario. */
const chats = new Map<symbol, () => void>();
const embeds = new Set<AbortController>();
let pausaHasta = 0;
export function registrarChatOllama(cancelar: () => void): () => void {
  const id = Symbol('chat'); chats.set(id, cancelar);
  for (const c of embeds) c.abort(new Error('Vectorización interrumpida: prioridad del chat local'));
  return () => { chats.delete(id); };
}
export function cancelarChatsOllama(): number {
  const activos = [...chats.values()];
  for (const cancelar of activos) cancelar();
  return activos.length;
}
export function pausarEmbeddingsOllama(ms = 60000): void {
  pausaHasta = Math.max(pausaHasta, Date.now() + ms);
  for (const c of embeds) c.abort(new Error('Vectorización pausada por expulsión de RAM'));
}
export function estadoActividadOllama() {
  return { chats: chats.size, embeddings: embeds.size, pausaHasta, embeddingsPausados: chats.size > 0 || Date.now() < pausaHasta || process.env.CN_EMBED_COMPARTIR_OLLAMA === '0' };
}
export async function conPrioridadChat<T>(signal: AbortSignal | undefined, trabajo: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (estadoActividadOllama().embeddingsPausados) throw new Error('Vectorización pausada: prioridad del chat o CN_EMBED_COMPARTIR_OLLAMA=0');
  const c = new AbortController();
  const abortar = () => c.abort(signal?.reason);
  if (signal?.aborted) abortar(); else signal?.addEventListener('abort', abortar, { once: true });
  embeds.add(c);
  try { return await colaInferenciaLocal.ejecutar("fondo", "embeddings", c.signal, () => trabajo(c.signal)); }
  finally { embeds.delete(c); signal?.removeEventListener('abort', abortar); }
}
