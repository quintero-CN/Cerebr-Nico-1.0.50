import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import http from 'node:http';
import { StreamContext } from '../server/streamContext';
import { fetchEsperaManual, esInferenciaSinPlazo } from '../server/fetchEsperaManual';
import { HighPerformanceAIStreamer } from '../src/utils/engine';
let n=0; const ck=(s:string,v:unknown)=>{assert(v,s);n++;console.log('PASS '+s);};
class Res extends EventEmitter { writableEnded=false; salida=''; write(s:string){this.salida+=s;return true;} end(){this.writableEnded=true;this.emit('close');} }
const r=new Res();const c=new StreamContext(r as any);c.esperarDecisionManual();c.setRelojDePrimerByte(600000,'local');c.sendChunk('a');c.latido('cargando');
ck('primer byte, chunk y latido no rearman cierre local',(c as any).watchdog===null);
ck('heartbeat conservado',(c as any).heartbeatTimer!==null);
c.sendError('error real');ck('error real cierra y limpia',r.writableEnded&&(c as any).heartbeatTimer===null);
const b={method:'POST',body:JSON.stringify({model:'qwen3.5:4b'})};
ck('local chat sin plazo',esInferenciaSinPlazo('http://127.0.0.1:11434/api/chat',b));
ck('show mantiene plazo de diagnóstico',!esInferenciaSinPlazo('http://127.0.0.1:11434/api/show',b));
ck('alias cloud loopback también espera sin plazo (CLOUD-R5), con cancelación',esInferenciaSinPlazo('http://127.0.0.1:11434/api/chat',{...b,body:'{"model":"x:cloud"}'}));
ck('embeddings no cambia',!esInferenciaSinPlazo('http://127.0.0.1:11434/api/embed',b));
let cerrado=false;
const srv=http.createServer((req,res)=>{req.resume();if(req.url==='/api/chat'){setTimeout(()=>{if(!res.destroyed){res.writeHead(200,{'Content-Type':'application/json'});res.end('{"done":true}');}},60);}else {res.writeHead(200);res.write('{');res.on('close',()=>{cerrado=true;});}});
await new Promise<void>(resolve=>srv.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${(srv.address() as any).port}`;
try {
 const x=await fetchEsperaManual(base+'/api/chat',b);ck('cabeceras demoradas y cuerpo reales',JSON.parse(await x.text()).done);
 const a=new AbortController();const y=await fetchEsperaManual(base+'/api/generate',{...b,signal:a.signal});const reading=y.text();a.abort(new Error('manual'));await assert.rejects(reading);await new Promise(resolve=>setTimeout(resolve,20));ck('cancelar aborta cuerpo HTTP real',cerrado);
 const a2=new AbortController();const p=fetchEsperaManual(base+'/api/chat',{...b,signal:a2.signal});a2.abort(new Error('manual'));await assert.rejects(p);ck('cancelación antes de cabeceras conservada',true);
} finally {srv.closeAllConnections();await new Promise<void>(resolve=>srv.close(()=>resolve()));}
const original=globalThis.fetch;(globalThis as any).requestAnimationFrame=()=>1;(globalThis as any).cancelAnimationFrame=()=>{};
try {
 let reads=0,done=0,errors=0;
 (globalThis as any).fetch=async()=>({ok:true,body:{getReader:()=>({read:async()=>{reads++;if(reads===1)return {done:false,value:new TextEncoder().encode('data: {"done":true,"model":"real"}\n\n')};throw new Error('no debe leer tras done');},cancel:async()=>{},releaseLock:()=>{}})}});
 await new HighPerformanceAIStreamer().stream('hola',[],[],{provider:'ollama',model:'qwen3.5:4b',perfilEjecucion:'chat'},{onChunk:()=>{},onDone:()=>{done++;},onError:()=>{errors++;}});
 ck('done SSE es terminal aunque HTTP no cierre',reads===1&&done===1&&errors===0);
 reads=0;done=0;errors=0;
 (globalThis as any).fetch=async()=>({ok:true,body:{getReader:()=>({read:async()=>{reads++;return {done:true};},cancel:async()=>{},releaseLock:()=>{}})}});
 await new HighPerformanceAIStreamer().stream('hola',[],[],{provider:'ollama',model:'qwen3.5:4b',perfilEjecucion:'chat'},{onChunk:()=>{},onDone:()=>{done++;},onError:()=>{errors++;}});
 ck('EOF sin done es error local sin reintento',done===0&&errors===1&&reads===1);
} finally {globalThis.fetch=original;}
const engine=fs.readFileSync('src/utils/engine.ts','utf8');const app=fs.readFileSync('src/App.tsx','utf8');const server=fs.readFileSync('server.ts','utf8');
ck('transporte local sin reloj lectura',engine.includes('if (esperaLocalManual) return reader.read()'));
ck('error no desencola automáticamente',!app.slice(app.indexOf('onError: (errMsg) => {'),app.indexOf('onError: (errMsg) => {')+7000).includes('desencolarSiguiente(nextHistory)'));
ck('respuesta incompleta no dispara cola',app.includes('if (!(meta as any)?.incompleto && desencolarSiguiente(nextHistory))'));
ck('stream local activa espera manual',server.includes('ctx.esperarDecisionManual();'));
console.log(`ESPERA MANUAL 1050: ${n} correctas · 0 fallidas`);
