/** Clasificación conservadora de conversación social y quejas de latencia.
 * No interpreta órdenes, adjuntos, logs ni seguimientos de tareas como inocuos.
 * Sólo decide si este turno necesita esquemas nativos; nunca concede permisos.
 */
export function esConversacionLigeraR57(texto:string, adjuntos=0, historial:unknown[]=[]):boolean {
 if(adjuntos!==0 || typeof texto!=='string')return false;
 const t=texto.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 if(!t || t.length>180 || /[\r\n`<>;=\/\\{}\[\]|]/u.test(t))return false;
 // Una orden añadida a un saludo no se envía al carril sin funciones.
 if(/\b(?:crea|crear|creame|genera|generar|escribe|escribir|lee|leer|lista|listar|abre|abrir|revisa|revisalo|revisar|ejecuta|ejecutar|borra|borrar|elimina|eliminar|modifica|modificar|arregla|arreglar|continua|sigue|haz|hace|write_file|read_file|run_command)\b/u.test(t))return false;
 const nombre='(?:cerebro(?:nico)?|cerebronico|cerebrinico|cerebrin|nico|amigo|amiga)';
 const saludo='(?:hola(?: mundo)?|buenos dias|buenas tardes|buenas noches|buen dia|hello|hi)';
 const estado='(?:como (?:estas|estan|te va|andas)|que tal|todo bien)';
 const p='[\\s,!.¡¿?]*';
 const social=new RegExp('^'+p+'(?:'+saludo+'(?:'+p+nombre+')?(?:'+p+estado+'(?:'+p+nombre+')?)?|'+estado+'(?:'+p+nombre+')?)'+p+'$','u');
 if(social.test(t))return true;
 if(/^[¡¿\s]*(?:gracias(?:,? (?:muchas gracias|cerebronico|nico))?|muchas gracias|de nada|buenas|hasta luego|hasta manana|adios|chau|chao|nos vemos)[\s!.¡¿?]*$/u.test(t))return true;
 // R4: quejas de corte de la propia respuesta. Solo frases completas,
 // sin rutas, adjuntos u orden agregada. El historial NO concede permisos.
 const corte=/^[¡¿\s]*(?:(?:se me|se te|se) cort(?:a|aba|o)|(?:la|tu) respuesta (?:se )?cort(?:a|aba|o)|(?:la|tu) respuesta (?:quedo|esta) incompleta|(?:me )?respondiste a medias)[\s!.¡¿?]*$/u.test(t);
 if(corte){
  const h=Array.isArray(historial)?historial:[];
  const ultimoUsuario=[...h].reverse().find((m:any)=>m?.role==='user' && typeof m.content==='string') as any;
  // Una queja inmediatamente posterior a trabajo se mantiene en el carril
  // nativo. No se supone que un trabajo termino por tener respuesta textual.
  if(ultimoUsuario && /\b(?:crea|crear|creame|genera|generar|escribe|escribir|lee|leer|lista|listar|abre|abrir|revisa|revisalo|revisar|ejecuta|ejecutar|borra|borrar|elimina|eliminar|modifica|modificar|arregla|arreglar|continua|continuar|sigue|haz|hace|archivo|editor|terminal|proyecto|write_file|read_file|run_command)\b/u.test(ultimoUsuario.content.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()))return false;
  const ultimoAsistente=[...h].reverse().find((m:any)=>m?.role==='assistant') as any;
  if(ultimoAsistente && (Array.isArray(ultimoAsistente.tool_calls) && ultimoAsistente.tool_calls.length>0))return false;
  return true;
 }
 // Sólo queja del tiempo de la respuesta, no diagnóstico/orden sobre archivos.
 return /^[¡¿\s]*(?:(?:eso|esto|la respuesta|tu respuesta) (?:fue|es|ha sido|esta siendo|tardo)(?: muy| demasiado| bastante)? lent[oa]|(?:tardaste|demoraste)(?: mucho| demasiado)|(?:estas|vas|respondes) (?:muy |demasiado )?lento|que lent[oa])[\s!.¡¿?]*$/u.test(t);
}
export const INSTRUCCION_SOCIAL_R57='Respuesta breve. No se enviaron funciones: no inventes acciones ni diagnósticos del equipo.';
