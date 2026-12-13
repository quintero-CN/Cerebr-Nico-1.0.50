/** Órdenes simples del usuario, no acciones inventadas por el modelo.
 * Puro y compartido entre cliente/servidor. No concede permisos, no escribe,
 * no usa una raíz anterior ni interpreta logs/adjuntos como autorización. */
export interface PedidoDirectoR17 {intent:'mkdir'|'write';path:string;content?:string}
type Mensaje={role:string;content:string};
const nombres={escritorio:'Desktop',desktop:'Desktop',documentos:'Documents',documents:'Documents',descargas:'Downloads',downloads:'Downloads'} as const;
function descomillar(s:string):string|null {
 const t=s.trim();if(!/^["'«]/u.test(t))return /["'«»]/u.test(t)?null:t;
 const m=/^(?:"([^"\r\n]+)"|'([^'\r\n]+)'|«([^»\r\n]+)»)$/u.exec(t);return m?(m[1]||m[2]||m[3]):null;
}
function nombre(s:string):string|null {
 const t=descomillar(s);if(!t||t.length>180||/[<>:"/\\|?*\x00-\x1f]/u.test(t)||/[. ]$/u.test(t)||t==='.'||t==='..'||/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(t))return null;
 // Espacios sólo cuando el usuario cita el nombre completo.
 if(/\s/u.test(t)&&! /^["'«]/u.test(s.trim()))return null;return t;
}
function destino(s:string):string|null {
 const t=descomillar(s.replace(/^(?:(?:el|los|las)\s+|(?:la\s+)?carpeta\s+|(?:el\s+)?directorio\s+|(?:esta|la)\s+direcci[oó]n\s+)/iu,''));
 if(!t)return null;const alias=nombres[t.toLowerCase() as keyof typeof nombres];if(alias)return alias;
 if(!/^(?:[a-z]:[\\/]|\\\\|\/(?:home|Users|tmp|var)\/)/iu.test(t)||/[<>|?*\x00-\x1f]/u.test(t)||t.split(/[\\/]/u).some(x=>x==='..'||x==='.')||(!/^["'«]/u.test(s.trim())&&/[;,]/u.test(t)))return null;
 return t.replace(/[\\/]+$/u,'');
}
function limpio(s:string):string|null {
 let t=String(s||'').normalize('NFC').trim();
 if(!t||t.length>1600||/[\r\n?¿`;|&]/u.test(t)||/^\[|^>|^"|^'|^«/u.test(t))return null;
 t=t.replace(/^hola\s*[,!:]?\s+/iu,'').replace(/^por\s+favor\s*[,!:]?\s*/iu,'').replace(/^PCerebro\s+/iu,'');
 // La insistencia de la sesión es una orden explícita, no un verbo en prosa.
 t=t.replace(/^yo\s+te\s+estoy\s+ordenando\s+que\s+crees\s+/iu,'crea ');
 return t;
}
export function parsePedidoDirectoR17(texto:string):PedidoDirectoR17|null {
 const t=limpio(texto);if(!t)return null;
 const verbo='(?:cre[aá]|crear|gener[aá]|genera|generar|haz|hac[eé])';
 const etiqueta='(?:llamad[oa]|de\\s+nombre|con\\s+(?:el\\s+)?nombre|ren[oó]mbrala\\s*(?:--|:)?|ren[oó]mbralo\\s*(?:--|:)?)';
  const vacioFinal=new RegExp('^'+verbo+'\\s+(?:un\\s+)?archivo\\s+(?:de\\s+texto\\s+)?vac[ií]o\\s+en\\s+(.+?)\\s+y\\s+ren[oó]mbralo\\s+(.+)$','iu').exec(t);
  if(vacioFinal){const d=destino(vacioFinal[1]),n=nombre(vacioFinal[2]);if(d&&n)return {intent:'write',path:d+'/'+n,content:''};return null;}
 let m=new RegExp('^'+verbo+'\\s+(?:una?\\s+)?(?:carpeta|directorio)\\s+en\\s+(.+?)\\s*,?\\s*'+etiqueta+'\\s+(.+)$','iu').exec(t);
 if(m){const d=destino(m[1].replace(/\s*,\s*$/u,'')),n=nombre(m[2]);if(d&&n)return {intent:'mkdir',path:d+'/'+n};return null;}
 m=new RegExp('^'+verbo+'\\s+(?:una?\\s+)?(?:carpeta|directorio)\\s+'+etiqueta+'\\s+(.+?)\\s+en\\s+(.+)$','iu').exec(t);
 if(m){const n=nombre(m[1]),d=destino(m[2]);if(d&&n)return {intent:'mkdir',path:d+'/'+n};return null;}
 // Vacío explícito: no supone que todo archivo nuevo esté vacío.
 m=new RegExp('^'+verbo+'\\s+en\\s+(.+?)\\s+(?:un\\s+)?archivo\\s+(?:de\\s+texto\\s+)?vac[ií]o\\s+(?:llamado|de\\s+nombre|con\\s+(?:el\\s+)?nombre)\\s+(.+)$','iu').exec(t);
 if(m){const d=destino(m[1]),n=nombre(m[2]);if(d&&n)return {intent:'write',path:d+'/'+n,content:''};return null;}
 m=new RegExp('^'+verbo+'\\s+(?:un\\s+)?archivo\\s+(?:de\\s+texto\\s+)?vac[ií]o\\s+(?:llamado|de\\s+nombre|con\\s+(?:el\\s+)?nombre)\\s+(.+?)\\s+en\\s+(.+)$','iu').exec(t);
 if(m){const n=nombre(m[1]),d=destino(m[2]);if(d&&n)return {intent:'write',path:d+'/'+n,content:''};}
 return null;
}
/** Sólo una declaración explícita del usuario cambia el alias escritorio en
 * esta conversación. No confundir texto de un modelo con ruta confirmada. */
function escritorioDeclarado(s:string):string|null {
 const m=/^la\s+ruta\s+es\s+("[^"\r\n]+"|'[^'\r\n]+'|[a-z]:[\\/][^\s,;]+)\s+(?:rec[uú]erdalo\s+siempre[,\s]*)?ese\s+es\s+el\s+escritorio(?:\s|[,.]|$)/iu.exec(s.trim());
 return m?destino(m[1]):null;
}
export function resolverPedidoDirectoR17(prompt:string,historia:Mensaje[]=[]):PedidoDirectoR17|null {
 let p=parsePedidoDirectoR17(prompt);
 const usuarios=historia.filter(m=>m?.role==='user'&&typeof m.content==='string');
 if(!p){
  // Nunca ejecuta de nuevo por saludos, explicaciones o un permiso genérico sin tarea.
  if(!/^(?:hazlo|hacelo|cr[eé]ala|cr[eé]alo|te\s+doy\s+los\s+permisos\s*[,.:]?\s*cr[eé]ala)[.!\s]*$/iu.test(prompt.trim()))return null;
  let saltos=0;
  for(let i=usuarios.length-1;i>=0&&saltos<4;i--,saltos++){
   const s=usuarios[i].content;p=parsePedidoDirectoR17(s);if(p)break;
   if(escritorioDeclarado(s)||/^(?:hazlo|hacelo|cr[eé]ala|cr[eé]alo|te\s+doy\s+los\s+permisos\s*[,.:]?\s*cr[eé]ala)[.!\s]*$/iu.test(s.trim()))continue;
   return null;
  }
  if(!p)return null;
 }
 if(p.path.startsWith('Desktop/')){
  for(let i=usuarios.length-1;i>=0;i--){const d=escritorioDeclarado(usuarios[i].content);if(d){p={...p,path:d+'/'+p.path.slice('Desktop/'.length)};break;}}
 }
 return p;
}
