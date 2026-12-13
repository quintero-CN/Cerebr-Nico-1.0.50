import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const args=process.argv.slice(2);
const valor=(key,fallback)=>{const i=args.indexOf(key);if(i<0)return fallback;if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Falta el valor de '+key);return args[i+1];};
export async function crearPCerebro({fetchImpl=globalThis.fetch,base='huihui_ai/qwen3.5-abliterated:0.8B',ollama='http://127.0.0.1:11434',comprobar=false,rehacer=false}={}){
 const url=new URL(ollama);if(!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('Sólo Ollama de esta PC.');
 const nombre='cerebronico-pcerebro:0.8b';
 const pedir=async(ruta,cuerpo,ms=4000)=>{const r=await fetchImpl(new URL(ruta,url),{method:cuerpo?'POST':'GET',headers:{'Content-Type':'application/json'},...(cuerpo?{body:JSON.stringify(cuerpo)}:{}),signal:AbortSignal.timeout(ms)});if(!r.ok){await r.body?.cancel();throw Error('Ollama '+ruta+' HTTP '+r.status);}return r.json();};
 const tags=await pedir('/api/tags');const nombres=(tags.models||[]).map(m=>m.name||m.model);
 if(nombres.includes(nombre)&&!rehacer){const show=await pedir('/api/show',{model:nombre});if(show.remote_host||show.remote_model||show.details?.remote_host||show.details?.remote_model)throw Error('El destino apunta a cloud, no se activa.');return {estado:'existente',nombre};}
 if(!nombres.includes(base))throw Error('La base '+base+' no está instalada. No se descargó ni creó nada. Indicá un modelo local existente con --base.');
 const origen=await pedir('/api/show',{model:base});if(origen.remote_host||origen.remote_model||origen.details?.remote_host||origen.details?.remote_model)throw Error('La base apunta a cloud: no se usa como agente nativo.');
 if(comprobar)return {estado:'comprobado-sin-crear',nombre,base};
 const modelfile=fs.readFileSync(path.join(dir,'PCerebro.Modelfile'),'utf8');const match=/SYSTEM """([\s\S]*?)"""/.exec(modelfile);if(!match)throw Error('Contrato del modelo ausente.');
 const creado=await pedir('/api/create',{model:nombre,from:base,system:match[1].trim(),parameters:{num_ctx:4096,num_thread:3,num_predict:220,temperature:0.15,top_p:0.9,repeat_penalty:1.05},stream:false},180000);
 if(creado.error||creado.status!=='success')throw Error('Ollama no confirmó la creación: '+JSON.stringify(creado).slice(0,250));
 const final=await pedir('/api/show',{model:nombre});if(final.remote_host||final.remote_model||final.details?.remote_host||final.details?.remote_model)throw Error('El modelo creado no es local.');
 const tagsFinal=await pedir('/api/tags');if(!(tagsFinal.models||[]).some(m=>(m.name||m.model)===nombre))throw Error('El modelo no aparece al releer Ollama.');
 return {estado:'creado-verificado',nombre,base};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const r=await crearPCerebro({base:valor('--base','huihui_ai/qwen3.5-abliterated:0.8B'),ollama:valor('--ollama','http://127.0.0.1:11434'),comprobar:args.includes('--comprobar'),rehacer:args.includes('--rehacer')});console.log('PCerebro: '+r.estado+' · '+r.nombre);console.log('Actualizá modelos en CerebroNico y seleccioná PCerebro: confirma modo Agente y Puente PC ON.');}
 catch(e){console.error('ERROR: '+e.message);process.exitCode=1;}
}
