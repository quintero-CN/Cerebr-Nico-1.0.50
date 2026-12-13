/** Altura del campo controlado: vacío = una línea, texto = hasta cinco.
 * scrollHeight del placeholder no es contenido escrito por el usuario.
 */
export function alturaCompositor(valor: string, scrollHeight: number, lineHeight: number, padding: number, borde=0): number {
  const linea=Number.isFinite(lineHeight)&&lineHeight>0?lineHeight:24;
  const extra=Math.max(0,padding)+Math.max(0,borde);
  const minimo=Math.ceil(linea+extra);
  if(!String(valor||'').trim())return minimo;
  const maximo=Math.ceil(linea*5+extra);
  return Math.max(minimo,Math.min(Math.ceil(scrollHeight+borde),maximo));
}
export function ajustarAlturaCompositor(ta: HTMLTextAreaElement): void {
  const cs=getComputedStyle(ta);
  const numero=(x:string)=>Number.parseFloat(x)||0;
  const linea=numero(cs.lineHeight)||numero(cs.fontSize)*1.5||24;
  const padding=numero(cs.paddingTop)+numero(cs.paddingBottom);
  const borde=numero(cs.borderTopWidth)+numero(cs.borderBottomWidth);
  ta.style.height='0px'; // medir contenido actual, no conservar altura anterior
  const alto=alturaCompositor(ta.value,ta.scrollHeight,linea,padding,borde);
  ta.style.maxHeight=Math.ceil(linea*5+padding+borde)+'px';
  ta.style.height=alto+'px';
  ta.style.overflowY=ta.value.trim() && ta.scrollHeight+borde>alto?'auto':'hidden';
}
