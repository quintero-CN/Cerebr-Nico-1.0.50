import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {construirHistorialCloudR5} from '../server/historialCloudR5';
import {errorTranscriptTools} from '../server/transcriptTools';
import {ejecutarCicloHerramientasOpenAICompat} from '../server/cicloOpenAICompat';
const tool={id:'call-r5',type:'function',function:{name:'contexto_rutas',arguments:'{}'}};
const historial=[{role:'user',content:'Consulta sin cambios'},{role:'assistant',content:null,tool_calls:[tool]},{role:'tool',tool_call_id:'call-r5',name:'contexto_rutas',content:'resultado íntegro '.repeat(4000)},{role:'assistant',content:'Consulta previa'}];
function ctx(chunks:string[]){return {isAborted:()=>false,sendChunk:(s:string)=>chunks.push(s),sendTaskEvent:()=>{},marcarIncompleto:()=>{}} as any;}
function sse(text:string,finish:string){return new Response('data: '+JSON.stringify({choices:[{delta:{content:text},finish_reason:finish}]})+'\n\ndata: [DONE]\n\n');}
test('reproduce fallo anterior: reconstrucción Z.ai perdía llamada y tool_call_id',()=>{
 const anterior=historial.filter(h=>h.role&&h.content).map(h=>({role:h.role,content:h.content}));
 assert.match(errorTranscriptTools(anterior)||'',/huérfana/);
 assert.equal(errorTranscriptTools(construirHistorialCloudR5(historial)),null);
});
test('historial completo sin mutación, vacío/null, Unicode, IDs y tool_calls preservados',()=>{
 const antes=structuredClone(historial);const h=construirHistorialCloudR5(historial);
 assert.deepEqual(h,antes);assert.deepEqual(historial,antes);h[1].tool_calls[0].id='otro';assert.equal(historial[1].tool_calls![0].id,'call-r5');
 assert.deepEqual(construirHistorialCloudR5([{role:'user',content:''},{role:'assistant',content:null}]),[{role:'user',content:''},{role:'assistant',content:null}]);
 assert.throws(()=>construirHistorialCloudR5([{role:'system',content:'no'}]),/rol/);
 const ui=construirHistorialCloudR5([{role:'assistant',content:'á漢字',id:'interfaz',timestamp:1}]);assert.deepEqual(ui,[{role:'assistant',content:'á漢字'}]);
});
test('ciclo GLM envía historial protocolar intacto y no agrega max_tokens',async()=>{
 const h=construirHistorialCloudR5(historial);const antes=structuredClone(h);let n=0;
 const r=await ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'glm-4.5-flash'},mensajes:h,herramientas:[],ejecutarHerramienta:async()=>assert.fail('no ejecutar'),ctx:ctx([]),doFetch:async b=>{n++;assert.deepEqual(b.messages,antes);assert(!('max_tokens' in b));return sse('Respuesta entregada.','stop');}});
 assert.equal(n,1);assert.equal(r.ok,true);assert(!r.incompleto);
});
test('1261 se devuelve una sola vez sin recorte, reenvío ni cambio de modelo',async()=>{
 let n=0;const h=construirHistorialCloudR5(historial),antes=structuredClone(h);
 const r=await ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'glm-4.5-flash'},mensajes:h,herramientas:[],ejecutarHerramienta:async()=>assert.fail(),ctx:ctx([]),doFetch:async b=>{n++;assert.equal(b.model,'glm-4.5-flash');assert.deepEqual(b.messages,antes);return new Response('{"error":{"code":"1261","message":"Prompt exceeds max length"}}',{status:400});}});
 assert.equal(n,1);assert.equal(r.ok,false);assert.match(r.failReason||'',/Prompt exceeds max length/);assert.deepEqual(h,antes);
});
test('seis continuaciones conservadas: séptimo corte queda parcial, no terminado',async()=>{
 let n=0;const chunks:string[]=[];const h=[{role:'user',content:'Informe detallado sin acciones'}];
 const r=await ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'glm-4.5-flash'},mensajes:h,herramientas:[],maxPasos:20,ejecutarHerramienta:async()=>assert.fail(),ctx:ctx(chunks),doFetch:async()=>sse('Segmento '+(++n)+'. ','length')});
 assert.equal(n,7);assert.equal(r.ok,true);assert.equal(r.incompleto,true);assert.match(r.motivoIncompleto||'',/truncada/);assert.match(chunks.join(''),/Respuesta parcial/);
 for(let i=1;i<=7;i++)assert(h.some(m=>m.role==='assistant'&&m.content==='Segmento '+i+'. '));
});
test('corte y continuación que termina en stop no se marca parcial',async()=>{
 let n=0;const chunks:string[]=[];
 const r=await ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'glm-4.5-flash'},mensajes:[{role:'user',content:'Informe sin acciones'}],herramientas:[],ejecutarHerramienta:async()=>assert.fail(),ctx:ctx(chunks),doFetch:async()=>++n===1?sse('Primera parte. ','length'):sse('Final completo.','stop')});
 assert.equal(n,2);assert(r.ok);assert(!r.incompleto);assert(!chunks.join('').includes('Respuesta parcial'));
});
test('integración Z.ai usa historial completo y mantiene herramientas y cuerpo sin tope nuevo',()=>{
 const s=fs.readFileSync('server.ts','utf8');const i=s.indexOf('// R5: preservar IDs'),f=s.indexOf('if (provider === "groq")',i);const z=s.slice(i,f>i?f:i+7000);
 assert(z.includes('messagesToSend.push(...construirHistorialCloudR5(fullHistory))'));assert(z.includes('herramientas: herramientasZai'));assert(z.includes('cuerpoBase: { model: targetModel, temperature:'));assert(!z.includes('max_tokens:'));
});
