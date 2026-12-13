import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {siguienteDisponible,notaIntegracionFondo} from '../src/engine/colaFondo';
import {resolverPedidoDirectoR17} from '../src/engine/pedidoDirectoR17';
const require=createRequire(import.meta.url);const {transformSync}=require('esbuild');
const app=fs.readFileSync('src/App.tsx','utf8');const i=app.indexOf('  const desencolarSiguiente = '),j=app.indexOf('  const isStreamingRef = ',i);assert(i>=0&&j>i);
function arnes(){
 const c:any={colaPausadaRef:{current:false},despachoColaRef:{current:false},isStreamingRef:{current:false},preparingSendRef:{current:false},messageQueueRef:{current:[{id:'siguiente',text:'te doy los permisos creala',attachments:[]}]},raizTrabajoRef:{current:null},carpetaVinculadaRef:{current:null},messagesRef:{current:[{role:'user',content:'hola'}]},timers:[],envios:[]};
 const vars:any={...c,siguienteDisponible,notaIntegracionFondo,setTimeout:(f:any)=>c.timers.push(f),setMessageQueue:(f:any)=>c.messageQueueRef.current=f(c.messageQueueRef.current),setTerminalLogs:()=>{},handleSendMessageWithRAGRef:{current:async(text:string)=>{c.envios.push(resolverPedidoDirectoR17(text,c.messagesRef.current));c.isStreamingRef.current=true;}}};
 const src=transformSync(app.slice(i,j)+'\nreturn desencolarSiguiente;',{loader:'tsx',target:'es2022'}).code;
 c.despachar=new Function(...Object.keys(vars),src)(...Object.values(vars));c.paso=()=>c.timers.shift()?.();return c;
}
test('despachador React real admite una sola vez con historia de cierre, no ref viejo',()=>{const c=arnes();const historia=[{role:'user',content:'crea una carpeta en el escritorio con nombre conmanos'},{role:'assistant',content:'pendiente'}];assert(c.despachar(historia));assert(!c.despachar(historia));c.paso();assert.equal(c.envios.length,1);assert.deepEqual(c.envios[0],{intent:'mkdir',path:'Desktop/conmanos'});assert.equal(c.messageQueueRef.current.length,0);assert.equal(c.messagesRef.current,historia);});
test('despachador real no pierde fila ni contexto si Detener ocurre antes de admitir',()=>{const c=arnes();const previo=c.messagesRef.current;assert(c.despachar([{role:'user',content:'crea una carpeta en el escritorio con nombre conmanos'}]));c.colaPausadaRef.current=true;c.paso();assert.equal(c.envios.length,0);assert.equal(c.messageQueueRef.current.length,1);assert.equal(c.messagesRef.current,previo);});
