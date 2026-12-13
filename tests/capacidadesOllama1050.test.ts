import assert from 'node:assert/strict';
import fs from 'node:fs';
import {transform} from 'esbuild';
import {interpretarCapacidades,perfilConCapacidades,crearLectorCapacidades} from '../server/capacidadesHerramientasOllama';
import {getModelProfile,capacidadSinVerificar} from '../src/engine/modelTiers';
import {getActiveToolSpecs,registerBuiltinPacks,registerToolPack,unregisterToolPack,selectToolsForModel,toOllamaTools,HUESO_DE_OBRA,esPackExterno,explicarRecorte} from '../src/engine/toolRegistry';
import {completarHerramientasPC,seleccionarHerramientasSesion} from '../server/herramientasSesion';
import {buildSuperPrompt} from '../src/engine/superPrompt';
let correctas=0;
async function probar(nombre:string,f:()=>unknown){await f();correctas++;console.log('  ✓ '+nombre);}
const s=fs.readFileSync('server.ts','utf8'),a=s.indexOf('function getToolsForModel('),b=s.indexOf('\n}',a)+2;
const {code}=await transform(s.slice(a,b),{loader:'ts'});
const deps={getProfile:getModelProfile,capacidadSinVerificar,getActiveToolSpecs,HUESO_DE_OBRA,esPackExterno,toOllamaTools,selectToolsForModel,explicarRecorte,isVisionModelName:()=>false,openExtensionPanels:new Set(),avisarCapacidadSinVerificar:()=>{},completarHerramientasPC};
const getTools=new Function(...Object.keys(deps),code+'\nreturn getToolsForModel;')(...Object.values(deps));
registerBuiltinPacks();
const si=interpretarCapacidades(['completion','tools']),no=interpretarCapacidades(['completion']),desconocida=interpretarCapacidades(null);
await probar('declaración tools reconocida',()=>assert.equal(si.herramientas,true));
await probar('sin tools explícito no habilita',()=>assert.equal(no.herramientas,false));
await probar('lista vacía no habilita',()=>assert.equal(interpretarCapacidades([]).herramientas,false));
await probar('show desconocido no inventa',()=>assert.equal(desconocida.herramientas,null));
await probar('normaliza capacidades',()=>assert.equal(interpretarCapacidades(['TOOLS',' tools ']).herramientas,true));
for(const modelo of ['huihui_ai/qwen3.5-abliterated:0.8B','qwen3.5:0.8b','llama3.2:1b','alias-personal','functiongemma:270m','qwen3.5:4b']) {
 await probar('show tools manda sobre tamaño '+modelo,()=>{
  const original=getModelProfile(modelo),perfil=perfilConCapacidades(original,si),t=seleccionarHerramientasSesion(getTools(modelo,true,perfil,si),'analiza el juego',true);
  assert.equal(perfil.toolCapable,true);assert(t.some((x:any)=>x.function.name==='pc_read_file'));assert(t.some((x:any)=>x.function.name==='pc_write_file'));
  assert.equal(original.toolCapable,getModelProfile(modelo).toolCapable);assert.equal(perfil.contextWindow,original.contextWindow);
 });
 await probar('show sin tools vence familia '+modelo,()=>assert.equal(getTools(modelo,true,perfilConCapacidades(getModelProfile(modelo),no),no).length,0));
 await probar('show desconocido no manda inferencia falsa '+modelo,()=>assert.equal(getTools(modelo,true,perfilConCapacidades(getModelProfile(modelo),desconocida),desconocida).length,0));
}
await probar('permisos PC siguen intactos',()=>assert(getTools('qwen3.5:0.8b',false,perfilConCapacidades(getModelProfile('qwen3.5:0.8b'),si),si).every((x:any)=>!x.function.name.startsWith('pc_'))));
await probar('esquema de escritura conserva content requerido',()=>{
 const t=getTools('qwen3.5:0.8b',true,perfilConCapacidades(getModelProfile('qwen3.5:0.8b'),si),si).find((x:any)=>x.function.name==='pc_write_file');assert(t.function.parameters.required.includes('content'));
});
await probar('no altera parámetros UI/perfil',()=>{const original=getModelProfile('qwen3.5:4b');const p=perfilConCapacidades(original,si);assert.deepEqual({...p,toolCapable:original.toolCapable},original);});
let n=0,ahora=1000;const consultas:string[]=[];
const lector=crearLectorCapacidades(async(url,modelo)=>{n++;consultas.push(url+'|'+modelo);return ['completion','tools'];},()=>ahora);
await probar('caché por mismo motor/modelo',async()=>{await lector('http://a:11434','qwen:1b');await lector('http://a:11434','qwen:1b');assert.equal(n,1);});
await probar('otro motor no hereda caché',async()=>{await lector('http://b:11434','qwen:1b');assert.equal(n,2);});
await probar('otro tag no hereda caché',async()=>{await lector('http://a:11434','qwen:2b');assert.equal(n,3);});
await probar('caché caduca',async()=>{ahora+=60001;await lector('http://a:11434','qwen:1b');assert.equal(n,4);});
let fallos=0;const lento=crearLectorCapacidades(async()=>{fallos++;return null;});
await probar('fallos no cacheados como incapacidad',async()=>{await lento('http://a','m');await lento('http://a','m');assert.equal(fallos,2);});
let concurrentes=0;const juntos=crearLectorCapacidades(async()=>{concurrentes++;await new Promise(r=>setTimeout(r,10));return ['tools'];});
await probar('consultas concurrentes se comparten',async()=>{await Promise.all([juntos('http://a','m'),juntos('http://a','m')]);assert.equal(concurrentes,1);});
await probar('cancelación antes de consulta',async()=>{const c=new AbortController();c.abort();await assert.rejects(()=>lector('http://a','m',fetch,c.signal));});
await probar('consulta usa show y no genera ni descarga',()=>{const txt=fs.readFileSync('server/capacidadesHerramientasOllama.ts','utf8');assert(!txt.includes('/api/chat'));assert(!txt.includes('keep_alive'));});
for(const modelo of ['huihui_ai/qwen3.5-abliterated:0.8B','functiongemma:270m'])await probar('prompt micro no niega herramientas '+modelo,()=>{
 const p=buildSuperPrompt({profile:getModelProfile(modelo),toolNames:[]});assert(!p.prompt.includes('no intentes usar herramientas'));assert(p.prompt.includes('verificará las capacidades en Ollama'));
});
await probar('mismo perfil declarado llega al conjunto del turno',()=>assert(s.includes('getToolsForModel(m, pcMode, perfilDeclaradoTurno, capacidadOllamaTurno)')));
await probar('desconocido rechaza explícitamente antes de inferencia',()=>assert(s.includes('No se pudieron verificar las capacidades del modelo en Ollama. No se envió inferencia de agente')));
await probar('no muta caché global de perfiles',()=>assert(!s.includes('profileCache.set(modeloEfectivoTurno, perfilDeclaradoTurno)')));
await probar('frente no afirma incapacidad por <4B',()=>assert(!fs.readFileSync('src/App.tsx','utf8').includes('Para tareas de agente usa un modelo ≥4B')));
await probar('integración /api/show consulta tag exacto sin inferencia',async()=>{
 const llamadas:any[]=[];
 const simulado:typeof fetch=async(url,init)=>{llamadas.push({url:String(url),body:JSON.parse(String(init?.body)),method:init?.method});return new Response(JSON.stringify({capabilities:['completion','tools']}),{status:200,headers:{'content-type':'application/json'}});};
 const capacidad=await crearLectorCapacidades()('http://motor:11434','huihui_ai/qwen3.5-abliterated:0.8B',simulado);
 assert.equal(capacidad.herramientas,true);assert.deepEqual(llamadas,[{url:'http://motor:11434/api/show',body:{model:'huihui_ai/qwen3.5-abliterated:0.8B'},method:'POST'}]);
 const t=getTools('huihui_ai/qwen3.5-abliterated:0.8B',true,perfilConCapacidades(getModelProfile('huihui_ai/qwen3.5-abliterated:0.8B'),capacidad),capacidad);assert(t.some((x:any)=>x.function.name==='pc_read_file'));
});
await probar('integración show 404 deja sin verificar',async()=>{const f:typeof fetch=async()=>new Response('{}',{status:404});assert.equal((await crearLectorCapacidades()('http://motor','m',f)).estado,'sin-verificar');});
await probar('integración fallo de red no se vuelve no-tools',async()=>{const f:typeof fetch=async()=>{throw new Error('offline');};assert.equal((await crearLectorCapacidades()('http://motor','m',f)).herramientas,null);});
await probar('integración sin capabilities no adivina por nombre',async()=>{const f:typeof fetch=async()=>new Response('{}',{status:200});assert.equal((await crearLectorCapacidades()('http://motor','qwen:8b',f)).herramientas,null);});
await probar('integración completion bloquea herramientas sin afectar Chat',async()=>{const f:typeof fetch=async()=>new Response(JSON.stringify({capabilities:['completion']}),{status:200});assert.equal((await crearLectorCapacidades()('http://motor','qwen:8b',f)).herramientas,false);assert(s.indexOf("if (modo === 'chat')")<s.indexOf('const capacidadOllamaTurno'));});
console.log(`\n═══ CAPACIDADES OLLAMA 1050: ${correctas} correctas · 0 fallidas ═══`);
