import {opcionesRemotasR5,esRemotoVerificadoR5} from '../src/engine/opcionesRemotasR5';
import {consolidarSystemAlInicio} from '../server/normalizarOllama';
import { comprobarPresupuestoOllama } from '../server/normalizarOllama';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { transform } from 'esbuild';
import { opcionesRespuestaDirectaLocal, crearFetchLocal, conTurnoLocal } from '../server/inferenciaLocal';
import { crearFetchOllama } from '../server/ollamaAutenticado';
import { envolverStreamLocal } from '../server/perfilLocal';
import { EventEmitter } from 'node:events';
let ok=0,mal=0;
async function caso(n:string,f:()=>any){try{await f();ok++;console.log('PASS '+n);}catch(e:any){mal++;console.log('FALLO '+n+': '+e.stack);}}
const local='http://127.0.0.1:11434/api/chat';
const payload={model:'qwen3:0.8b',think:true,messages:[{role:'user',content:'leer archivo'}],tools:[{type:'function',function:{name:'read_file',parameters:{type:'object'}}}],options:{num_ctx:4096,num_predict:512,num_thread:3,temperature:.3},keep_alive:'5m',stream:false,format:'json'};
const init:RequestInit={method:'POST',body:JSON.stringify(payload),headers:{'content-type':'application/json'}};
const env=process.env.CN_OLLAMA_RESPUESTA_DIRECTA;
const hilosPreviosR3=process.env.CN_OLLAMA_HILOS;delete process.env.CN_OLLAMA_HILOS;
delete process.env.CN_OLLAMA_RESPUESTA_DIRECTA;
try {
for(const model of ['qwen3:0.8b','qwen3.5:4b','lfm2.5-thinking:1.2b','llama3.2:3b','gemma3:1b','alias-personal']) await caso('modelo local '+model,async()=>{const original={...init,body:JSON.stringify({...payload,model})};const d=await opcionesRespuestaDirectaLocal(local,original);assert.deepEqual(JSON.parse(d.body as string),{...payload,model});assert.equal(JSON.parse(original.body).think,true);assert.equal(d.headers,original.headers);});
await caso('POST generate IPv6 y URL conservan opciones y format',async()=>{const d=await opcionesRespuestaDirectaLocal(new URL('http://[::1]:11434/api/generate/'),init);assert.equal(JSON.parse(d.body as string).think,true);});
for(const url of ['https://ollama.com/api/chat','http://192.168.1.20:11434/api/chat','http://localhost:11434/api/embed','http://localhost:11434/api/embeddings','http://localhost:11434/api/show','http://localhost:11434/api/tags','http://localhost:3000/v1/chat/completions']) await caso('no altera '+url,async()=>{assert.equal(await opcionesRespuestaDirectaLocal(url,init),init);});
await caso('cloud etiquetado por proxy loopback no se fuerza',async()=>{for(const model of ['qwen3:cloud','gpt-oss:120b-cloud']){const i={...init,body:JSON.stringify({...payload,model})};assert.equal(await opcionesRespuestaDirectaLocal(local,i),i);}});
await caso('GET, JSON roto, array, null y cuerpo binario intactos',async()=>{for(const i of [{...init,method:'GET'}, {...init,body:'{roto'}, {...init,body:'[]'}, {...init,body:'null'},{...init,body:new Uint8Array([1,2])}])assert.equal(await opcionesRespuestaDirectaLocal(local,i),i);});
await caso('Request nativo se clona sin consumir el original',async()=>{const r=new Request(local,init);const d=await opcionesRespuestaDirectaLocal(r,{});assert.equal(JSON.parse(d.body as string).think,true);assert.deepEqual(await r.json(),payload);});
await caso('idempotencia y signal intacto',async()=>{const signal=new AbortController().signal;const d=await opcionesRespuestaDirectaLocal(local,{...init,signal});assert.equal(d.signal,signal);assert.equal(await opcionesRespuestaDirectaLocal(local,d),d);});
await caso('normalizado conserva identidad incluso con JSON espaciado',async()=>{
  const signal=new AbortController().signal;
  const i={...init,signal,body:JSON.stringify({...payload,think:false,keep_alive:-1},null,2)};
  assert.equal(await opcionesRespuestaDirectaLocal(local,i),i);
  assert.equal(i.signal,signal);
});
await caso('think:false conserva hilos y residencia explicitos',async()=>{
  const signal=new AbortController().signal;
  const i={...init,signal,body:JSON.stringify({...payload,think:false,keep_alive:0,options:{...payload.options,num_thread:4}})};
  const d=await opcionesRespuestaDirectaLocal(local,i);
  assert.equal(d,i);assert.equal(d.signal,signal);
  const b=JSON.parse(d.body as string);assert.equal(b.options.num_thread,4);assert.equal(b.keep_alive,0);
  assert.deepEqual(b.tools,payload.tools);assert.equal(await opcionesRespuestaDirectaLocal(local,d),d);
});
await caso('hilos explicitos 1/2/4/8 preservados con herramientas y señal',async()=>{
  for(const num_thread of [1,2,4,8]) {
    const signal=new AbortController().signal;
    const i={...init,signal,body:JSON.stringify({...payload,think:false,keep_alive:-1,options:{...payload.options,num_thread}})};
    const d=await opcionesRespuestaDirectaLocal(local,i),b=JSON.parse(d.body as string);
    assert.equal(b.options.num_thread,num_thread);assert.equal(b.keep_alive,-1);assert.deepEqual(b.tools,payload.tools);
    assert.equal(d.signal,signal);assert.equal(await opcionesRespuestaDirectaLocal(local,d),d);
  }
});
await caso('parche tres hilos no altera expulsión explícita ni embeddings',async()=>{
  const i={method:'POST',body:JSON.stringify({model:payload.model,think:false,prompt:'',keep_alive:0})};
  assert.equal(await opcionesRespuestaDirectaLocal('http://localhost:11434/api/generate',i),i);
  for(const ruta of ['embed','embeddings']) {
    const e={method:'POST',body:JSON.stringify({model:'snowflake-arctic-embed:33m',input:'prueba',options:{num_thread:2},keep_alive:-1})};
    assert.equal(await opcionesRespuestaDirectaLocal('http://localhost:11434/api/'+ruta,e),e);
  }
});
await caso('sin ajustes explicitos conserva valores por defecto',async()=>{const i={method:'POST',body:JSON.stringify({model:payload.model,messages:payload.messages,tools:payload.tools,options:{num_ctx:4096,num_predict:512,temperature:.3}})};const d=await opcionesRespuestaDirectaLocal(local,i);const b=JSON.parse(d.body as string);assert.equal(b.think,false);assert.equal(b.keep_alive,-1);assert.equal(b.options.num_thread,3);assert.deepEqual(b.tools,payload.tools);assert.equal(await opcionesRespuestaDirectaLocal(local,d),d);});
await caso('CN_OLLAMA_HILOS conserva prioridad sin alterar residencia ni thinking',async()=>{process.env.CN_OLLAMA_HILOS='2';try{const d=await opcionesRespuestaDirectaLocal(local,init);const b=JSON.parse(d.body as string);assert.equal(b.options.num_thread,2);assert.equal(b.think,true);assert.equal(b.keep_alive,'5m');assert.deepEqual(b.tools,payload.tools);}finally{delete process.env.CN_OLLAMA_HILOS;}});
await caso('interruptor reversible conserva think:true',async()=>{process.env.CN_OLLAMA_RESPUESTA_DIRECTA='0';try{assert.equal(await opcionesRespuestaDirectaLocal(local,init),init);}finally{delete process.env.CN_OLLAMA_RESPUESTA_DIRECTA;}});
await caso('chat, agente y fondo atraviesan adaptador con herramientas intactas',async()=>{for(const prioridad of ['chat','agente','fondo'] as const){let visto:any;const f=crearFetchLocal((async(_u:any,i:any)=>{visto=JSON.parse(i.body);return new Response(JSON.stringify({message:{content:'ok'}}));}) as any);const r=await conTurnoLocal({hilo:prioridad,prioridad},()=>f(local,init));await r.text();assert.deepEqual(visto,payload);assert.equal(crearFetchLocal(f),f);}});
await caso('cloud autenticado mantiene bytes, Bearer y redirect',async()=>{let visto:any;const f=crearFetchLocal(crearFetchOllama('https://ollama.com','clave',(async(_u:any,i:any)=>{visto=i;return new Response('{}');}) as any));await (await f('https://ollama.com/api/chat',init)).text();assert.equal(visto.body,init.body);assert.equal(new Headers(visto.headers).get('authorization'),'Bearer clave');assert.equal(visto.redirect,'error');});
class Res extends EventEmitter{writableEnded=false;headersSent=false;salida='';setHeader(){return this;}status(){return this;}json(x:any){this.salida=JSON.stringify(x);this.end();return this;}write(s:string){this.headersSent=true;this.salida+=s;return true;}end(){this.writableEnded=true;this.emit('close');}}
await caso('ruta ligera real envía think:false sin tools y termina SSE',async()=>{const antiguo=globalThis.fetch;let pedidos=0;globalThis.fetch=(async(u:any,i:any)=>{if(String(u).endsWith('/api/show'))return new Response('{}');const p=JSON.parse(i.body);assert.equal(p.think,false);assert(!('tools' in p));assert.equal(p.model,'qwen3:0.8b');assert.equal(p.options.num_ctx,4096);pedidos++;return new Response('{"message":{"content":"respuesta"},"done":true}\n');}) as any;try{const r=new Res();await envolverStreamLocal(()=>true,'http://localhost:11434',async()=>{throw Error('entró agente');})({body:{model:'qwen3:0.8b',prompt:'hola',hiloId:'ligero'}} as any,r as any);assert.equal(pedidos,1);assert(r.salida.includes('respuesta'));assert(r.salida.includes('"done":true'));}finally{globalThis.fetch=antiguo;}});
await caso('función real agente conserva llamada nativa y reintento limitado de tools',async()=>{const s=fs.readFileSync('server.ts','utf8');const a=s.indexOf('async function callOllamaNonStreaming('),b=s.indexOf('\n// ============================================================================',a);assert(a>=0&&b>a);const {code}=await transform(s.slice(a,b),{loader:'ts',target:'es2022'});const deps={opcionesRemotasR5,esRemotoVerificadoR5,consolidarSystemAlInicio,comprobarPresupuestoOllama,crearFetchLocal,globalThis,AbortController,JSON,Error,setTimeout,clearTimeout,console:{log:()=>{},warn:()=>{}},OLLAMA_CONNECT_TIMEOUT_MS:2000,buildOllamaOptions:()=>payload.options,CPU_CORES:2,RAM_GB:16,sanearYVentana:(m:any)=>m,TOPE_CTX_RAM:4096,contextoDeclaradoDeOllama:async()=>4096,getProfile:()=>({keepAlive:'5m'}),RETRYABLE_HTTP_STATUS:new Set([500,502,503]),sleepMs:async()=>{},controlPensamientoOllama:()=>({})};const llamar=new Function(...Object.keys(deps),code+'\nreturn callOllamaNonStreaming;')(...Object.values(deps));for(const rechazo of [false,true]){const vistos:any[]=[];const fake=async(_u:any,i:any)=>{vistos.push(JSON.parse(i.body));return rechazo&&vistos.length===1?new Response('{"error":"does not support tools"}',{status:400}):new Response('{"message":{"tool_calls":[{"function":{"name":"read_file","arguments":{"path":"a.txt"}}}]}}');};const r=await conTurnoLocal({hilo:'agente-real',prioridad:'agente'},()=>llamar('http://localhost:11434',payload.model,payload.messages,.3,()=>false,payload.tools,fake));assert.equal(vistos.length,rechazo?2:1);assert(vistos.every(p=>p.think===false&&p.model===payload.model));assert.deepEqual(vistos[0].tools,payload.tools);assert.deepEqual(vistos[0].options,payload.options);if(rechazo)assert(!('tools' in vistos[1]));assert.equal(r.message.tool_calls[0].function.name,'read_file');}});
} finally { if(hilosPreviosR3===undefined)delete process.env.CN_OLLAMA_HILOS;else process.env.CN_OLLAMA_HILOS=hilosPreviosR3; if(env===undefined)delete process.env.CN_OLLAMA_RESPUESTA_DIRECTA;else process.env.CN_OLLAMA_RESPUESTA_DIRECTA=env; }
console.log(`RESULTADO FINAL respuestaDirectaLocal1050: ${ok} correctas · ${mal} fallos`);process.exitCode=mal?1:0;
