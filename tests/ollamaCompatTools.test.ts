import {esRemotoVerificadoR5,opcionesRemotasR5} from "../src/engine/opcionesRemotasR5";
import {consolidarSystemAlInicio} from "../server/normalizarOllama";
import { comprobarPresupuestoOllama } from '../server/normalizarOllama';
import { crearFetchLocal } from "../server/inferenciaLocal";
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {transform} from 'esbuild';
let ok=0;const ck=(n:string,c:unknown)=>{assert(c,n);ok++;console.log('PASS '+n);};
const s=fs.readFileSync('server.ts','utf8'),a=s.indexOf('async function callOllamaNonStreaming('),b=s.indexOf('\n// ============================================================================',a);
assert(a>=0&&b>a);
const {code}=await transform(s.slice(a,b),{loader:'ts',target:'es2022'});
const logs:string[]=[];
const deps={esRemotoVerificadoR5,opcionesRemotasR5,consolidarSystemAlInicio,comprobarPresupuestoOllama,crearFetchLocal,globalThis,AbortController,JSON,Error,setTimeout,clearTimeout,
 console:{log:()=>{},warn:(...x:any[])=>logs.push(x.join(' '))},OLLAMA_CONNECT_TIMEOUT_MS:2000,
 buildOllamaOptions:()=>({num_ctx:4096}),CPU_CORES:2,RAM_GB:16,sanearYVentana:(m:any)=>m,TOPE_CTX_RAM:4096,
 contextoDeclaradoDeOllama:async()=>4096,getProfile:()=>({keepAlive:'5m'}),RETRYABLE_HTTP_STATUS:new Set([500,502,503]),sleepMs:async()=>{},controlPensamientoOllama:()=>({})};
const llamar=new Function(...Object.keys(deps),code+'\nreturn callOllamaNonStreaming;')(...Object.values(deps));
const tools=[{type:'function',function:{name:'read_file'}}],mensajes=[{role:'user',content:'hola'}];
let pedidos:any[]=[];
const probar=async(statuses:{status:number;body:string}[],herramientas:any[]=tools,abort=()=>false)=>{
 pedidos=[];logs.length=0;
 return llamar('http://127.0.0.1:11434','modelo:1.2b',mensajes,.5,abort,herramientas,async(_u:string,o:any)=>{pedidos.push(JSON.parse(o.body));const r=statuses[Math.min(pedidos.length-1,statuses.length-1)];return new Response(r.body,{status:r.status});});
};
let r=await probar([{status:400,body:'{"error":"modelo does not support tools"}'},{status:200,body:'{"message":{"content":"hola"}}'}]);
ck('rechazo tools reproduce 400 y recupera texto',r.message.content.endsWith('hola')&&r.message.content.includes('Ollama rechazó herramientas nativas')&&r.message.content.includes('en este turno')&&pedidos.length===2);
ck('tools solo en primera petición, campo ausente en respaldo',pedidos[0].tools.length===1&&!('tools' in pedidos[1]));
ck('no cambia modelo ni mensajes',pedidos.every(p=>p.model==='modelo:1.2b'&&JSON.stringify(p.messages)===JSON.stringify(mensajes)));
ck('motivo visible sin prometer acciones',logs.join('').includes('does not support tools')&&logs.join('').includes('sin prometer acciones'));
r=await probar([{status:400,body:'{"error":"does not support tools"}'}]);ck('400 repetido no bucle infinito',r===null&&pedidos.length===2&&logs.join('').includes('HTTP 400'));
r=await probar([{status:400,body:'{"error":"context length exceeded"}'}]);ck('400 contexto no deshabilita tools ni reintenta',r===null&&pedidos.length===1&&logs.join('').includes('context length exceeded'));
r=await probar([{status:404,body:'{"error":"model not found"}'}]);ck('modelo inexistente diagnóstico específico',r===null&&pedidos.length===1&&logs.join('').includes('model not found'));
r=await probar([{status:200,body:'{"message":{"tool_calls":[{"function":{"name":"read_file"}}]}}'}]);ck('modelo compatible conserva herramientas',pedidos.length===1&&r.message.tool_calls[0].function.name==='read_file');
r=await probar([{status:200,body:'{"message":{"content":"ok"}}'}],[]);ck('chat sin herramientas omite tools incluso al inicio',pedidos.length===1&&!('tools' in pedidos[0])&&r.message.content==='ok');
r=await probar([{status:503,body:'{"error":"loading"}'}]);ck('errores temporales conservan límite tres intentos',r===null&&pedidos.length===3&&logs.join('').includes('loading'));
r=await probar([{status:200,body:'{}'}],tools,()=>true);ck('cancelado no llama a Ollama',r===null&&pedidos.length===0);
console.log(`RESULTADO FINAL ollamaCompatTools: ${ok} correctas · 0 fallos`);
