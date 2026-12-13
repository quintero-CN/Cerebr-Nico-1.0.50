/** Cierre local honesto: content visible o llamadas reales, nunca thinking como respuesta. */
export function diagnosticoSalidaLocal(modelo: string, resp: any = {}): string {
  const thinking = typeof resp?.message?.thinking === "string" ? resp.message.thinking.length : 0;
  const motivo = typeof resp?.done_reason === "string" ? resp.done_reason : "sin motivo informado";
  return `Ollama devolvió una salida sin texto visible ni llamadas de herramienta para "${modelo}". ` +
    `Fin: ${motivo}; tokens de salida: ${Number.isFinite(resp?.eval_count) ? resp.eval_count : "no informados"}; ` +
    `caracteres de thinking: ${thinking}. No se considera respuesta correcta ni ejecución. ` +
    (motivo === "length" ? "El límite de salida pudo agotarse antes de la respuesta visible; no se reintenta automáticamente." : "Se conserva el plan y no se reintenta automáticamente.");
}
export function validarRespuestaLocal(resp: any, modelo: string): void {
  if (resp?.error) throw new Error(`Ollama (${modelo}): ${String(resp.error)}`);
  const msg = resp?.message;
  if (typeof msg?.content === "string" && msg.content.trim()) return;
  // Los argumentos y nombres se validan en el ejecutor existente: aquí no se inventa una llamada.
  if (Array.isArray(msg?.tool_calls) && msg.tool_calls.length > 0) return;
  const motivo = diagnosticoSalidaLocal(modelo, resp);
  console.warn(`[salida-local] ${motivo}`);
  throw new Error(motivo);
}
