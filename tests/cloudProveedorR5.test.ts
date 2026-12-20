import {transform} from 'esbuild';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {esRemotoVerificadoR5,opcionesRemotasR5} from '../src/engine/opcionesRemotasR5';
import {buildOllamaOptions,buildChatOllamaOptions,fijarPreferenciaMotor,resetearPreferenciaMotor} from '../src/engine/modelTiers';
import {esInferenciaSinPlazo} from '../server/fetchEsperaManual';
import {controlPensamientoOllama} from '../src/engine/pensamientoOllama';
import {comprobarPresupuestoPCerebro,VerificacionPCerebro} from '../server/pcerebroVerificacion';
test('perfil cloud no envía ventanas/salidas locales, incluso con diales guardados',()=>{
 try{fijarPreferenciaMotor({numCtx:8192,numPredict:4096});
 for(const m of ['gemma4:31b-cloud','gpt-oss:120b-cloud'])for(const f of [buildOllamaOptions,buildChatOllamaOptions]){
 const o=f(m,0.5,8,16);assert(!('num_ctx' in o));assert(!('num_predict' in o));assert.equal(o.temperature,0.5);
 }}finally{resetearPreferenciaMotor();}
});
test('origen verificado manda sobre el nombre y no concede permisos',()=>{
 assert(esRemotoVerificadoR5(false,false));assert(!esRemotoVerificadoR5(true,true));assert(esRemotoVerificadoR5(true,undefined));
 const local={num_ctx:4096,num_predict:512,temperature:0.4};assert.deepEqual(opcionesRemotasR5(local,false),local);
 assert.deepEqual(opcionesRemotasR5(local,true),{temperature:0.4});assert.equal(local.num_ctx,4096);
});
test('transporte sin plazo incluye alias remoto loopback; no catálogo ni host externo',()=>{
 const i={method:'POST',body:JSON.stringify({model:'gemma4:31b-cloud'})};
 assert(esInferenciaSinPlazo('http://127.0.0.1:11434/api/chat',i));
 assert(!esInferenciaSinPlazo('https://api.deepseek.com/api/chat',i));assert(!esInferenciaSinPlazo('http://127.0.0.1:11434/api/show',i));
});
test('telemetría sin reserva ficticia; historial y tools grandes intactos',()=>{
 const b={messages:[{role:'user',content:'á'.repeat(400000)}],tools:[{description:'contrato'.repeat(10000)}]};const antes=JSON.stringify(b);
 const r=comprobarPresupuestoPCerebro(b);assert.equal(r.reservaTokens,0);assert.equal(JSON.stringify(b),antes);
 assert.equal(comprobarPresupuestoPCerebro({...b,max_completion_tokens:16384}).reservaTokens,16384);
 assert.throws(()=>comprobarPresupuestoPCerebro({...b,max_tokens:-1}));
});
test('40 minutos de reloj simulado no son plazo; repetición sigue cortando',()=>{
 const real=Date.now;let now=1000;Date.now=()=>now;
 try{const v=new VerificacionPCerebro(512,Infinity);v.paso();now+=41*60*1000;v.paso();
 v.resultado('read_file',{path:'a'},'mismo');v.resultado('read_file',{path:'a'},'mismo');assert.throws(()=>v.resultado('read_file',{path:'a'},'mismo'),/tres veces/);
 }finally{Date.now=real;}
});
test('cableado real no deja timers ni max_tokens en fondo; conserva guards locales y cancelación',()=>{
 const s=fs.readFileSync(new URL('../server.ts',import.meta.url),'utf8');
 assert(s.includes('if (!remotoR5) comprobarPresupuestoOllama(saneados'));assert(s.includes('remotoR5 ? consolidarSystemAlInicio(messagesPayload)'));
 assert(!s.includes('const timeoutId = /-cloud|:cloud|cloud'));assert(!s.includes('inactivityTimer = /-cloud|:cloud|cloud'));
 assert(s.includes('if (isAborted()) controller.abort()'));assert(s.includes('cancelFetchId'));
 const fondo=fs.readFileSync(new URL('../server/trabajoFondo.ts',import.meta.url),'utf8');assert(!fondo.includes('max_tokens:4096'));assert(fondo.includes('no admite acciones'));
 const control=fs.readFileSync(new URL('../server/pcerebroControl.ts',import.meta.url),'utf8');assert(control.includes('Acceso PC OFF'));assert(control.includes('Cambio de modo o autorización PC.'));
});

test('conductor real de alias cloud envía historia/tools íntegros y sin ventana/salida ni timers',async()=>{
 const source=fs.readFileSync(new URL('../server.ts',import.meta.url),'utf8'),a=source.indexOf('async function callOllamaNonStreaming('),b=source.indexOf('\n// ============================================================================',a);
 const {code}=await transform(source.slice(a,b),{loader:'ts'});let enviado:any;
 // R19-COLGADO: el vigilante de cancelación y el control de pensamiento son
 // piezas REALES del camino, no adornos: si el banco no las inyecta, el código
 // evaluado las busca en su ámbito y lanza ReferenceError. Y si el intervalo
 // del vigilante es el `setInterval` del proceso, un fallo antes del `try`
 // deja un temporizador vivo: el hijo termina de probar y NUNCA sale (así se
 // colgaba `npm run validar` en cloudProveedorR5). Por eso se inyectan y se
 // comprueba que se limpian.
 let vigilante:{fn:()=>void;ms:number}|null=null;const limpiados:any[]=[];
 const deps={controlPensamientoOllama,
 setInterval:(fn:()=>void,ms:number)=>{vigilante={fn,ms};return 7 as any;},clearInterval:(id:any)=>{limpiados.push(id);},clearTimeout:()=>{},
 opcionesRemotasR5,esRemotoVerificadoR5,consolidarSystemAlInicio:(m:any)=>m,turnoPCerebro:()=>({localVerificado:false}),
 buildOllamaOptions:()=>({num_ctx:4096,num_predict:512,temperature:0.5}),getProfile:()=>({remote:false,keepAlive:'5m'}),
 crearFetchLocal:(f:any)=>f,sanearYVentana:()=>assert.fail('no clamp cloud'),comprobarPresupuestoOllama:()=>assert.fail('no presupuesto cloud'),prepararCatalogoLocal:()=>assert.fail('no catálogo local cloud'),
 TOPE_CTX_RAM:8192,CPU_CORES:4,RAM_GB:16,RETRYABLE_HTTP_STATUS:new Set(),sleepMs:async()=>{},setTimeout:()=>assert.fail('no plazo cloud')};
 const fn=new Function(...Object.keys(deps),code+'\nreturn callOllamaNonStreaming;')(...Object.values(deps));
 const messages=[{role:'system',content:'sistema'},{role:'user',content:'texto'.repeat(100000)}],tools=[{type:'function',function:{name:'read_file'}}];
 const r=await fn('http://127.0.0.1:11434','alias-personal',messages,.5,()=>false,tools,async(_u:any,i:any)=>{enviado=JSON.parse(i.body);assert(!i.signal.aborted);return new Response('{"message":{"content":"respuesta"}}');});
 assert.equal(r.message.content,'respuesta');assert.deepEqual(enviado.messages,messages);assert.deepEqual(enviado.tools,tools);assert(!('num_ctx' in enviado.options));assert(!('num_predict' in enviado.options));
 assert(!('think' in enviado),'un alias sin interruptor declarado no fuerza think');
 assert.equal(vigilante?.ms,100,'el vigilante de Detener late cada 100 ms');
 assert.deepEqual(limpiados,[7],'el vigilante queda apagado al terminar el intento');
});
