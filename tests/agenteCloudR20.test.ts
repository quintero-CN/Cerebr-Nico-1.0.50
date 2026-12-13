import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {transformSync} from 'esbuild';
import {decidirPreparacionObraR20} from '../src/engine/preparacionAgenteR20';
import {bloqueoAccionR20} from '../server/bloqueoAccionR20';
import {ejecutarCicloHerramientasOpenAICompat} from '../server/cicloOpenAICompat';
import {conTurnoPCerebro,motivoBloqueoPCerebro,esHerramientaInternaDirecta} from '../server/pcerebroControl';
const app=fs.readFileSync('src/App.tsx','utf8');
const turno=(pc:boolean)=>({localVerificado:false,estado:{modo:'agente' as const,pc,generacion:0,controles:new Set<AbortController>()},generacion:0,control:new AbortController(),id:'r20',modelo:'glm-4.5-flash',proveedor:'zai',hilo:'h',raiz:null});
function respuestaTool(nombre:string){return new Response('data: '+JSON.stringify({choices:[{delta:{tool_calls:[{index:0,id:'call1',type:'function',function:{name:nombre,arguments:'{}'}}]},finish_reason:'tool_calls'}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});}
test('preparación no inventa raíz y no concede creación al consultar',()=>{
 assert.equal(decidirPreparacionObraR20({hayObra:false},false,false,true,false),'sin-obra');
 assert.equal(decidirPreparacionObraR20({hayObra:true,ruta:'C:/obra'},false,false,true,false),'actual');
 assert.equal(decidirPreparacionObraR20({},true,true,false,false),'crear');
 assert.throws(()=>decidirPreparacionObraR20({},false,false,false,false));
 assert.equal(decidirPreparacionObraR20({},false,false,true,true),'sin-obra');
 assert.equal(decidirPreparacionObraR20({},false,false,true,true,true),'sin-obra');
 assert.throws(()=>decidirPreparacionObraR20({},true,true,true,true));
});
test('helper REAL de App admite consulta sin obra sólo GET y conserva buffers',async()=>{
 const i=app.indexOf('  const asegurarTrabajoActual = '),j=app.indexOf('  const [isSoundMuted',i);assert(i>=0&&j>i);
 for(const hayBuffers of [false,true]){
  const calls:any[]=[];const logs:string[]=[];
  const vars={preparacionTrabajoRef:{current:null},errorPreparacionTrabajoRef:{current:null},fetch:async(u:string,o?:any)=>{calls.push([u,o]);return {ok:true,json:async()=>({ok:true,hayObra:false,ruta:null})};},decidirPreparacionObraR20,esCreacionArchivoR11:()=>false,workspaceFilesRef:{current:hayBuffers?[{path:'buf',content:'NO PERDER'}]:[]},carpetaVinculadaRef:{current:null},raizTrabajoRef:{current:null},setTerminalLogs:(f:any)=>f(logs),controlPCerebroRef:{current:'r20'},revisionControlPCerebroRef:{current:1},bloqueoPCerebroRef:{current:false},mismaRaizObra:()=>true,setEstadoTrabajo:()=>{}};
  const code=transformSync(app.slice(i,j)+'\nreturn asegurarTrabajoActual;',{loader:'tsx',target:'es2022'}).code;
  const fn=new Function(...Object.keys(vars),code)(...Object.values(vars));
  assert.equal(await fn(false,'',true),'');
  assert.deepEqual(calls.map(c=>c[0]),['/api/proyecto/actual']);assert.equal(vars.raizTrabajoRef.current,null);if(hayBuffers)assert.equal(vars.workspaceFilesRef.current[0].content,'NO PERDER');
 }
 assert(app.includes('await asegurarTrabajoActual(creaArchivoR11, text, !creaArchivoR11)'));assert(app.includes('await asegurarTrabajoActual(false,"",true)'));
});
test('R21 PC OFF conserva consultas y abrir proyecto interno, no shell o archivos PC',()=>{
 const t=turno(false);conTurnoPCerebro(t,()=>{
  for(const n of ['contexto_rutas','recursos_maquina','ollama_estado','abrir_proyecto']){assert(esHerramientaInternaDirecta(n));assert.equal(motivoBloqueoPCerebro(false,esHerramientaInternaDirecta(n)),null);}
  for(const n of ['exec','fs_write','ollama_expulsar'])assert.match(motivoBloqueoPCerebro(true,esHerramientaInternaDirecta(n))||'',/Acceso PC OFF/);
 });
});
test('bloqueo sólo con ok:false estructurado, no con prosa o contenido válido',()=>{
 for(const e of ['Acceso PC OFF: no autorizado','No hay raíz confirmada en esta sesión','La raíz del turno cambió antes de ejecutar'])assert.equal(bloqueoAccionR20(JSON.stringify({ok:false,error:e})),null);
 assert.equal(bloqueoAccionR20(JSON.stringify({ok:true,content:'No hay raíz confirmada'})),null);assert.equal(bloqueoAccionR20('Acceso PC OFF:'),null);assert.equal(bloqueoAccionR20(JSON.stringify({ok:false,error:'archivo no encontrado'})),null);
});
test('R21 ciclo PC ON sin raíz: error se informa al modelo y entrega respuesta',async()=>{
 const t=turno(true);let http=0,exec=0;const chunks:string[]=[];
 const r=await conTurnoPCerebro(t,()=>ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'glm-4.5-flash'},mensajes:[{role:'user',content:'inspeccioná el entorno'}],herramientas:[{type:'function',function:{name:'write_file',parameters:{type:'object',properties:{}}}}],ctx:{isAborted:()=>false,marcarIncompleto:()=>{},sendChunk:(s:string)=>chunks.push(s),sendTaskEvent:()=>{}} as any,doFetch:async()=>{http++;return http===1?respuestaTool('write_file'):new Response('data: '+JSON.stringify({choices:[{delta:{content:'Necesito abrir el proyecto antes de escribir; no se creó ningún archivo.'},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n');},ejecutarHerramienta:async()=>{exec++;return JSON.stringify({ok:false,error:'No hay raíz confirmada en esta sesión. Abrí o creá un trabajo.'});}}));
 assert.equal(http,2);assert.equal(exec,1);assert.equal(r.incompleto,undefined);assert(chunks.join('').includes('no se creó ningún archivo'));
});
test('R21 ciclo PC OFF bloquea shell antes del ejecutor y permite explicar al usuario',async()=>{
 const t=turno(false);let http=0,exec=0;
 const r=await conTurnoPCerebro(t,()=>ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'glm-4.5-flash'},mensajes:[{role:'user',content:'hola'}],herramientas:[{type:'function',function:{name:'exec',parameters:{type:'object',properties:{}}}}],ctx:{isAborted:()=>false,marcarIncompleto:()=>{},sendChunk:()=>{},sendTaskEvent:()=>{}} as any,doFetch:async()=>{http++;return http===1?respuestaTool('exec'):new Response('data: '+JSON.stringify({choices:[{delta:{content:'El acceso externo está OFF. No ejecuté shell.'},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n');},ejecutarHerramienta:async()=>{exec++;return '{}';}}));
 assert.equal(http,2);assert.equal(exec,0);assert.equal(r.incompleto,undefined);
});
test('Zai propaga incompleto al cierre real, no lo declara terminado ni libera FIFO',()=>{
 const s=fs.readFileSync('server.ts','utf8');assert(s.includes("if(cicloZai.incompleto)ctx.marcarIncompleto(cicloZai.motivoIncompleto"));
});

test('cloud con PC ON y OFF ejecuta consulta interna y entrega final, dos peticiones sin obra nueva',async()=>{
 for(const pc of [false,true]){
  let http=0,exec=0;const chunks:string[]=[];
  const r=await conTurnoPCerebro(turno(pc),()=>ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'glm-4.5-flash'},mensajes:[{role:'user',content:'dime las rutas actuales sin crear nada'}],herramientas:[{type:'function',function:{name:'contexto_rutas',parameters:{type:'object',properties:{}}}}],ctx:{isAborted:()=>false,marcarIncompleto:()=>{},sendChunk:(s:string)=>chunks.push(s),sendTaskEvent:()=>{}} as any,doFetch:async()=>{http++;if(http===1)return respuestaTool('contexto_rutas');return new Response('data: '+JSON.stringify({choices:[{delta:{content:'Consulta terminada: no hay obra abierta. No se creó ningún proyecto ni archivo.'},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n');},ejecutarHerramienta:async n=>{exec++;assert.equal(n,'contexto_rutas');return JSON.stringify({ok:true,hayObra:false,proyecto:null});}}));
  assert.equal(exec,1);assert.equal(http,2);assert.equal(r.ok,true);assert(!r.incompleto);assert(chunks.join('').includes('no hay obra abierta'));
 }
});
