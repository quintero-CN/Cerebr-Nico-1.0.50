/** Diagnóstico optativo: no descarga modelos, no expulsa embeddings ni cambia configuración. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export async function diagnosticarR17({modelo,base='http://127.0.0.1:11434',probar=false,pedir=fetch,hilos=3,clave=''}={}){
 const u=new URL(base);if(!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||!['http:','https:'].includes(u.protocol))throw Error('Diagnóstico exclusivo del Ollama local.');
 if(!modelo||typeof modelo!=='string')throw Error('Indicá el modelo ya instalado.');
 if(!Number.isInteger(hilos)||hilos<1||hilos>64)throw Error('Hilos inválidos.');
 const headers={'Content-Type':'application/json',...(clave?{Authorization:'Bearer '+clave}:{})};
 async function api(r,b,timeout=15000){const start=Date.now();const response=await pedir(base.replace(/\/$/,'')+r,{method:b?'POST':'GET',headers,signal:AbortSignal.timeout(timeout),...(b?{body:JSON.stringify(b)}:{})});if(!response.ok)throw Error(r+' HTTP '+response.status);return {ms:Date.now()-start,datos:await response.json()};}
 const ps=await api('/api/ps');const show=await api('/api/show',{model:modelo});
 const meta=show.datos||{};const sistema=String(meta.system||'');const report={revision:'DIAGNOSTICO-R17',modelo,fecha:new Date().toISOString(),probar,antes:ps.datos,showMs:show.ms,modeloInstalado:{capacidades:meta.capabilities||[],detalles:meta.details||{},parametros:meta.parameters||'',sistemaChars:sistema.length,mencionaRaizCerebronico:/C:[\\/]Cerebronico/iu.test(sistema),prohibeTextoVacio:/nunca\s+vac[ií]o/iu.test(sistema)},pruebas:[]};
 if(probar){
  // Dos consultas consecutivas: carga inicial y repetición caliente. No usa historia privada.
  const payload={model:modelo,stream:false,think:false,keep_alive:-1,messages:[{role:'system',content:'Respondé brevemente en español.'},{role:'user',content:'hola'}],options:{num_ctx:4096,num_predict:32,num_thread:hilos,temperature:0.15}};
  for(let i=0;i<2;i++){const start=Date.now();const r=await api('/api/chat',payload,600000);const d=r.datos;report.pruebas.push({turno:i+1,totalMs:Date.now()-start,done:d.done===true,cargaMs:Number(d.load_duration||0)/1e6,promptMs:Number(d.prompt_eval_duration||0)/1e6,generacionMs:Number(d.eval_duration||0)/1e6,promptTokens:d.prompt_eval_count||0,salidaTokens:d.eval_count||0,textoChars:String(d.message?.content||'').length,opciones:payload.options});if(d.done!==true)throw Error('Respuesta sin cierre confirmado.');}
 }
 report.despues=(await api('/api/ps')).datos;return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const args=process.argv.slice(2);const modelo=args.find(x=>!x.startsWith('--'))||'cerebronico-unico:0.8b';
  console.log('Diagnóstico local. '+(args.includes('--probar')?'Dos saludos al modelo instalado; puede tardar. No se ordena expulsar ningún modelo.':'Sólo estado; sin inferencia.'));
  const r=await diagnosticarR17({modelo,base:process.env.OLLAMA_URL||'http://127.0.0.1:11434',probar:args.includes('--probar'),hilos:Number(process.env.CN_OLLAMA_HILOS||3),clave:process.env.OLLAMA_API_KEY||''});
  const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../temp/diagnostico-r17');fs.mkdirSync(dir,{recursive:true});const n='diagnostico-'+Date.now()+'.json';fs.writeFileSync(path.join(dir,n),JSON.stringify(r,null,2));console.log(JSON.stringify(r,null,2));console.log('Informe guardado en temp/diagnostico-r17/'+n);
 }catch(e){console.error('Diagnóstico incompleto: '+String(e?.message||e));process.exitCode=1;}
}
