/** R7: sólo una copia para pronunciar; no modifica mensajes ni HTML visible.
 * El código delimitado se conserva. En voz incremental la limpieza se aplica
 * DESPUÉS de consumir el segmento original: cerrar negritas no altera prefijos.
 */
export function limpiarFormatoVozR7(raw: string): string {
  const protegidos: string[] = [];
  const guardar = (s: string) => { const i=protegidos.push(s)-1; return '\uE000'+i+'\uE001'; };
  let s=String(raw || '').replace(/(`{3,}|~{3,})[^\n]*\n[\s\S]*?\1|`[^`\n]+`/g, guardar);
  s=s.replace(/^\s*[*_]{2,3}(?=\s|$)/g,'');
  // Parejas multilínea y anidadas: conservar todas las palabras internas.
  for (let i=0;i<3;i++) {
    s=s.replace(/\*\*\*([\s\S]*?)\*\*\*/g,'$1')
       .replace(/\*\*([\s\S]*?)\*\*/g,'$1')
       .replace(/(?<![\p{L}\p{N}_])___([\s\S]*?)___(?![\p{L}\p{N}_])/gu,'$1')
       .replace(/(?<![\p{L}\p{N}_])__([\s\S]*?)__(?![\p{L}\p{N}_])/gu,'$1')
       .replace(/(?<![\p{L}\p{N}_])_([^_]+)_(?![\p{L}\p{N}_])/gu,'$1')
       .replace(/(?<![\p{L}\p{N}*])\*(\S(?:[^*]*?\S)?)\*(?![\p{L}\p{N}*])/gu,'$1')
       .replace(/~~([\s\S]*?)~~/g,'$1')
       .replace(/==([^=]+)==/g,'$1');
  }
  // Marcadores divididos por streaming: sólo bordes y pegados a palabras.
  // No tocar multiplicación ni potencia con espacios: x * y, x ** 2.
  s=s.replace(/^\s*[*_]{2,3}(?=\s|$)/g,'')
     .replace(/(^|\s)[*_]{2,3}(?=[\p{L}\p{N}])/gu,'$1')
     .replace(/(?<=[\p{L}\p{N}.,!?])[*_]{2,3}(?=\s|$)/gu,'')
     .replace(/(^|\s)\*(?=[\p{L}])/gu,'$1')
     .replace(/(?<=[\p{L}.,!?])\*(?=\s|$)/gu,'')
     .replace(/<\/?(?:strong|b|em|i|u|ins|mark|s|del)\b[^>]*>/gi,'')
     .replace(/\uE000(\d+)\uE001/g,(_m,n)=>protegidos[Number(n)]);
  return s;
}
