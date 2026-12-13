import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
const args=process.argv.slice(2);
const valor=(key,def)=>{const i=args.indexOf(key);if(i<0)return def;if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Falta valor para '+key);return args[i+1];};
const mediana=v=>{const a=[...v].sort((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;};
async function main(){
 const url=new URL(valor('--ollama','http://127.0.0.1:11434'));
 if(!['http:','https:'].includes(url.protocol)||!['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw Error('Sólo Ollama local.');
 const api=async(r,b)=>{const res=await fetch(new URL(r,url),{method:b?'POST':'GET',headers:{'content-type':'application/json'},...(b?{body:JSON.stringify(b)}:{}),signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error(r+' HTTP '+res.status);return res.json();};
 const tags=await api('/api/tags'),ps=await api('/api/ps');
 const residentes=(ps.models||[]).map(m=>m.name||m.model);let modelo=valor('--modelo','');
 const embedders=[];
 for(const m of residentes){const show=await api('/api/show',{model:m});if((show.capabilities||[]).includes('embedding')&&!(show.capabilities||[]).includes('completion'))embedders.push(m);else if(!modelo)modelo=m;}
 if(!modelo)throw Error('No hay modelo de lenguaje residente. Seleccionalo y hacé un turno en CerebroNico; luego repetí la medición.');
 if(!(tags.models||[]).some(m=>(m.name||m.model)===modelo))throw Error('Modelo no instalado. No se descarga nada.');
 if(!residentes.includes(modelo))throw Error('El modelo elegido no está residente. Cargalo desde CerebroNico antes de medir; no se expulsa el modelo actual automáticamente.');
 const show=await api('/api/show',{model:modelo});if(show.remote_host||show.remote_model||show.details?.remote_host||show.details?.remote_model)throw Error('Modelo cloud: esta prueba es local.');
 if(embedders.includes(modelo))throw Error('Se eligió un embedder, no un modelo de lenguaje.');
 const plazo=Number(valor('--plazo-ms','120000'));if(!Number.isInteger(plazo)||plazo<1000||plazo>600000)throw Error('Plazo inválido: entre 1000 y 600000 ms.');
 if(!embedders.length)throw Error('No hay embeddings residentes: cargalos junto al modelo de lenguaje antes de medir. No se desactiva ni se carga otro modelo automáticamente.');
 const filas=[];const perfiles=[{hilos:1,contexto:4096},{hilos:2,contexto:4096},{hilos:3,contexto:4096},{hilos:4,contexto:4096}];
 for(let ronda=0;ronda<3;ronda++)for(let k=0;k<perfiles.length;k++){
  const p=perfiles[(k+ronda)%perfiles.length];const inicio=performance.now();let primerToken=null,final=null,pendiente='',texto='';
  const r=await fetch(new URL('/api/chat',url),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:modelo,stream:true,think:false,keep_alive:-1,options:{num_thread:p.hilos,num_ctx:p.contexto,num_predict:64,temperature:0,seed:73},messages:[{role:'system',content:'Respondé en español, con frases breves. No uses herramientas.'},{role:'user',content:'Explicá en dos frases la diferencia entre memoria RAM y almacenamiento. Prueba '+ronda+'.'}]}),signal:AbortSignal.timeout(plazo)});
  if(!r.ok){await r.body?.cancel();throw Error('Inferencia HTTP '+r.status);}
  const lector=r.body.getReader(),dec=new TextDecoder();
  const consumir=l=>{if(!l.trim())return;const d=JSON.parse(l);if(d.error)throw Error(d.error);if(d.message?.content){primerToken??=performance.now()-inicio;texto+=d.message.content;}if(d.done)final=d;};
  try{while(true){const d=await lector.read();if(d.done){pendiente+=dec.decode();if(pendiente.trim())consumir(pendiente);break;}pendiente+=dec.decode(d.value,{stream:true});let n;while((n=pendiente.indexOf('\n'))>=0){consumir(pendiente.slice(0,n));pendiente=pendiente.slice(n+1);}}}finally{await lector.cancel().catch(()=>{});lector.releaseLock();}
  if(!final||primerToken===null)throw Error('Cierre sin datos de generación confirmados.');
  const totalMs=performance.now()-inicio;
  const despues=await api('/api/ps'),nombres=(despues.models||[]).map(m=>m.name||m.model);
  const perdidos=embedders.filter(m=>!nombres.includes(m));if(perdidos.length)throw Error('Se perdió residencia de embeddings: '+perdidos.join(', ')+'. Prueba detenida; no se valida ese perfil.');
  const fila={ronda,...p,primer_token_ms:primerToken,total_ms:totalMs,carga_ms:(final.load_duration||0)/1e6,prefill_ms:(final.prompt_eval_duration||0)/1e6,prompt_tokens:final.prompt_eval_count,tokens:final.eval_count,tokens_s:final.eval_duration?final.eval_count/(final.eval_duration/1e9):null,respuesta_no_vacia:!!texto.trim(),embeddings_residentes:embedders};filas.push(fila);console.log(`${p.hilos} hilos / ctx ${p.contexto}: primer token ${Math.round(primerToken)} ms, ${fila.tokens_s?.toFixed(2)} tok/s, carga ${Math.round(fila.carga_ms)} ms`);
 }
 const resumen=perfiles.map(p=>{const f=filas.filter(x=>x.hilos===p.hilos&&x.contexto===p.contexto);return {...p,primer_token_mediana_ms:mediana(f.map(x=>x.primer_token_ms)),tokens_s_mediana:mediana(f.map(x=>x.tokens_s)),total_mediana_ms:mediana(f.map(x=>x.total_ms)),carga_mediana_ms:mediana(f.map(x=>x.carga_ms))};});
 const salida=path.resolve(valor('--salida',path.join(path.dirname(fileURLToPath(import.meta.url)),'../logs/fluidez-local-'+Date.now()+'.json')));fs.mkdirSync(path.dirname(salida),{recursive:true});
 fs.writeFileSync(salida,JSON.stringify({fecha:new Date().toISOString(),modelo,cpu:os.cpus()[0]?.model,hilos_logicos:os.cpus().length,ram_gb:os.totalmem()/2**30,embeddings_iniciales:embedders,coexistencia_probada:embedders.length>0,notas:'Medición directa de Ollama: no mide toda la UI, la cola de CerebroNico ni capacidad agéntica. No cambia configuración persistente. Compara 1/2/3/4 hilos con contexto fijo 4096. La caché de prefijo puede variar el prefill: no atribuir todo el primer token al número de hilos. Mantiene keep_alive=-1; deja el último contexto usado en memoria. Si no había embedder residente, no demuestra coexistencia.',resumen,muestras:filas},null,2));
 console.log('Reporte guardado en logs, salvo --salida explícita. No se cambiaron archivos de configuración ni se descargaron modelos.');
}
main().catch(e=>{console.error('Medición detenida: '+e.message);process.exitCode=1;});
