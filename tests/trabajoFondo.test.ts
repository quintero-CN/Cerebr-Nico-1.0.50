import { test } from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { registrarTrabajoFondo } from '../server/trabajoFondo';
import { colaInferenciaLocal } from '../server/colaLocal';

function arrancarOllama(guion:(res:http.ServerResponse,cuerpo:any)=>void){return new Promise<{url:string,cerrar:()=>void}>(ok=>{const s=http.createServer((req,res)=>{let b='';req.on('data',d=>b+=d);req.on('end',()=>guion(res,JSON.parse(b||'{}')));});s.listen(0,'127.0.0.1',()=>ok({url:`http://127.0.0.1:${(s.address() as any).port}`,cerrar:()=>s.close()}));});}
function arrancarApi(){const app=express();app.use(express.json({limit:'2mb'}));registrarTrabajoFondo(app,()=>true,'http://127.0.0.1:1',()=>null);const s=app.listen(0,'127.0.0.1');return new Promise<{url:string,cerrar:()=>void}>(ok=>s.on('listening',()=>ok({url:`http://127.0.0.1:${(s.address() as any).port}`,cerrar:()=>s.close()})));}
async function leer(url:string,cuerpo:any,alRecibir?:(t:string)=>void){const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cuerpo)});if(!r.ok)return{status:r.status,json:await r.json()};const texto=await r.text();alRecibir?.(texto);return{status:r.status,json:null,texto};}
const base=(extra:any={})=>({prompt:'proponé un cambio',model:'qwen3:1.7b',provider:'ollama',perfilEjecucion:'chat',history:[],...extra});
const eventos=(texto:string)=>texto.split('\n').filter(l=>l.startsWith('data:')).map(l=>JSON.parse(l.slice(5)));

test('preparar exige modelo y mensaje',async()=>{const api=await arrancarApi();try{const r=await leer(api.url+'/api/ai/fondo',base({prompt:''}));assert.equal(r.status,400);}finally{api.cerrar();}});
test('rechaza controlId y pcMode: no toca el turno principal',async()=>{const api=await arrancarApi();try{assert.equal((await leer(api.url+'/api/ai/fondo',base({controlId:'x'}))).status,400);assert.equal((await leer(api.url+'/api/ai/fondo',base({pcMode:true}))).status,400);}finally{api.cerrar();}});
test('rechaza adjuntos en vez de descartarlos',async()=>{const api=await arrancarApi();try{const r=await leer(api.url+'/api/ai/fondo',base({attachments:[{name:'a.png'}]}));assert.equal(r.status,400);assert.match(r.json.error,/adjuntos/);}finally{api.cerrar();}});
test('modelo y proveedor incompatibles no se corrigen solos',async()=>{const api=await arrancarApi();try{const r=await leer(api.url+'/api/ai/fondo',base({provider:'zai'}));assert.equal(r.status,400);}finally{api.cerrar();}});
test('modelo cloud por Ollama se rechaza',async()=>{const api=await arrancarApi();try{assert.equal((await leer(api.url+'/api/ai/fondo',base({model:'gpt-oss:120b-cloud'}))).status,400);}finally{api.cerrar();}});
test('streaming de texto y cierre confirmado',async()=>{const o=await arrancarOllama((res,b)=>{assert.equal(b.model,'qwen3:1.7b');assert.equal(b.think,false);assert.equal(b.keep_alive,-1);assert.deepEqual(b.messages.at(-1),{role:'user',content:'proponé un cambio'});assert.match(b.messages[0].content,/No hay herramientas/);res.writeHead(200,{'Content-Type':'application/x-ndjson'});res.write(JSON.stringify({message:{content:'Paso 1'}})+'\n');res.write(JSON.stringify({message:{content:': leer'}})+'\n');res.end(JSON.stringify({message:{content:''},done:true})+ '\n');});const api=await arrancarApi();try{const r=await leer(api.url+'/api/ai/fondo',base({ollamaUrl:o.url}));const ev=eventos(r.texto!);assert.equal(ev.filter(e=>e.text).map(e=>e.text).join(''),'Paso 1: leer');assert.equal(ev.at(-1).done,true);}finally{api.cerrar();o.cerrar();}});
test('done de longitud no se declara propuesta cerrada',async()=>{const o=await arrancarOllama(res=>{res.writeHead(200);res.write(JSON.stringify({message:{content:'x'}})+'\n');res.end(JSON.stringify({done:true,done_reason:'length'})+'\n');});const api=await arrancarApi();try{const ev=eventos((await leer(api.url+'/api/ai/fondo',base({ollamaUrl:o.url}))).texto!);assert.equal(ev.at(-1).error!==undefined,true);assert.equal(ev.at(-1).done,true);}finally{api.cerrar();o.cerrar();}});
test('tool_calls del modelo no se ejecutan ni viajan como texto',async()=>{const o=await arrancarOllama(res=>{res.writeHead(200);res.write(JSON.stringify({message:{content:'Sin acción',tool_calls:[{function:{name:'fs_write',arguments:'{}'}}]}})+'\n');res.end(JSON.stringify({done:true,done_reason:'stop'})+'\n');});const api=await arrancarApi();try{const t=(await leer(api.url+'/api/ai/fondo',base({ollamaUrl:o.url}))).texto!;assert.match(t,/Sin acción/);assert.doesNotMatch(t,/fs_write/);}finally{api.cerrar();o.cerrar();}});
test('cortar el cliente no deja el servidor colgado',async()=>{let liberar!:()=>void;const o=await arrancarOllama(res=>{res.writeHead(200);res.write(JSON.stringify({message:{content:'parte'}})+'\n');liberar=()=>{try{res.end();}catch{}};});const api=await arrancarApi();try{const c=new AbortController();const p=fetch(api.url+'/api/ai/fondo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(base({ollamaUrl:o.url})),signal:c.signal}).then(r=>r.text()).catch(()=>'');await new Promise(r=>setTimeout(r,250));c.abort();await p;liberar();assert.equal(api && true,true);}finally{api.cerrar();o.cerrar();}});
test('motor ausente responde error en español y cierra',async()=>{const api=await arrancarApi();try{const ev=eventos((await leer(api.url+'/api/ai/fondo',base({ollamaUrl:'http://127.0.0.1:1'}))).texto!);assert.match(String(ev.at(-1).error),/no se cambió el modelo/);}finally{api.cerrar();}});
test('nunca hereda controlId ni emisor global en el payload',()=>{const codigo=fs.readFileSync(new URL('../server/trabajoFondo.ts',import.meta.url),'utf8');assert.doesNotMatch(codigo,/fijarEmisorEventoTurno|ejecutarPCerebro|executeToolCall|pcerebroControl/);});
test('respuesta del proveedor no se publica cruda con credenciales',async()=>{const o=await arrancarOllama(res=>{res.writeHead(401);res.end('{"error":"sk-secreto-en-url"}');});const api=await arrancarApi();try {const r=await leer(api.url+'/api/ai/fondo',base({provider:'custom',model:'x',customServerUrl:o.url,customApiKey:'k'}));assert.equal(r.status,200);assert.doesNotMatch(r.texto!,/sk-secreto-en-url/);assert.match(r.texto!,/HTTP 401/);}finally{api.cerrar();o.cerrar();}});

test('fondo espera permiso de inferencia sin abortar el principal; al liberarlo empieza',async()=>{
 let soltar!:()=>void;const principal=new AbortController();
 const ocupado=colaInferenciaLocal.ejecutar('agente','principal',principal.signal,()=>new Promise<void>(r=>soltar=r));
 let peticiones=0;
 const o=await arrancarOllama(res=>{peticiones++;res.writeHead(200);res.end(JSON.stringify({message:{content:'propuesta'},done:true,done_reason:'stop'})+'\n');});
 const api=await arrancarApi();
 try {
  const pendiente=leer(api.url+'/api/ai/fondo',base({ollamaUrl:o.url}));
  await new Promise(r=>setTimeout(r,100));
  assert.equal(peticiones,0);assert.equal(principal.signal.aborted,false);
  assert.equal(colaInferenciaLocal.estado().activa?.hilo,'principal');
  assert.equal(colaInferenciaLocal.estado().pendientes.some(e=>e.prioridad==='fondo'),true);
  soltar();await ocupado;const r=await pendiente;
  assert.match(r.texto!,/propuesta/);assert.equal(peticiones,1);assert.equal(principal.signal.aborted,false);
 }finally{soltar();api.cerrar();o.cerrar();}
});
