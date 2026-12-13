import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { transformSync } from 'esbuild';
import { registrarAutoLlamado } from '../server/routers/autoLlamado';
import { HighPerformanceAIStreamer } from '../src/utils/engine';
let ok=0;function check(v:unknown,m:string){assert.ok(v,m);ok++;console.log('  ✓ '+m);}
async function main(){
const server=fs.readFileSync('server.ts','utf8');
// Usa el compilador del build: elimina comentarios y tipos sin depender de ScriptTarget.
const executable=transformSync(server,{loader:'ts',format:'esm',legalComments:'none',minify:false}).code;
const calls=(executable.match(/^\s*registrarAutoLlamado\s*\(/gm)||[]).length;
check(calls===1,'registro ejecutable único, no escondido en comentario');
const appText=fs.readFileSync('src/App.tsx','utf8');
const catalog=appText.slice(appText.indexOf('const fetchInstalledModels'),appText.indexOf('if (detected.length > 0)',appText.indexOf('const fetchInstalledModels')));
check(!catalog.includes('/api/tags'),'catálogo del navegador sin consulta directa a Ollama');
check(catalog.includes('/api/ollama/models?url='),'catálogo usa proxy mismo origen');
check(!appText.includes('conversacion: "global"'),'cierre identifica hilo/proyecto');
const engine=fs.readFileSync('src/utils/engine.ts','utf8');
check(!engine.includes('requestAnimationFrame('),'transporte no depende del refresco visual');
const temp=fs.mkdtempSync(path.join(process.cwd(),'temp-foco-test-'));
const app=express();app.use(express.json());registrarAutoLlamado(app,{raizDatos:temp});
const http=app.listen(0,'127.0.0.1');await new Promise<void>(resolve=>http.once('listening',resolve));
try{const a=http.address() as any;const response=await fetch(`http://127.0.0.1:${a.port}/api/autoLlamado/cierre`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({conversacion:'hilo-A',conclusion:'pendiente'})});check(response.status===200,'POST cierre real devuelve 200');const data=await response.json();check(data.accion==='callar','ruta respeta autollamado apagado sin gastar modelo');}finally{await new Promise<void>(resolve=>http.close(()=>resolve()));fs.rmSync(temp,{recursive:true,force:true});}
const originalFetch=globalThis.fetch;
const oldRaf=globalThis.requestAnimationFrame;
(globalThis as any).requestAnimationFrame=()=>{throw Error('pestaña oculta: no hay cuadros');};
let controller:ReadableStreamDefaultController<Uint8Array>;
const readable=new ReadableStream<Uint8Array>({start(c){controller=c;}});
globalThis.fetch=async()=>new Response(readable,{headers:{'Content-Type':'text/event-stream'}});
const chunks:string[]=[];let done='';let error='';const enc=new TextEncoder();
try{
const streamer=new HighPerformanceAIStreamer();
const promise=streamer.stream('prueba',[],[],{provider:'zai',model:'glm-4.5-flash'}, {onChunk:(text)=>chunks.push(text),onDone:(text)=>{done=text;},onError:(e)=>{error=String(e);}} as any);
await new Promise(r=>setTimeout(r,20));
controller!.enqueue(enc.encode('data: '+JSON.stringify({text:'Primera parte sin pantalla. '})+'\n\n'));
await new Promise(r=>setTimeout(r,20));
check(chunks.some(s=>s.includes('Primera parte')),'texto procesado antes del cierre con cuadros suspendidos');
controller!.enqueue(enc.encode('data: '+JSON.stringify({heartbeat:true})+'\n\n'));
controller!.enqueue(enc.encode('data: '+JSON.stringify({text:'Segunda parte conservada.'})+'\n\n'));
controller!.enqueue(enc.encode('data: '+JSON.stringify({done:true,model:'glm-4.5-flash'})+'\n\n'));controller!.close();
await promise;
check(error==='','stream oculto termina sin error');check(done.includes('Primera parte')&&done.includes('Segunda parte'),'cierre conserva texto completo');
}finally{globalThis.fetch=originalFetch;(globalThis as any).requestAnimationFrame=oldRaf;}
console.log(`FOCO / PROXY 1050: ${ok} correctas · 0 fallidas`);
}main().catch(e=>{console.error(e);process.exitCode=1;});
