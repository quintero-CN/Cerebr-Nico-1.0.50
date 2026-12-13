import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import {EventEmitter} from 'node:events';
import {fetchCloud} from '../server/fetchCloud';
import {fetchCloudSinPlazo} from '../server/fetchCloudSinPlazo';
import {StreamContext} from '../server/streamContext';
import {plazoApi} from '../server/middleware/plazoApi';

test('cloud ignora plazo propio de catálogo en generación y no altera cuerpo ni herramientas',async()=>{
 const real=globalThis.fetch;let recibido:any,signal:any;
 globalThis.fetch=(async(_u:any,i:any)=>{recibido=JSON.parse(i.body);signal=i.signal;await new Promise(r=>setTimeout(r,65));assert(!signal.aborted);return new Response('{"ok":true}');}) as any;
 const body={model:'r28-cloud',messages:[{role:'user',content:'hola'},{role:'tool',content:'x'.repeat(778468)}],tools:[{type:'function',function:{name:'read_file'}}]};
 try{const r=await fetchCloud('https://api.z.ai/api/paas/v4/chat/completions',{method:'POST',body:JSON.stringify(body)},{plazoMs:1});assert.equal(r.status,200);assert.deepEqual(recibido,body);}finally{globalThis.fetch=real;}
});
test('cancelación antes de cabeceras no se convierte en vencimiento ni cuarentena',async()=>{
 const real=globalThis.fetch;const c=new AbortController();
 globalThis.fetch=(async(_u:any,i:any)=>new Promise((_resolve,reject)=>i.signal.addEventListener('abort',()=>reject(c.signal.reason),{once:true}))) as any;
 try{const p=fetchCloud('https://api.z.ai/api/paas/v4/chat/completions',{body:'{"model":"r28-cancelar"}',signal:c.signal});c.abort(new Error('Detener usuario'));await assert.rejects(p,/Detener usuario/);}finally{globalThis.fetch=real;}
});
test('HTTP real demorado, cuerpo demorado, 1261 preservado y cancelación de socket',async()=>{
 let cerrado=false;
 const s=http.createServer((req,res)=>{req.resume();if(req.url==='/cancelar'){res.writeHead(200);res.write('{');res.on('close',()=>cerrado=true);}else if(req.url==='/1261'){res.writeHead(400);res.end('{"error":{"code":"1261","message":"Prompt exceeds max length"}}');}else setTimeout(()=>{res.writeHead(200);res.write('{"ok":');setTimeout(()=>res.end('true}'),45);},45);});
 await new Promise<void>(r=>s.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${(s.address() as any).port}`;
 try{const r=await fetchCloudSinPlazo(base+'/lento',{method:'POST',body:'{}'});assert.deepEqual(await r.json(),{ok:true});const rechazo=await fetchCloudSinPlazo(base+'/1261');assert.equal(rechazo.status,400);assert.match(await rechazo.text(),/1261/);const c=new AbortController();const x=await fetchCloudSinPlazo(base+'/cancelar',{signal:c.signal});const lectura=x.text();c.abort(new Error('Detener'));await assert.rejects(lectura);await new Promise(r=>setTimeout(r,25));assert(cerrado);}finally{s.closeAllConnections();await new Promise<void>(r=>s.close(()=>r()));}
});
test('stream sin reloj conserva heartbeat y error terminal; endpoint no recibe plazo de socket',()=>{
 class Res extends EventEmitter{writableEnded=false;salida='';write(s:string){this.salida+=s;return true;}end(){this.writableEnded=true;this.emit('close');}}
 const r=new Res();const ctx=new StreamContext(r as any);ctx.esperarDecisionManual();ctx.setRelojDePrimerByte(1,'cloud');ctx.sendChunk('respuesta');assert.equal((ctx as any).watchdog,null);assert((ctx as any).heartbeatTimer);ctx.sendError('error real');assert(r.writableEnded);assert.equal((ctx as any).heartbeatTimer,null);
 let ms=-1,next=0;plazoApi()({originalUrl:'/api/ai/stream',url:'/api/ai/stream'} as any,{setTimeout:(v:number)=>ms=v} as any,()=>next++);assert.equal(ms,0);assert.equal(next,1);
});
test('cableado servidor y navegador sin corte cloud; SDK Gemini recibe cancelación de sesión',()=>{
 const s=fs.readFileSync('server.ts','utf8'),ui=fs.readFileSync('src/utils/engine.ts','utf8');assert(s.includes('const ctx = new StreamContext(res); ctx.esperarDecisionManual();'));assert(ui.includes('const esperaLocalManual = true;'));assert(!s.includes('relojGemini = setTimeout(() => ctrlGemini.abort()'));assert(s.includes('abortSignal: turnoPCerebro()?.control.signal || ctrlGemini.signal'));
});
