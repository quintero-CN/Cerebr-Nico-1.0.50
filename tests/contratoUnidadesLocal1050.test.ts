import assert from 'node:assert/strict';
import { embedCerebroLocal } from '../src/engine/embedderLocal';
import { extraerMetricasOllama } from '../src/engine/metricasInferencia';
import { handleInferenceStream } from '../src/engine/inferenceBuffer';
let correctas=0; const fallos:string[]=[];
function c(nombre:string, fn:()=>void) { try {fn();correctas++;} catch(e:any){fallos.push(nombre+' :: '+e.message);} }
const casos: Array<[number|undefined,unknown]> = [[90000,'90000ms'],[45000.7,'45000ms'],[1,'1ms'],[0,0],[-1,0],[undefined,undefined],[NaN,undefined],[Infinity,undefined]];
for (const alias of [false,true]) for (const [ms, esperado] of casos) {
 const peticiones:any[]=[];
 const espia=async(url:string,init:any)=>{const body=JSON.parse(init.body);peticiones.push(body);if(alias&&url.endsWith('/api/embed'))return {ok:false,status:404,json:async()=>null};return {ok:true,json:async()=>({embeddings:[[1]]})};};
 await embedCerebroLocal(['texto'],undefined,{modelo:'ficticio',baseUrl:'http://127.0.0.1:11434',fetchImpl:espia as any,keepAliveMs:ms});
 c(`residencia ${ms}, alias=${alias}`,()=>{for(const p of peticiones){assert.equal(p.keep_alive,esperado);assert.equal('keep_alive' in p,esperado!==undefined);assert.equal(p.model,'ficticio');assert.deepEqual(p.input,['texto']);}});
}
for (const ns of [0,500,1000000,5000000,10000000,10000001,2000000000]) {
 const m=extraerMetricasOllama({eval_count:1,eval_duration:ns,prompt_eval_duration:ns,load_duration:ns,total_duration:ns})!;
 c(`Ollama ${ns} ns`,()=>{for(const p of ['msGeneracion','msPrompt','msCarga','msTotal'] as const)assert.equal(m[p],ns/1e6);});
}
c('5 ms producen 200 tk/s para 1 token',()=>assert.equal(extraerMetricasOllama({eval_count:1,eval_duration:5000000})!.tokPorSegundo,200));
for(const v of [-1,NaN,Infinity,'5000000']) c(`duración inválida ${v}`,()=>assert.equal(extraerMetricasOllama({eval_count:1,eval_duration:v})!.msGeneracion,undefined));
c('sin tokens no inventa medidas',()=>assert.equal(extraerMetricasOllama({eval_duration:5000000}),null));
for(const [clave,valor,ms] of [['total_duration',5000000,5],['eval_duration',1000000,1],['duration_ms',50000000,50000000],['latency_ms',50000000,50000000],['duration',50000000,50000000]] as const) {
 c(`buffer ${clave}=${valor}`,()=>assert.equal(handleInferenceStream(JSON.stringify({text:'x',[clave]:valor})).payloadDurationMs,ms));
}
console.log(`CONTRATO UNIDADES LOCAL: ${correctas} correctas · ${fallos.length} fallidas`);
for(const f of fallos) console.log('FALLO → '+f);
process.exitCode=fallos.length?1:0;
