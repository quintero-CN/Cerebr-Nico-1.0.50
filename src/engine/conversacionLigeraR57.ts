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
/** R18: pregunta informativa de capacidades, por INTENCIÓN, no por frase.
 * No concede permisos ni habilita herramientas. Reconoce:
 *   · interrogación (qué, cuál, cómo, en qué, para qué, quién…)
 *   · segunda persona o rasgo de capacidad (podés, sabés, hacés, servís,
 *     herramientas, funciones, capacidades, acciones…)
 *   · sujeto (CerebroNico, vos, tus, sistema, app…)
 * y descarta todo lo que nombre un objeto de trabajo concreto (archivo, editor,
 * proyecto, código, sitio, web, terminal…): eso es una orden, no una consulta.
 * Las variantes nuevas no necesitan una línea más: caen en la misma estructura.
 */
export function esConsultaCapacidadesR16(texto:string, adjuntos=0):boolean {
 if(adjuntos!==0 || typeof texto!=='string')return false;
 const original=texto.trim();
 const t=texto.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 if(!t || t.length>260 || /[\r\n`<>;=\/\\{}\[\]|]/u.test(t))return false;
 // Objeto de trabajo concreto: la pregunta es sobre ESE objeto, no sobre el asistente.
 if(/\b(?:archivo|fichero|editor|proyecto|codigo|repo|repositorio|sitio|pagina|web|carpeta|directorio|terminal|consola|imagen|foto|pdf|docx|xlsx|hoja de calculo|base de datos|html|css|javascript|typescript|json|script)\b/u.test(t))return false;
 // Orden imperativa: no es una consulta informativa.
 if(/^(?:crea|crear|creame|genera|generar|escribe|escribir|lee|leer|lista|listar|abre|abrir|revisa|revisar|ejecuta|ejecutar|borra|borrar|elimina|eliminar|modifica|modificar|arregla|arreglar|mejora|mejorar|analiza|analizar|busca|buscar|corrige|corregir|instala|instalar|descarga|descargar|sube|subir|mueve|mover|copia|copiar|renombra|renombrar|comprime|comprimir|descomprime|descomprimir|run|read|write|create|open|list|make)\b/u.test(t))return false;
 // Saludo o muletilla inicial: no cambia la intención.
 const sinSaludo=t.replace(/^[¡¿\s]+/u,'').replace(/^(?:hola|holis|buenas|buen dia|hey|che|dale)\b[\s,!.¡¿?]*/u,'').replace(/^(?:contame|decime|explicame|describime|mostrame|resumime)\s+/u,'');
 const pregunta=/\?/.test(original)||/^(?:que|cual|cuales|como|quien|quienes|en que|para que|a que|de que|con que|donde|cuanto|cuanta|cuantos|cuantas|me contas|me decis|me explicas|me describis)\b/u.test(sinSaludo);
 const segunda=/\b(?:podes|puedes|puede|pueden|podrias|podrias|sabes|sabe|saben|tenes|tiene|tienes|servis|sirves|ayudas|ayuda|haces|hace|hacen|dedicas|dedica|ofreces|ofrece|funcionas|funciona|contas|decis|explicas|describis|aportas|asistis|existes|existis)\b/u.test(sinSaludo);
 const rasgo=/\b(?:hacer|haces|hace|hacen|saber|sabes|sabe|servir|servis|sirves|ayudar|ayudas|ayuda|ofrecer|ofreces|ofrece|tener|tenes|tiene|tienes|dedicar|dedicas|dedica|funcion|funciones|herramienta|herramientas|capacidad|capacidades|habilidad|habilidades|accion|acciones|cosa|cosas|servicio|servicios|modo|modos|proposito|mision|objetivo|aporte|aportar|asistencia|asistir|existir|existes|existis|dar|darme|contribuir|error|errores|bug|bugs|comando|comandos|vision|internet|red|programar|navegar)\b/u.test(sinSaludo);
 const sujeto=/\b(?:cerebronico|cerebro|nico|vos|tu|tus|contigo|sistema|app|aplicacion|asistente)\b/u.test(sinSaludo);
 const identidad=/^(?:quien|que)\s+(?:sos|eres|es)\b/u.test(sinSaludo)||/^a que te dedicas\b/u.test(sinSaludo)||/^para que (?:servis|sirves|estas)\b/u.test(sinSaludo);
 if(identidad)return true;
 return pregunta&&((segunda&&rasgo)||(rasgo&&sujeto)||(segunda&&sujeto));
}
export const INSTRUCCION_CAPACIDADES_R16='Estás en CerebroNico PC. Respondé en 5 a 8 viñetas concretas: conversar y explicar; leer y escribir archivos del editor; crear sitios y páginas y auditarlos; generar PDF, DOCX y XLSX; buscar y descargar de la web; usar terminal y herramientas de PC si la sesión lo autoriza; consultar y guardar memoria; analizar imágenes si el modelo las admite. No afirmes que ejecutaste una acción en este turno: no se enviaron herramientas. Si el usuario pide una acción, decile que la pida directamente.';
