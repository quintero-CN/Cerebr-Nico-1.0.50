import {textoVisibleSinCodigo} from '../src/utils/codeParser';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {siguienteDisponible,notaIntegracionFondo} from '../src/engine/colaFondo';
import {HighPerformanceAIStreamer} from '../src/utils/engine';
const require=createRequire(import.meta.url);
const {transformSync}=require('esbuild') as typeof import('esbuild');
const app=fs.readFileSync('src/App.tsx','utf8');
const errorStart=app.indexOf('onError: (errMsg) => {');
const errorEnd=app.indexOf('\n        },',errorStart);
assert(errorStart>=0&&errorEnd>errorStart,'callback real de error no encontrado');
const errorCallback=app.slice(errorStart+'onError: '.length,errorEnd)+'\n}';
const doneStart=app.indexOf('onDone: (finalText, meta) => {');
const initialStart=app.indexOf('\n',doneStart);
const initialEnd=app.indexOf('// v1.0.20',initialStart);
const initialDone=app.slice(initialStart,initialEnd);
const colaCall=app.indexOf('desencolarSiguiente(nextHistory)',doneStart);
const colaStart=app.lastIndexOf('          if (',colaCall);
const colaEnd=app.indexOf('// Hook para el bucle autónomo de compilación',colaCall);
assert(colaStart>doneStart&&colaEnd>colaStart,'bifurcación real de cola no encontrada');
const cierreCola=app.slice(colaStart,colaEnd);
function compilar(src:string,vars:any){const code=transformSync(src,{loader:'tsx',target:'es2022'}).code;return new Function(...Object.keys(vars),code)(...Object.values(vars));}
const fila=(id:string)=>({id,text:id,attachments:[],timestamp:1});
function arnes(){
 const c:any={colaPausadaRef:{current:false},despachoColaRef:{current:false},isStreamingRef:{current:true},preparingSendRef:{current:false},messageQueueRef:{current:[fila('siguiente'),fila('tercero')]},raizTrabajoRef:{current:'/obra'},carpetaVinculadaRef:{current:null},messagesRef:{current:[{id:'usuario',role:'user',content:'fallido'}]},timers:[],envios:[],logs:[],fondosRef:{current:new Map()}};
 const vars:any={...c,aclaracionesIncorporadasRef:{current:[]},textoVisibleSinCodigo,siguienteDisponible,notaIntegracionFondo,setTimeout:(f:any)=>c.timers.push(f),setMessageQueue:(f:any)=>{c.messageQueueRef.current=f(c.messageQueueRef.current);},setTerminalLogs:(f:any)=>{c.logs=f(c.logs);},handleSendMessageWithRAGRef:{current:async(...args:any[])=>{c.isStreamingRef.current=true;c.envios.push(args);}},setIsStreaming:(v:boolean)=>{c.isStreamingRef.current=v;},setCurrentStreamingText:()=>{},webEditorOrderRef:{current:false},setWebEditorStatus:()=>{},relevoTurnoRef:{current:null},currentModel:'modelo-elegido',provider:'ollama',textoSeguro:(s:string)=>s,consejoDeError:()=>null,setMessages:()=>{},afterStreamRef:{current:null},buildFixRef:{current:{active:false}},setBuildFixUI:()=>{},chatLocalLigero:true,updatedHistory:c.messagesRef.current};
 const i=app.indexOf('  const desencolarSiguiente = '),j=app.indexOf('  const isStreamingRef = ',i);
 c.despachar=compilar(app.slice(i,j)+'\nreturn desencolarSiguiente;',vars);vars.desencolarSiguiente=c.despachar;
 c.error=compilar('const cierre = '+errorCallback+'; return cierre;',vars);
 // Ejecuta las instrucciones reales del cierre antes del trabajo de UI/disco,
 // y la bifurcación real de cola; no sustituye la condición por una copia.
 const initial=initialDone;
 c.done=compilar('const cierre=(finalText,meta)=>{'+initial+'\n'+cierreCola+'};return cierre;',vars);
 c.paso=()=>{const f=c.timers.shift();if(f)f();};c.vars=vars;return c;
}
test('error real libera el turno pero pausa FIFO hasta una decisión manual',()=>{
 const c=arnes();c.error('modelo no contestó');c.error('segundo aviso del mismo cierre');
 assert.equal(c.colaPausadaRef.current,true);assert.equal(c.timers.length,0);assert.equal(c.isStreamingRef.current,false);
 assert.equal(c.messagesRef.current.at(-1).status,'error');assert.equal(c.messageQueueRef.current.length,2);assert.equal(c.envios.length,0);
 c.colaPausadaRef.current=false;c.despachar();c.despachar();assert.equal(c.timers.length,1);c.paso();assert.deepEqual(c.envios.map((e:any)=>e[0]),['siguiente']);assert.equal(c.messageQueueRef.current[0].id,'tercero');
});
test('fin incompleto conserva cola; fin completo admite el siguiente una sola vez',()=>{
 const c=arnes();c.done('parcial',{incompleto:true,motivoIncompleto:'3 fallos',model:'modelo-elegido'});
 assert.equal(c.timers.length,0);assert.equal(c.envios.length,0);assert.equal(c.messageQueueRef.current.length,2);
 const completo=arnes();completo.done('respuesta válida',{incompleto:false,model:'modelo-elegido'});assert.equal(completo.timers.length,1);completo.paso();assert.equal(completo.envios[0][0],'siguiente');assert.equal(completo.envios.length,1);
});
test('Detener antes o después del cierre respeta la pausa y conserva los mensajes',()=>{
 for(const antes of [true,false]){const c=arnes();if(antes)c.colaPausadaRef.current=true;c.error('cancelación');if(!antes)c.colaPausadaRef.current=true;c.paso();assert.equal(c.envios.length,0);assert.equal(c.messageQueueRef.current.length,2);}
 const c=arnes();c.colaPausadaRef.current=true;c.done('',{incompleto:true});assert.equal(c.timers.length,0);
});
test('error durante preparación exige decisión manual aun después de liberar la preparación',()=>{
 const c=arnes();c.preparingSendRef.current=true;c.error('error inmediato');assert.equal(c.timers.length,0);c.preparingSendRef.current=false;c.despachar();c.paso();assert.equal(c.envios.length,0);assert.equal(c.messageQueueRef.current.length,2);c.colaPausadaRef.current=false;c.despachar();c.paso();assert.equal(c.envios.length,1);
 assert.match(app,/finally \{ preparingSendRef\.current = false; desencolarSiguiente\(\); \}/);
});
test('cola vacía o con mensajes retenidos no genera reintentos',()=>{
 for(const q of [[],[{...fila('retenido'),estadoFondo:'error'}]]){const c=arnes();c.messageQueueRef.current=q;c.error('fallo');assert.equal(c.timers.length,0);assert.equal(c.envios.length,0);}
});
test('EOF y rechazo HTTP pasan por transporte real sin reintento ni desencolado automático',async()=>{
 const original=globalThis.fetch;const raf=(globalThis as any).requestAnimationFrame,caf=(globalThis as any).cancelAnimationFrame;
 (globalThis as any).requestAnimationFrame=()=>1;(globalThis as any).cancelAnimationFrame=()=>{};
 try{
  for(const response of [()=>new Response('',{status:200,headers:{'Content-Type':'text/event-stream'}}),()=>new Response(JSON.stringify({error:'modelo no responde'}),{status:503,headers:{'Content-Type':'application/json'}})]){
   const c=arnes();let requests=0,errors=0;
   globalThis.fetch=(async()=>{requests++;return response();}) as any;
   await new HighPerformanceAIStreamer().stream('fallido',[],[],{provider:'ollama',model:'qwen3.5:4b',perfilEjecucion:'chat'},{onChunk:()=>{},onDone:()=>assert.fail('EOF/error no es éxito'),onError:(e:string)=>{errors++;c.error(e);}});
   assert.equal(errors,1);assert.equal(requests,1,'no reintentar automáticamente la inferencia local');assert.equal(c.timers.length,0);assert(c.colaPausadaRef.current);assert.equal(c.messageQueueRef.current.length,2);assert.equal(c.envios.length,0);
  }
 }finally{globalThis.fetch=original;(globalThis as any).requestAnimationFrame=raf;(globalThis as any).cancelAnimationFrame=caf;}
});

test('cambio real de modo conserva autorización PC y FIFO, no dispara retenidos',async()=>{
 const a=app.indexOf('  const cambiarControlPCerebro = '),b=app.indexOf('  const [pcMode,',a);assert(a>=0&&b>a);
 for(const falla of [false,true]){
  const cola=[fila('uno'),fila('dos')];let filas:any[]=cola,envios=0,abortados=0,pc=true,modo='chat',logs:string[]=[];
  const pausa={current:false},bloqueo={current:false};
  const revision={current:0}; const vars={revisionControlPCerebroRef:revision,colaPausadaRef:pausa,bloqueoPCerebroRef:bloqueo,setControlPCerebroOcupado:()=>{},setMessageQueue:(f:any)=>{filas=f(filas);},streamerRef:{current:{abort:()=>{abortados++;}}},controlPCerebroRef:{current:'control'},AbortSignal,fetch:async(_u:any,o:any)=>{const body=JSON.parse(o.body);assert.equal(body.pc,true);assert.equal(body.modo,'agente');return {ok:!falla,json:async()=>falla?{ok:false,error:'control rechazado'}:{ok:true,pc:true}};},modoPCerebroRef:{current:'chat'},setPerfilLocal:(v:string)=>{modo=v;},setPcMode:(v:boolean)=>{pc=v;},setIsStreaming:()=>{},setTerminalLogs:(f:any)=>{logs=f(logs);},desencolarSiguiente:()=>envios++};
  const cambiar=compilar(app.slice(a,b)+'\nreturn cambiarControlPCerebro;',vars);
  assert.equal(await cambiar('agente',true),!falla);assert.equal(revision.current,1);assert.equal(pc,true);assert.equal(modo,falla?'chat':'agente');assert.equal(pausa.current,true);assert.equal(bloqueo.current,false);assert.equal(abortados,1);assert.equal(envios,0);assert.deepEqual(filas.map(x=>x.id),['uno','dos']);assert(filas.every(x=>x.errorFondo.includes('Lanzar')));assert(logs.some(x=>x.includes(falla?'control rechazado':'confirmado')));
 }
 assert(app.includes('perfilLocal === "agente" ? "chat" : "agente", pcMode)'));
 assert(app.includes('e.target.value === "agente" ? "agente" : "chat",pcMode)'));
});

test('R36: Lanzar manual cancela sólo el borrador y admite la orden original una vez al cerrar el principal',()=>{
 const c=arnes();let abortos=0;
 c.messageQueueRef.current=[{...fila('elegido'),lanzadoEn:1,estadoFondo:'ejecutando',faseFondo:'preparando',propuestaFondo:'borrador viejo'},fila('otro')];
 c.fondosRef.current.set('elegido',{abort:()=>{assert.equal(c.fondosRef.current.has('elegido'),false,'invalidar antes de abortar');abortos++;}});
 const otroMotor={abort:()=>assert.fail('no abortar otro fondo')};c.fondosRef.current.set('otro',otroMotor);
 c.error('sin respuesta visible');
 assert.equal(c.colaPausadaRef.current,false);assert.equal(abortos,1);assert.equal(c.envios.length,0);assert.equal(c.timers.length,1);
 assert.deepEqual(c.messageQueueRef.current.map((m:any)=>m.id),['elegido','otro'],'no retirar antes de admitir');
 for(const k of ['estadoFondo','faseFondo','propuestaFondo','errorFondo'])assert.equal(c.messageQueueRef.current[0][k],undefined);
 assert.equal(c.fondosRef.current.get('otro'),otroMotor,'otros fondos intactos');
 c.despachar();assert.equal(c.timers.length,1);assert.equal(abortos,1);
 c.paso();assert.equal(c.envios.length,1);assert.equal(c.envios[0][0],'elegido');assert.equal(c.messageQueueRef.current[0].id,'otro');
 assert(!String(c.envios[0][2]||'').includes('borrador viejo'),'no integrar propuesta invalidada');
 c.despachar();c.paso();assert.equal(c.envios.length,1,'sin segundo envío mientras el principal está activo');
});
test('R36: borrador sin motor registrado también libera el elegido sin ReferenceError',()=>{
 const c=arnes();c.messageQueueRef.current=[{...fila('elegido'),lanzadoEn:1,estadoFondo:'ejecutando'},fila('otro')];
 c.error('fallo principal');assert.equal(c.timers.length,1);c.paso();assert.equal(c.envios.length,1);assert.equal(c.envios[0][0],'elegido');
});
