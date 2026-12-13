import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {registrarBrain} from '../server/routers/brain';
let ok=0;const errores:string[]=[];
async function caso(n:string,f:()=>any){try{await f();ok++;console.log('PASS '+n)}catch(e:any){errores.push(n+': '+e.message)}}
async function main(){
const root=fs.mkdtempSync(path.join(os.tmpdir(),'cn-relevo-router-'));const rutas=new Map<string,any>();const app:any={};for(const m of ['get','post','delete'])app[m]=(u:string,...h:any[])=>rutas.set(m+' '+u,h.at(-1));
let locales=0,nubes=0;const contextos:any[]=[];
try{
registrarBrain(app,{brain:{} as any,sandboxAuthorized:()=>true,RAM_GB:16,CPU_CORES:4,PROJECT_ROOT:root,OLLAMA_DEFAULT:'http://127.0.0.1:11434',escribirImagenEnProyecto:()=>'',transportarABoveda:async()=>'',nombreProyectoSandbox:()=>'prueba',pareceModeloOllamaPlan:()=>false,callOllamaNonStreaming:async(...args:any[])=>{locales++;contextos.push(args);return {message:{content:'análisis local de prueba'}}},proveedorDesdeModeloPlan:()=>'',clavePorProveedorPlan:()=>undefined,modeloNubePorDefecto:()=>'',pedirAModeloNubePlan:async()=>{nubes++;return 'análisis cloud de prueba'},resolveSafePath:r=>path.resolve(root,r),fijarCredencialesNubePlan:()=>{},credsNubePlan:()=>({})});
async function llamar(m:string,u:string,body:any={},id=''){let status=200,data:any;const res:any={status:(s:number)=>{status=s;return res},json:(d:any)=>{data=d;return res}};await rutas.get(m+' '+u)({body,params:{id}},res);return {status,data}}
let id='';
await caso('Crear local sin bloqueo cloud y con ID único',async()=>{const r=await llamar('post','/api/brain/plan',{objetivo:'Analizar archivo',tareas:[{id:'1',titulo:'leer',tipo:'modelo',datos:{prompt:'analizar'}}],conexion:{provider:'ollama',modelo:'qwen:0.6b'},autoLanzar:false});assert.equal(r.status,200);id=r.data.planId;assert.ok(id);assert.equal(locales,0)});
await caso('Objetivo repetido devuelve plan existente',async()=>{const r=await llamar('post','/api/brain/plan',{objetivo:'Analizar archivo',tareas:[{titulo:'otro',tipo:'modelo'}],conexion:{provider:'ollama',modelo:'otro'},autoLanzar:false});assert.equal(r.status,409);assert.equal(r.data.planId,id)});
await caso('Relevo explícito cloud conserva mismo ID',async()=>{const r=await llamar('post','/api/brain/plan/:id/handoff',{revision:1,conexion:{provider:'gemini',modelo:'gemini-prueba'},claves:{gemini:'clave-falsa-de-prueba'}},id);assert.equal(r.status,200);assert.equal(r.data.planId,id);assert.equal(r.data.revision,2);assert.equal(nubes,0)});
await caso('Relevo local de puente autorizado conserva ID',async()=>{const r=await llamar('post','/api/brain/plan/:id/handoff',{revision:2,conexion:{provider:'ollama',modelo:'modelo-gguf',ollamaUrl:'http://127.0.0.1:11436'}},id);assert.equal(r.status,200);assert.equal(r.data.revision,3)});
await caso('Reanudar ejecuta selección y lee hoja vigente',async()=>{assert.equal((await llamar('post','/api/brain/plan/:id/resume',{},id)).status,200);let p:any;for(let i=0;i<100;i++){p=(await llamar('get','/api/brain/plan/:id',{},id)).data.plan;if(!p.enSegundoPlano)break;await new Promise(r=>setTimeout(r,10))}assert.equal(p.estado,'hecho');assert.equal(locales,1);assert.equal(nubes,0);assert.equal(contextos[0][0],'http://127.0.0.1:11436');assert.equal(contextos[0][1],'modelo-gguf');assert.ok(JSON.stringify(contextos[0][2]).includes('HOJA DE RUTA'));assert.equal(p.revisionRelevo,3)});
await caso('Consulta de hoja y checkpoint reales en disco',async()=>{const h=(await llamar('get','/api/brain/plan/:id/hoja-motor',{},id)).data.hoja;assert.equal(h.planId,id);assert.equal(h.pasos[0].estado,'hecha');const archivos=fs.readdirSync(path.join(root,'.cerebro-db'));assert.ok(archivos.some(a=>a.includes('plan')))});
await caso('URL ajena no abre una llamada local',async()=>{const r=await llamar('post','/api/brain/plan/:id/handoff',{revision:3,conexion:{provider:'ollama',modelo:'otro',ollamaUrl:'http://192.168.1.2:11434'}},id);assert.equal(r.status,400);assert.equal(locales,1)});
}finally{fs.rmSync(root,{recursive:true,force:true})}
console.log(`${ok} comprobaciones OK · ${errores.length} FALLO`);errores.forEach(e=>console.error(e));process.exitCode=errores.length?1:0;
}main().catch(e=>{console.error(e);process.exitCode=1});
