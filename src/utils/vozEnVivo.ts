import { limpiarFormatoVozR7 } from "./formatoVozR7";
/** R55: segmentación incremental, sin tocar el texto guardado; lee código, no pensamiento privado. */
export function textoParaVozEnVivo(raw:string):string {
 // Se oculta únicamente pensamiento privado y delimitadores de las vallas.
 // El contenido de código (también HTML, operadores y bloque sin cerrar) se lee.
 return raw.replace(/<think\b[^>]*>[\s\S]*?(?:<\/think>|$)/gi,'')
 .replace(/(?:`{3,}|~{3,})[a-zA-Z0-9_-]*(?:\r?\n|$)/g,' ')
 .replace(/`{3,}|~{3,}/g,' ')
 .replace(/\s+/g,' ').trim();
}
export function crearSegmentadorVoz(){
 let consumido='';
 return { extraer(raw:string,final=false,forzar=false):string[]{
  const limpio=textoParaVozEnVivo(raw);
  if(!limpio.startsWith(consumido))throw new Error('El texto ya leído cambió; voz pausada para no repetir ni inventar.');
  let resto=limpio.slice(consumido.length),salida:string[]=[];
  while(resto.trim()){
   const frase=/[.!?…](?=\s|$)/.exec(resto);let n=frase?frase.index+1:0;
   if(n>220||(!n&&resto.length>=160))n=resto.lastIndexOf(' ',220);
   if(!n&&forzar&&resto.length>=25)n=resto.lastIndexOf(' ');
   if(!n&&final)n=resto.length;
   if(n<=0)break;
   const parte=resto.slice(0,n);consumido+=parte;resto=resto.slice(n);if(parte.trim()){const hablado=limpiarFormatoVozR7(parte).trim();if(hablado)salida.push(hablado);}
  }
  return salida;
 },reiniciar(){consumido='';}};
}
