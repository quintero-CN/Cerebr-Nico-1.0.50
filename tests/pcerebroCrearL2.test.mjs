import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearPCerebro} from '../scripts/crear-pcerebro-nativo.mjs';
const nombre='cerebronico-pcerebro:0.8b',base='base:local';
const json=x=>new Response(JSON.stringify(x),{headers:{'Content-Type':'application/json'}});
test('instalador usa API moderna, tres hilos y verificación final sin pull',async()=>{
 const llamadas=[];let creado=false;
 const fetchImpl=async(u,init)=>{const ruta=new URL(u).pathname,b=init.body?JSON.parse(init.body):null;llamadas.push({ruta,b});if(ruta==='/api/tags')return json({models:[{name:base},...(creado?[{name:nombre}]:[])]});if(ruta==='/api/show')return json({details:{family:'qwen'}});if(ruta==='/api/create'){creado=true;return json({status:'success'});}throw Error('Ruta inesperada');};
 const r=await crearPCerebro({fetchImpl,base});assert.equal(r.estado,'creado-verificado');const c=llamadas.find(x=>x.ruta==='/api/create').b;assert.equal(c.from,base);assert.equal(c.parameters.num_thread,3);assert(c.system.includes('único objeto JSON'));assert.equal(c.stream,false);assert(!llamadas.some(x=>x.ruta==='/api/pull'));assert.equal(llamadas.filter(x=>x.ruta==='/api/tags').length,2);
});
test('base ausente o cloud no permite crear ni descargar',async()=>{
 for(const cloud of [false,true]){let creaciones=0;await assert.rejects(crearPCerebro({base,fetchImpl:async u=>{const r=new URL(u).pathname;if(r==='/api/tags')return json({models:cloud?[{name:base}]:[]});if(r==='/api/show')return json({remote_model:'cloud'});creaciones++;return json({});}}));assert.equal(creaciones,0);}
});
test('comprobar es sólo lectura, destino existente no se sobrescribe y host remoto se rechaza',async()=>{
 for(const existente of [false,true]){let escrituras=0;const r=await crearPCerebro({base,comprobar:true,fetchImpl:async u=>{const p=new URL(u).pathname;if(p==='/api/tags')return json({models:[{name:base},...(existente?[{name:nombre}]:[])]});if(p==='/api/show')return json({});escrituras++;return json({});}});assert.equal(escrituras,0);assert.equal(r.estado,existente?'existente':'comprobado-sin-crear');}
 await assert.rejects(crearPCerebro({ollama:'http://example.invalid'}));
});
test('creación sin confirmación success no se anuncia como instalada',async()=>{
 await assert.rejects(crearPCerebro({base,fetchImpl:async u=>new URL(u).pathname==='/api/tags'?json({models:[{name:base}]}):new URL(u).pathname==='/api/show'?json({}):json({status:'processing'})}));
});
