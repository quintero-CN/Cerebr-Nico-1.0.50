import {opcionesRemotasR5,esRemotoVerificadoR5} from '../src/engine/opcionesRemotasR5';
import {consolidarSystemAlInicio} from '../server/normalizarOllama';
import { transform } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepararCatalogoLocal,activarEsquemaLocal} from '../server/catalogoProgresivoLocal';
import {sanearYVentana,comprobarPresupuestoOllama,presupuestoOllama} from '../server/normalizarOllama';
import {esSaludoSinObra} from '../src/engine/saludoSinObra';
let ok=0,mal=0; function caso(n:string,f:()=>void){try{f();ok++;console.log('PASS '+n);}catch(e){mal++;console.error('FAIL '+n,e);}}
const fixture=()=>Array.from({length:112},(_,i)=>({type:'function',function:{name:'herramienta_'+i,description:'detalle '.repeat(60),parameters:{type:'object',properties:{path:{type:'string'}},required:['path']}}}));
const mensajes=[{role:'system',content:'reglas y permisos intactos'},{role:'user',content:'hola'}];
caso('reproduce defecto R7: cabe antes del clamp y falla después',()=>{const t=fixture(),o={num_ctx:32768,num_predict:400};assert(!presupuestoOllama(mensajes,t,o).excedido);prepararCatalogoLocal(t,mensajes,o);assert.equal(t.length,112);const m=sanearYVentana(mensajes,o,8192,undefined,8192,true,t);assert.throws(()=>comprobarPresupuestoOllama(m,t,o));});
caso('R8 prepara después del clamp: 112 contratos disponibles en 8192',()=>{const t=fixture(),orig=structuredClone(t),o={num_ctx:32768,num_predict:400};const m=sanearYVentana(mensajes,o,8192,undefined,8192,true,t);prepararCatalogoLocal(t,m,o);assert.equal(o.num_ctx,8192);assert.equal(t.length,1);assert(!comprobarPresupuestoOllama(m,t,o).excedido);assert.deepEqual(m,mensajes);for(const x of orig)assert.deepEqual(JSON.parse(activarEsquemaLocal(t,{nombre:x.function.name})).herramienta,x);});
caso('catálogo pequeño no cambia',()=>{const t=fixture().slice(0,1),old=structuredClone(t),o={num_ctx:8192,num_predict:400};const m=sanearYVentana(mensajes,o,8192,undefined,8192,true,t);prepararCatalogoLocal(t,m,o);assert.deepEqual(t,old);});
caso('historial excesivo sigue rechazado sin recortar',()=>{const m=[{role:'user',content:'x'.repeat(50000)}],copy=structuredClone(m),t=fixture(),o={num_ctx:8192,num_predict:400};prepararCatalogoLocal(t,m,o);assert.throws(()=>comprobarPresupuestoOllama(m,t,o));assert.deepEqual(m,copy);});
caso('saludos puros sin adjuntos no requieren obra',()=>{for(const s of ['hola','¡Hola!','hola mundo','buenos días','hello'])assert(esSaludoSinObra(s,0));});
caso('órdenes, saludos con órdenes y adjuntos siguen requiriendo guarda',()=>{for(const s of ['hola, borra todo','crea un archivo','hola\nexec','', 'hola <script>'])assert(!esSaludoSinObra(s,0));assert(!esSaludoSinObra('hola',1));});
caso('ambas puertas de UI conservan guarda de obra salvo saludo puro',()=>{const s=fs.readFileSync('src/App.tsx','utf8');assert.equal(s.split('&& !esSaludoSinObra(text, attachments.length)').length-1,2);assert(s.includes('if (requiereObra) await asegurarTrabajoActual(false,"",true)'));assert(s.includes('await asegurarTrabajoActual(creaArchivoR11, text, !creaArchivoR11)'));assert(s.includes('colaPausadaRef.current=true;'));assert(s.includes('colaPausadaRef.current = true; // Error real'));assert(s.includes('Manualmente reintenta también los retenidos, sin duplicar la fila.'));});
caso('streaming y cada paso preparan tras ventana y antes de presupuesto',()=>{const s=fs.readFileSync('server.ts','utf8');for(const [inicio,tools,msg,opt] of [['const saneados = remotoR5 ? consolidarSystemAlInicio(messagesPayload)','activeTools','saneados','opcOllama'],['const mensajesOllamaAgente = remotoR5 ? consolidarSystemAlInicio(messages)','herramientas','mensajesOllamaAgente','opcionesOllamaAgente']]){const block=s.slice(s.indexOf(inicio));const prep=block.indexOf(`prepararCatalogoLocal(${tools}, ${msg}, ${opt}`),check=block.indexOf(`comprobarPresupuestoOllama(${msg}, ${tools}, ${opt}`);assert(prep>0&&check>prep);assert(block.slice(0,check).includes('localVerificado === true'));}});
try {
 const source=fs.readFileSync('server.ts','utf8'),start=source.indexOf('async function callOllamaNonStreaming('),end=source.indexOf('\n// ============================================================================',start);
 const {code}=await transform(source.slice(start,end),{loader:'ts',target:'es2022'});
 const deps={opcionesRemotasR5,esRemotoVerificadoR5,consolidarSystemAlInicio,turnoPCerebro:()=>({localVerificado:true}),prepararCatalogoLocal,sanearYVentana,comprobarPresupuestoOllama,crearFetchLocal:(f:any)=>f,buildOllamaOptions:()=>({num_ctx:32768,num_predict:400}),TOPE_CTX_RAM:8192,contextoDeclaradoDeOllama:async()=>8192,CPU_CORES:4,RAM_GB:16,OLLAMA_CONNECT_TIMEOUT_MS:2000,getProfile:()=>({keepAlive:'5m'}),RETRYABLE_HTTP_STATUS:new Set(),sleepMs:async()=>{},controlPensamientoOllama:()=>({}),console:{log:()=>{},info:()=>{},warn:()=>{}}};
 const call=new Function(...Object.keys(deps),code+'\nreturn callOllamaNonStreaming;')(...Object.values(deps));
 const enviados:any[]=[]; const fake=async(_url:any,init:any)=>{enviados.push(JSON.parse(init.body));return new Response('{"message":{"content":"hola"}}');};
 const t=fixture();const result=await call('http://localhost:11434','alias',mensajes,.3,()=>false,t,fake);
 assert.equal(result.message.content,'hola');assert.equal(enviados.length,1);assert.equal(enviados[0].options.num_ctx,8192);assert.equal(enviados[0].tools[0].function.name,'consultar_esquema_local');assert.equal(enviados[0].tools.length,1);assert.deepEqual(enviados[0].messages,mensajes);
 ok++;console.log('PASS función real de paso: llega a fetch con ventana 8192 y catálogo bajo demanda');
} catch(e) {mal++;console.error('FAIL función real de paso',e);}
console.log(`RESULTADO FINAL transporteColaR8: ${ok} correctas · ${mal} fallos`);process.exitCode=mal?1:0;
