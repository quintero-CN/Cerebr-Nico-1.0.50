import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {ejecutarPCerebro} from '../server/pcerebro';
import {conTurnoPCerebro} from '../server/pcerebroControl';
import {ejecutarPCerebroNativo} from '../server/pcerebroNativo';
import {bucleAgente,parsearAccion} from '../server/pcerebroAgente';
const json=(a:any)=>new Response(JSON.stringify({message:{content:JSON.stringify(a)}}),{headers:{'Content-Type':'application/json'}});
test('JSON inválido después de un paso no delega ni oculta lo ejecutado',async()=>{
 let n=0;const r=await bucleAgente('pedido',{preguntar:async()=>++n===1?' {"accion":"listar","args":{}}':'basura',ejecutar:async()=>({ok:true,salida:'observado'})});
 assert.equal(r.estado,'cortado');assert.equal(r.pasos.length,1);
});
test('cancelado después del modelo no ejecuta ni responde éxito',async()=>{
 let cancelado=false;let llamadas=0;const r=await bucleAgente('pedido',{preguntar:async()=>{cancelado=true;return '{"accion":"responder","args":{"texto":"hecho"}}';},ejecutar:async()=>{llamadas++;return {ok:true,salida:''};},cancelado:()=>cancelado});
 assert.equal(r.estado,'cortado');assert.equal(llamadas,0);
});
test('responder hecho después de un fallo no convierte el turno en éxito',async()=>{
 let n=0;const r=await bucleAgente('pedido',{preguntar:async()=>JSON.stringify(++n===1?{accion:'leer',args:{ruta:'x'}}:{accion:'responder',args:{texto:'hecho'}}),ejecutar:async()=>({ok:false,salida:'no existe'})});
 assert.equal(r.estado,'cortado');assert.equal(r.respuestaFinal,undefined);
});
test('escritura no sobrescribe y cancelación entre escritura y relectura corta',async()=>{
 for(const existe of [true,false]){
 let cancelado=false;const rutas:string[]=[];
 const r=await ejecutarPCerebroNativo('pedido',{bloqueo:()=>null,cancelado:()=>cancelado,progreso:()=>{},resolverRuta:r=>r,fetchLocal:async()=>json({accion:'escribir',args:{ruta:'C:/p/a.txt',texto:'hola'}}),puente:async ruta=>{rutas.push(ruta);if(ruta==='/api/fs/list')return {ok:true,items:existe?['a.txt']:[]};if(ruta==='/api/fs/write'){cancelado=true;return {ok:true};}throw Error('No debe releer tras cancelar');}},{raiz:'C:/p',proveedor:'ollama',maxPasos:1,permisos:{escritura:true,borrado:false,ejecucion:false}});
 assert.notEqual(r?.estado,'completado');assert.equal(rutas.includes('/api/fs/write'),!existe);assert.equal(rutas.includes('/api/fs/read'),false);
 }
});
test('HTTP erróneo libera el cuerpo de la cola local',async()=>{
 let cancelado=false;
 const r=await ejecutarPCerebroNativo('pedido',{bloqueo:()=>null,cancelado:()=>false,progreso:()=>{},resolverRuta:r=>r,puente:async()=>{throw Error('sin puente');},fetchLocal:async()=>new Response(new ReadableStream({cancel(){cancelado=true;}}),{status:500})},{raiz:'C:/p',proveedor:'ollama'});
 assert.equal(r?.estado,'cortado');assert.equal(cancelado,true);
});
test('enganche real: modelo explícito, tres hilos, progreso, sin endpoints nuevos',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cn-nativo-'));const old=globalThis.fetch;let fetchs=0;const cuerpos:any[]=[];const rutas:string[]=[];const eventos:any[]=[];let texto='';let dones=0;
 const control=new AbortController();const t={localVerificado:true,toolsNativas:false,estado:{modo:'chat' as const,pc:true,generacion:0,controles:new Set([control])},generacion:0,control,id:'test-nativo',modelo:'cerebronico-pcerebro:0.8b',proveedor:'ollama',hilo:'hilo-test',raiz:dir};
 globalThis.fetch=(async(_u:any,init:any)=>{if(String(_u).endsWith('/api/show'))return new Response(JSON.stringify({details:{family:'qwen'}}));cuerpos.push(JSON.parse(init.body));return json(++fetchs===1?{accion:'listar',args:{ruta:dir}}:{accion:'responder',args:{texto:'a.txt observado'}});}) as any;
 try{
 const handled=await conTurnoPCerebro(t,()=>ejecutarPCerebro('lee el entorno disponible',{sendTaskEvent:e=>eventos.push(e),sendChunk:s=>texto+=s,sendDone:()=>{dones++;}},async ruta=>{rutas.push(ruta);if(ruta==='/api/pc/info')return {ok:true,desktop:dir,documents:dir,downloads:dir};if(ruta==='/api/fs/list')return {ok:true,items:['a.txt']};throw Error('Endpoint inesperado');},dir));
 assert(handled);assert.equal(dones,1);assert.equal(fetchs,2);assert.match(texto,/a.txt observado/);assert(eventos.some(e=>e.pcerebroNativo?.tipo==='inicio'));
 for(const b of cuerpos){assert.equal(b.options.num_thread,3);assert.equal(b.options.num_ctx,4096);assert.equal(b.think,false);assert.equal(b.keep_alive,-1);}
 assert(!rutas.includes('/api/exec')&&!rutas.includes('/api/fs/delete'));
 }finally{globalThis.fetch=old;fs.rmSync(dir,{recursive:true,force:true});}
});
test('PC OFF no consulta modelo ni puente',async()=>{
 const control=new AbortController();let llamadas=0;
 const t={estado:{modo:'agente' as const,pc:false,generacion:0,controles:new Set([control])},generacion:0,control,id:'test',modelo:'cerebronico-pcerebro:0.8b',proveedor:'ollama',hilo:'hilo'};
 assert.equal(await conTurnoPCerebro(t,()=>ejecutarPCerebro('Necesito un resumen',{sendTaskEvent:()=>{},sendChunk:()=>{},sendDone:()=>{}},async()=>{llamadas++;return {ok:true};},process.cwd())),false);assert.equal(llamadas,0);
});

test('una sola acción: no listas ni argumentos objeto coercionados a texto',()=>{
 assert.equal(parsearAccion('[{"accion":"listar","args":{}}]').ok,false);
 assert.equal(parsearAccion('{"accion":"escribir","args":{"ruta":"x","texto":{"inventado":true}}}').ok,false);
});
