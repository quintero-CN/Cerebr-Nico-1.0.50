/** Acumula datos reales; no interpreta ni ejecuta herramientas. */
export function crearAcumuladorOllama1050() {
  let content = '', thinking = '';
  const tool_calls: unknown[] = [];
  let terminado = false;
  return {
    agregar(d: any) {
      if (terminado) return;
      if (d?.error) throw new Error(String(d.error));
      if (typeof d?.message?.content === 'string') content += d.message.content;
      if (typeof d?.message?.thinking === 'string') thinking += d.message.thinking;
      if (Array.isArray(d?.message?.tool_calls)) tool_calls.push(...d.message.tool_calls);
      if (d?.done === true) terminado = true;
    },
    get terminado() { return terminado; },
    get content() { return content; },
    get thinking() { return thinking; },
    get herramientas() { return tool_calls; },
    respuesta(d: any) { return {...d, message: {...d?.message, content, thinking, tool_calls: [...tool_calls]}}; }
  };
}
