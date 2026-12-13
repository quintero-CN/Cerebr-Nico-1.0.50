/** R53: detectar transcript inválido ANTES de enviar al proveedor; no inventar resultados. */
export function errorTranscriptTools(mensajes: any[]): string | null {
 let pendientes=new Set<string>();
 for(const m of mensajes){
  if(m?.role==='tool'){
   if(!pendientes.has(m.tool_call_id))return 'Respuesta de herramienta huérfana o duplicada: '+String(m.tool_call_id);
   pendientes.delete(m.tool_call_id);continue;
  }
  if(pendientes.size)return 'Faltan respuestas contiguas para tool_call_id: '+[...pendientes].join(', ');
  if(m?.role==='assistant'&&Array.isArray(m.tool_calls)&&m.tool_calls.length){
   const ids=m.tool_calls.map((t:any)=>t?.id);
   if(ids.some((id:any)=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length)return 'IDs de llamadas vacíos o duplicados.';
   pendientes=new Set(ids);
  }
 }
 return pendientes.size?'Faltan respuestas para tool_call_id: '+[...pendientes].join(', '):null;
}
