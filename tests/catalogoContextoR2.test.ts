import {opcionesRemotasR5,esRemotoVerificadoR5} from '../src/engine/opcionesRemotasR5';
import {consolidarSystemAlInicio} from '../server/normalizarOllama';
// DEFECTO SEMBRADO: alias desconocido pierde pc_write_file; ENTRADA HOSTIL: esquema circular y contexto excedido.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {transform} from 'esbuild';
import {getModelProfile,capacidadSinVerificar} from '../src/engine/modelTiers';
import {getActiveToolSpecs,registerBuiltinPacks,selectToolsForModel,toOllamaTools,HUESO_DE_OBRA,esPackExterno,explicarRecorte,registerToolPack,unregisterToolPack} from '../src/engine/toolRegistry';
import {completarHerramientasPC,seleccionarHerramientasSesion} from '../server/herramientasSesion';
import {sanearYVentana,tokensHerramientas,presupuestoOllama,comprobarPresupuestoOllama} from '../server/normalizarOllama';
import {crearFetchLocal} from '../server/inferenciaLocal';
let ok=0,mal=0;async function caso(n:string,f:()=>any){try{await f();ok++;console.log('PASS '+n);}catch(e:any){mal++;console.log('FALLO '+n+': '+e.stack);}}
const src=fs.readFileSync('server.ts','utf8'),a=src.indexOf('function getToolsForModel('),z=src.indexOf('\n}',a)+2;
const {code}=await transform(src.slice(a,z),{loader:'ts'});
const deps={getProfile:getModelProfile,capacidadSinVerificar,getActiveToolSpecs,HUESO_DE_OBRA,esPackExterno,toOllamaTools,selectToolsForModel,explicarRecorte,isVisionModelName:()=>false,openExtensionPanels:new Set(),avisarCapacidadSinVerificar:()=>{},completarHerramientasPC};
const getTools=new Function(...Object.keys(deps),code+'\nreturn getToolsForModel;')(...Object.values(deps));
registerBuiltinPacks();registerToolPack({id:'r2-fixture',label:'MCP fixture',description:'prueba',tools:Array.from({length:40},(_,i)=>({name:'mcp_r2_'+i,pack:'mcp-r2',description:'crear sitio web',parameters:{type:'object' as const,properties:{}}}))});
try {
for(const m of ['cerebronico:lfm3omni-fast','alias-personal','qwen3.5:2b','functiongemma:270m']) {
 await caso('registro real '+m+' conserva PC',()=>{const t=getTools(m,true);for(const n of ['pc_info','pc_write_file','pc_read_file','pc_list_dir','pc_exec'])assert(t.some((x:any)=>x.function.name===n),n);});
 await caso('permisos PC desactivados '+m,()=>{assert(getTools(m,false).every((x:any)=>!x.function.name.startsWith('pc_')));});
 await caso('modelo chico no recibe el registro entero '+m,()=>{const p=getModelProfile(m);if(!(p.toolCapable&&p.paramsB!==null))return;const t=getTools(m,true);assert(t.length<=20,String(t.length));});
 for(const pedido of ['y','ok','seguí'])await caso('seguimiento '+m+' / '+pedido,()=>{const t=seleccionarHerramientasSesion(getTools(m,true),pedido,true);assert(t.some((x:any)=>x.function.name==='pc_write_file'));assert(t.some((x:any)=>x.function.name==='write_file'));assert(t.some((x:any)=>x.function.name==='run_command'));});
}
await caso('esquemas y orden se conservan; no añade herramientas nuevas',()=>{const t=getTools('alias-personal',true),r=seleccionarHerramientasSesion(t,'y',true);assert(r.every(x=>t.includes(x)));assert.deepEqual(r,t.filter(x=>r.includes(x)));});
await caso('nombre explícito sigue presente aunque supere tope',()=>{const t=getTools('alias-personal',true);const r=seleccionarHerramientasSesion(t,'mcp_r2_0 mcp_r2_1 mcp_r2_2',true,1);for(const n of ['mcp_r2_0','mcp_r2_1','mcp_r2_2'])assert(r.some((x:any)=>x.function.name===n));});
await caso('mensaje corto no arrastra cuarenta MCP',()=>{const t=seleccionarHerramientasSesion(getTools('alias-personal',true),'y',true);assert(t.length<=16);assert(!t.some((x:any)=>x.function.name.startsWith('mcp_r2_')));});
await caso('R17: qwen3:1.7b declarado con tools no recibe 114; tope de modelo chico',()=>{const p=getModelProfile('qwen3:1.7b'),declarado={...p,toolCapable:true};const t=getTools('qwen3:1.7b',true,declarado,{estado:'declarada',herramientas:true,vision:false});assert(t.length<=20,String(t.length));assert(t.some((x:any)=>x.function.name==='pc_write_file'));});
}finally{unregisterToolPack('r2-fixture');}
const msgs=[{role:'system',content:'manual de las herramientas'}, {role:'user',content:'hola'}];
const tool=(n:string,d='')=>({type:'function',function:{name:n,description:d,parameters:{type:'object',properties:{}}}});
await caso('tools cuentan en el presupuesto',()=>{const tools=[tool('pc_write_file','x'.repeat(4000))],p=presupuestoOllama(msgs,tools,{num_ctx:8192,num_predict:512});assert.equal(p.herramientasTokens,Math.ceil(JSON.stringify(tools).length/4));assert.equal(p.total,p.mensajesTokens+p.herramientasTokens+512+64);assert.equal(p.metodo,'estimado-json-caracteres/4');});
await caso('no cambia opciones explícitas ni pedido/historial/manual',()=>{const opc={num_ctx:8192,num_predict:512,num_thread:4,temperature:.3},original=structuredClone(opc),m=structuredClone(msgs);const saneados=sanearYVentana(msgs,opc,32768,undefined,32768,true,[tool('pc_write_file')]);assert.deepEqual(opc,original);assert.deepEqual(msgs,m);assert.deepEqual(saneados,msgs);});
await caso('no sube contexto por esquemas grandes',()=>{const opc={num_ctx:4096,num_predict:512};sanearYVentana(msgs,opc,32768,undefined,8192,true,[tool('pc_write_file','x'.repeat(20000))]);assert.equal(opc.num_ctx,4096);});
await caso('respeta techo declarado inferior',()=>{const opc={num_ctx:8192,num_predict:512};sanearYVentana(msgs,opc,32768,undefined,4096,true,[tool('pc_write_file')]);assert.equal(opc.num_ctx,4096);});
await caso('presupuesto excedido rechaza y conserva catálogo necesario',()=>{const t=[tool('write_file','x'.repeat(12000)),tool('pc_write_file'),tool('crear_sitio')],antes=structuredClone(t);assert.throws(()=>comprobarPresupuestoOllama(msgs,t,{num_ctx:1024,num_predict:512}),(e:any)=>e.status===413&&e.code==='CN_CONTEXTO_EXCEDIDO'&&e.presupuesto.excedido);assert.deepEqual(t,antes);});
await caso('esquema circular no cuesta cero ni pasa silencioso',()=>{const ciclo:any=[];ciclo.push(ciclo);assert.throws(()=>tokensHerramientas(ciclo));});
await caso('presupuesto exactamente al límite y +1',()=>{const p=presupuestoOllama(msgs,[],{num_ctx:8192,num_predict:512});assert(!comprobarPresupuestoOllama(msgs,[],{num_ctx:p.total,num_predict:512}).excedido);assert.throws(()=>comprobarPresupuestoOllama(msgs,[],{num_ctx:p.total-1,num_predict:512}));});
const start=src.indexOf('async function callOllamaNonStreaming('),end=src.indexOf('\n// ============================================================================',start);const tr=await transform(src.slice(start,end),{loader:'ts'});
let enviados:any[]=[];const d={opcionesRemotasR5,esRemotoVerificadoR5,consolidarSystemAlInicio,crearFetchLocal,buildOllamaOptions:()=>({num_ctx:4096,num_predict:512,num_thread:4}),sanearYVentana,comprobarPresupuestoOllama,TOPE_CTX_RAM:32768,contextoDeclaradoDeOllama:async()=>8192,CPU_CORES:4,RAM_GB:16,OLLAMA_CONNECT_TIMEOUT_MS:2000,getProfile:()=>({keepAlive:'5m'}),RETRYABLE_HTTP_STATUS:new Set(),sleepMs:async()=>{},controlPensamientoOllama:()=>({}),setInterval:()=>1,clearInterval:()=>{},clearTimeout:()=>{}};
const llamar=new Function(...Object.keys(d),tr.code+'\nreturn callOllamaNonStreaming;')(...Object.values(d));
const fake=async(_url:any,init:any)=>{enviados.push(JSON.parse(init.body));return new Response('{"message":{"tool_calls":[{"function":{"name":"pc_write_file"}}]}}');};
await caso('conductor real bloquea exceso antes de fetch y sin reintento',async()=>{enviados=[];await assert.rejects(()=>llamar('http://localhost:11434','alias-personal',msgs,.3,()=>false,[tool('pc_write_file','x'.repeat(30000))],fake),(e:any)=>e.code==='CN_CONTEXTO_EXCEDIDO');assert.equal(enviados.length,0);});
await caso('conductor real envía catálogo/manual/opciones intactos si cabe',async()=>{enviados=[];const ts=[tool('pc_write_file')];const r=await llamar('http://localhost:11434','alias-personal',msgs,.3,()=>false,ts,fake);assert.equal(enviados.length,1);assert.deepEqual(enviados[0].tools,ts);assert.deepEqual(enviados[0].messages,msgs);assert.equal(enviados[0].options.num_ctx,4096);assert.equal(r.message.tool_calls[0].function.name,'pc_write_file');});
await caso('conductor cancelado no hace inferencia',async()=>{enviados=[];assert.equal(await llamar('http://localhost:11434','alias-personal',msgs,.3,()=>true,[],fake),null);assert.equal(enviados.length,0);});
console.log(`RESULTADO FINAL catalogoContextoR2: ${ok} correctas · ${mal} fallos`);process.exitCode=mal?1:0;
