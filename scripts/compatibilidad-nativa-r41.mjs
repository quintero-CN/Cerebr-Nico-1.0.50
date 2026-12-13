import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
/** Informe local sin copiar prompts, claves, rutas ni cuerpos de archivos. */
export function sintetizarCompatibilidad(sesion,log='') {
  const mensajes=Array.isArray(sesion.messages)?sesion.messages:[];
  const turnos=mensajes.filter(m=>m.role==='assistant').map(m=>{
    const texto=String(m.content||'');
    const previo=mensajes.slice(0,mensajes.indexOf(m)).reverse().find(x=>x.role==='user');
    const inicio=Number(previo?.timestamp),fin=Number(m.timestamp);
    return {modelo:m.modelUsed||m.modelRequested||sesion.currentModel||'no-registrado',proveedor:m.providerRequested||sesion.provider||'no-registrado',estado:m.status||'no-registrado',duracionMs:Number.isFinite(inicio)&&Number.isFinite(fin)&&fin>=inicio?fin-inicio:null,charsRespuesta:texto.length,motivoCorte:/PCerebro: revisar_cambios repitió tres/.test(texto)?'revision-repetida':/PCerebro:.*repitió tres/.test(texto)?'herramienta-repetida':/PCerebro: respuesta repetida/.test(texto)?'texto-repetido':m.status==='error'?'error-sin-causa-clasificada':null};
  });
  const muestras=[];
  for(const linea of String(log).split(/\r?\n/)){
    const marker='[compat-nativa-R41] ';const pos=linea.indexOf(marker);if(pos<0)continue;
    try{const x=JSON.parse(linea.slice(pos+marker.length));muestras.push({herramienta:String(x.herramienta||''),ms:Number.isFinite(x.ms)?x.ms:null,epoca:Number.isInteger(x.epoca)?x.epoca:null,repeticiones:Number.isInteger(x.repeticiones)?x.repeticiones:null,progreso:x.progreso===true,corte:x.corte==='repeticion-sin-obra-nueva'?x.corte:null});}catch{}
  }
  const contar=re=>(String(log).match(re)||[]).length;
  return {esquema:'compatibilidad-nativa-r41/v1',appVersion:sesion.appVersion||null,turnos,muestrasHerramientas:muestras,
    logCompletoPorTurno:false,advertencia:'El log puede incluir otras sesiones: sus contadores son globales del archivo, no atribuibles al modelo de cada turno.',
    señalesLog:{reempujes:contar(/anuncio sin acción/g),aborts:contar(/stream: aborted/g),sandboxSinRespuesta:contar(/sin respuesta en 90000 ms/g),actualizacionesPlanRechazadas:contar(/No se completa: aporta evidencia/g),erroresCabeceras:contar(/ERR_HTTP_HEADERS_SENT/g)},
    capacidadesPorAdquirir:[
      {id:'revision-por-epoca-de-obra',estado:'corregida-localmente-pendiente-Windows',requisito:'Revisar cambios nuevos no cuenta como repetición estéril aunque el veredicto sea igual.'},
      {id:'stream-multibloque',estado:'corregida-localmente-pendiente-Windows',requisito:'Conservar descripción entre vallas y no aplicar argumentos incompletos.'},
      {id:'evidencia-de-plan',estado:'pendiente',requisito:'Completar tareas citando acciones registradas, no cifras narradas.'},
      {id:'shell-Windows',estado:'pendiente-medir-por-modelo',requisito:'Herramientas de archivos primero; comandos compatibles con CMD y raíz confirmada.'},
      {id:'sustitucion-literal',estado:'pendiente-auditar-herramienta',requisito:'No interpretar dólares del código como patrones de reemplazo.'},
      {id:'perfil-nativo-y-contexto',estado:'pendiente-sonda-local',requisito:'Verificar tools, plantilla/tokenizer, contexto y reserva de salida con el proveedor real.'}
    ],modelfile:{generado:false,motivo:'Una sesión cloud con alias custom no demuestra plantilla, tokenizer ni capacidades del modelo local. No se inventan TEMPLATE, stop ni num_ctx.',medicionesRequeridas:['ollama show del modelo base y capabilities','tool_calls nativas y textuales fragmentadas','escritura seguida de lectura y revisión por época','estado de tarea con evidencia','cancelación y pausa real sin falso éxito','tokens de entrada y salida medidos por el proveedor']},
    noEquivaleA:['ejecución funcional del proyecto creado','compatibilidad de todos los modelos','residencia simultánea verificada','certificación del usuario']};
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const [sesion,log,out]=process.argv.slice(2);
 if(!sesion||!log||!out){console.error('Uso: node scripts/compatibilidad-nativa-r41.mjs SESION.json CONSOLA.txt INFORME.json');process.exitCode=1;}
 else{const resultado=sintetizarCompatibilidad(JSON.parse(fs.readFileSync(sesion,'utf8')),fs.readFileSync(log,'utf8'));fs.writeFileSync(out,JSON.stringify(resultado,null,2)+'\n');console.log('Informe de compatibilidad generado. No modifica modelos ni ejecuta acciones.');}
}
