import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {comprobarPresupuestoPCerebro,esRechazoLongitudPCerebro} from '../server/pcerebroVerificacion';
import {ejecutarCicloHerramientasOpenAICompat} from '../server/cicloOpenAICompat';
import {buildChatOllamaOptions,buildOllamaOptions,resetearPreferenciaMotor} from '../src/engine/modelTiers';
import {prepararChatLocal} from '../server/perfilLocal';
import {siguienteDisponible} from '../src/engine/colaFondo';
test('reproduce captura: 38585 bytes más 4096 tokens no son un límite 24000 del proveedor',()=>{
 const b={messages:[{role:'user',content:'x'.repeat(38581)}],tools:[],max_tokens:4096};const before=JSON.stringify(b);
 const m=comprobarPresupuestoPCerebro(b);assert.equal(m.bytesTexto,38585);assert.equal(m.reservaTokens,4096);assert.equal(JSON.stringify(b),before);
});
test('UTF8 medido separado de tokens, límite explícito y no mutación',()=>{
 const b={messages:[{content:'á'.repeat(16000)}],tools:[{description:'registro'}],max_tokens:512};const before=JSON.stringify(b);
 assert.equal(comprobarPresupuestoPCerebro(b).bytesTexto,32008);assert.throws(()=>comprobarPresupuestoPCerebro(b,24000),/Bloqueo local antes de HTTP/);assert.equal(JSON.stringify(b),before);
 assert.throws(()=>comprobarPresupuestoPCerebro(b,-1));assert.throws(()=>comprobarPresupuestoPCerebro({...b,max_tokens:-1}));
});
test('1261 continúa siendo longitud, no conexión; imágenes no se cuentan como tokens ficticios',()=>{
 assert(esRechazoLongitudPCerebro('1261 Prompt exceeds max length'));
 const m=comprobarPresupuestoPCerebro({messages:[{content:[{type:'image_url',image_url:{url:'dato'}}]}]});assert(m.imagenesNoMedidas);
});
test('ciclo real GLM llega a doFetch con 112 herramientas completas y conserva error HTTP 1261',async()=>{
 const tools=Array.from({length:112},(_,i)=>({type:'function',function:{name:'herramienta_'+i,description:'x'.repeat(350),parameters:{type:'object',properties:{}}}}));
 const messages=[{role:'system',content:'sistema'},{role:'user',content:'hola'}];let llamadas=0;
 const ctx={isAborted:()=>false,sendChunk:()=>{},sendTaskEvent:()=>{}} as any;
 const r=await ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'glm-4.5-flash'},mensajes:messages,herramientas:tools,ejecutarHerramienta:async()=>assert.fail('no ejecutar tras rechazo'),ctx,doFetch:async b=>{llamadas++;assert.deepEqual(b.tools,tools);assert(b.messages.some((m:any)=>m.content==='hola'));return new Response(JSON.stringify({error:{code:'1261',message:'Prompt exceeds max length'}}),{status:400});}});
 assert.equal(llamadas,1);assert.equal(r.ok,false);assert.match(r.failReason||'',/Prompt exceeds max length/);
});
test('Chat local UI deja de heredar 8192/4096 del agente; servidor respeta payload y conserva historia',()=>{
 resetearPreferenciaMotor();const old=buildOllamaOptions('cerebronico-unico:0.8b',0.1,4,16);const opt=buildChatOllamaOptions('cerebronico-unico:0.8b',0.1,4,16);
 assert.equal(opt.num_ctx,4096);assert.equal(opt.num_predict,256);assert.equal(buildOllamaOptions('cerebronico-unico:0.8b',0.1,4,16).num_ctx,old.num_ctx);
 const history=[{role:'user',content:'íntegro '.repeat(1000)}];const p=prepararChatLocal({model:'cerebronico-unico:0.8b',prompt:'hola',history,ollamaOptions:opt,openFiles:[{path:'a.txt',content:'datos íntegros'}]});assert.deepEqual(p.messages.slice(1,-1),history);assert(p.messages.at(-1).content.includes('datos íntegros'));assert.equal(p.options.num_ctx,4096);assert.equal(p.options.num_predict,256);
});
test('nuevo Enviar reanuda ordinarios, no filas con error ni ejecución en fondo',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8');assert(app.includes('colaPausadaRef.current = false;\n    webEditorOrderRef.current = false;'));
 assert(app.includes('(chatLocalLigero ? buildChatOllamaOptions : buildOllamaOptions)'));
 assert.equal(siguienteDisponible([{id:'err',text:'err',estadoFondo:'error'},{id:'ok',text:'ok'}])?.id,'ok');
 assert.equal(siguienteDisponible([{id:'run',text:'run',lanzadoEn:1,estadoFondo:'ejecutando'},{id:'ok',text:'ok'}]),undefined);
});
