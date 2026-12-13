import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {transformSync} from 'esbuild';
import {ejecutarPCerebro} from '../server/pcerebro';
import {conTurnoPCerebro} from '../server/pcerebroControl';
import {MODELO_PCEREBRO_NATIVO,esPCerebroNativo} from '../src/engine/modeloPCerebroNativo';
const app=fs.readFileSync('src/App.tsx','utf8');
function seleccion(instalado=true,controlOK=true){
 const i=app.indexOf('const cambiarModelo = async'),j=app.indexOf('\n\n  const cambiarMotor',i);assert(i>=0&&j>i);
 let seleccionado='',proveedor='',controles:any[]=[],logs:string[]=[];
 const vars={esPCerebroNativo,MODELO_PCEREBRO_NATIVO,isStreamingRef:{current:false},preparingSendRef:{current:false},availableModels:instalado?[{name:MODELO_PCEREBRO_NATIVO}]:[],setTerminalLogs:(f:any)=>logs=f(logs),cambiarControlPCerebro:async(...a:any[])=>{controles.push(a);return controlOK;},setProvider:(s:string)=>proveedor=s,setCurrentModel:(s:string)=>seleccionado=s,hadExplicitProviderRef:{current:false},proveedorParaModelo:()=> 'ollama'};
 const code=transformSync(app.slice(i,j)+'\nreturn cambiarModelo;',{loader:'tsx',target:'es2022'}).code;
 return {run:new Function(...Object.keys(vars),code)(...Object.values(vars)),vars,get:()=>({seleccionado,proveedor,controles,logs})};
}
test('selección real no activa permisos ni impone Agente por nombre',async()=>{
 const s=seleccion();await s.run(MODELO_PCEREBRO_NATIVO,'ollama');assert.equal(s.get().seleccionado,MODELO_PCEREBRO_NATIVO);assert.equal(s.get().proveedor,'ollama');assert.deepEqual(s.get().controles,[]);
});
test('turno ocupado no cambia modelo; permiso PC no decide selección',async()=>{
 const s=seleccion();s.vars.isStreamingRef.current=true;await s.run(MODELO_PCEREBRO_NATIVO);assert.equal(s.get().seleccionado,'');assert.equal(s.get().controles.length,0);
 const sinPermiso=seleccion(true,false);await sinPermiso.run(MODELO_PCEREBRO_NATIVO,'ollama');assert.equal(sinPermiso.get().seleccionado,MODELO_PCEREBRO_NATIVO);assert.deepEqual(sinPermiso.get().controles,[]);
});
test('selector conserva catálogo honesto; servidor verifica origen, no nombre ni modo',()=>{
 const selector=fs.readFileSync('src/components/ModelSelectorModal.tsx','utf8');assert.match(selector,/id:MODELO_PCEREBRO_NATIVO[\s\S]*?isInstalled:false/);assert.match(selector,/Agente nativo · 3 hilos/);
 const server=fs.readFileSync('server.ts','utf8');assert(!server.includes("model === 'cerebronico-pcerebro:0.8b'"));const control=fs.readFileSync('server/pcerebroControl.ts','utf8');assert(control.includes('await verificarOrigenModelo'));assert(control.includes("app.post('/api/pcerebro/origen'"));
});

function turno(raiz:string){const control=new AbortController();return {localVerificado:true,toolsNativas:false,estado:{modo:'chat' as const,pc:true,generacion:0,controles:new Set([control])},generacion:0,control,id:'nativo-test',modelo:MODELO_PCEREBRO_NATIVO,proveedor:'ollama',hilo:'hilo',raiz};}
const json=(x:any)=>new Response(JSON.stringify(x),{headers:{'Content-Type':'application/json'}});
test('JSON vacío/inválido no lanza otro bucle, marca incompleto e identifica el modelo real',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cn-select-')),old=globalThis.fetch;let chats=0;const fines:string[]=[],motivos:string[]=[];
 globalThis.fetch=(async(u:any)=>String(u).endsWith('/api/show')?json({details:{family:'qwen'}}):(chats++,json({message:{content:''}}))) as any;
 try{const ok=await conTurnoPCerebro(turno(dir),()=>ejecutarPCerebro('lee el entorno disponible',{sendChunk:()=>{},sendTaskEvent:()=>{},sendDone:m=>fines.push(m),marcarIncompleto:m=>motivos.push(m)},async()=>({ok:true,desktop:dir,documents:dir,downloads:dir}),dir));assert(ok);assert.equal(chats,1);assert.equal(motivos.length,1);assert.deepEqual(fines,[MODELO_PCEREBRO_NATIVO]);}finally{globalThis.fetch=old;fs.rmSync(dir,{recursive:true,force:true});}
});
test('alias cloud o modelo ausente falla antes de inferir, sin acciones de disco',async()=>{
 const old=globalThis.fetch;let chats=0;const dir=process.cwd();
 try{for(const absent of [false,true]){let incompleto='';globalThis.fetch=(async(u:any)=>String(u).endsWith('/api/show')?(absent?new Response('',{status:404}):json({remote_host:'https://example.invalid'})):(chats++,json({}))) as any;
 await conTurnoPCerebro(turno(dir),()=>ejecutarPCerebro('lee el entorno disponible',{sendChunk:()=>{},sendTaskEvent:()=>{},sendDone:()=>{},marcarIncompleto:m=>incompleto=m},async r=>{assert.equal(r,'/api/pc/info');return {ok:true,desktop:dir,documents:dir,downloads:dir};},dir));assert(incompleto);assert.equal(chats,0);}}finally{globalThis.fetch=old;}
});
test('la raíz vinculada real prevalece; escape y contenido inventado no llegan a escritura',async()=>{
 const old=globalThis.fetch,dir=fs.mkdtempSync(path.join(os.tmpdir(),'cn-roots-'));const linked=path.join(dir,'obra');let chats=0;const rutas:any[]=[];
 globalThis.fetch=(async(u:any)=>String(u).endsWith('/api/show')?json({}):json({message:{content:JSON.stringify(++chats===1?{accion:'listar',args:{ruta:'.'}}:{accion:'responder',args:{texto:'listado observado'}})}})) as any;
 try{await conTurnoPCerebro(turno(linked),()=>ejecutarPCerebro('lee el entorno disponible',{sendChunk:()=>{},sendTaskEvent:()=>{},sendDone:()=>{}},async(r,b)=>{rutas.push({r,b});return r==='/api/pc/info'?{ok:true,desktop:dir,documents:dir,downloads:dir}:{ok:true,items:[]};},dir));assert.equal(rutas.find(x=>x.r==='/api/fs/list').b.path,linked);}
 finally{globalThis.fetch=old;fs.rmSync(dir,{recursive:true,force:true});}
});
