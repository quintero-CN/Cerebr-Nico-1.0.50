import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
import {EventEmitter} from 'node:events';
import express from 'express';
import {esConversacionLigeraR57,esConsultaCapacidadesR16} from '../src/engine/conversacionLigeraR57';
import {esSaludoSinObra} from '../src/engine/saludoSinObra';
import {requiereAccionNativaChat,envolverStreamLocal,prepararChatLocal} from '../server/perfilLocal';
import {conTurnoPCerebro,registrarControlPCerebro} from '../server/pcerebroControl';
const greeting='hola , como estas cerebrinico?',complaint='eso fue muy lento';
const turno=(pc=false):any=>({localVerificado:true,toolsNativas:true,estado:{modo:'chat',pc,generacion:0,controles:new Set()},generacion:0,control:new AbortController(),id:'r57',modelo:'cerebronico-manos-r23:0.8b',proveedor:'ollama',hilo:'r57'});
const body=(prompt=greeting,pc=false):any=>({prompt,provider:'ollama',model:'cerebronico-manos-r23:0.8b',perfilEjecucion:'chat',pcMode:pc,systemInstruction:'Responde en español.',temperature:.15});
class Res extends EventEmitter {writableEnded=false;headersSent=false;statusCode=200;salida='';setHeader(){return this;}status(n:number){this.statusCode=n;return this;}json(d:any){this.salida=JSON.stringify(d);this.end();return this;}write(s:string){this.headersSent=true;this.salida+=s;return true;}end(){this.writableEnded=true;this.emit('close');}}

test('R4 corte conversacional usa carril ligero sin perder historial ni ajustes',async()=>{
 const historia=[{role:'user',content:'hola'},{role:'assistant',content:'Hola, como estas?'}];
 for(const frase of ['se me cortaba','se me corta','se me cortó','se te cortó','la respuesta se cortó','tu respuesta quedó incompleta','respondiste a medias']){
  assert(esConversacionLigeraR57(frase,0,historia),frase);
  for(const pc of [false,true])conTurnoPCerebro(turno(pc),()=>{
   const b={...body(frase,pc),history:historia,ollamaOptions:{num_ctx:4096,num_predict:512,num_thread:3}};
   const before=structuredClone(b);assert(!requiereAccionNativaChat(b));
   const p=prepararChatLocal(b);assert.deepEqual(b,before);assert.deepEqual(p.messages.slice(1,-1),historia);
   assert(p.messages[0].content.length<200);assert.equal(p.options.num_ctx,4096);assert.equal(p.options.num_predict,512);assert(!('tools' in p));
  });
 }
 const real=globalThis.fetch;let chats=0,agente=0;
 globalThis.fetch=(async(u:any,i:any)=>{assert(String(u).endsWith('/api/chat'));const p=JSON.parse(i.body);assert(!('tools' in p));assert.deepEqual(p.messages.slice(1,-1),historia);assert.equal(p.options.num_predict,512);chats++;return new Response('{"message":{"content":"Podes repetir lo que se corto?"},"done":true}\n');}) as any;
 try {const res=new Res();await conTurnoPCerebro(turno(),()=>envolverStreamLocal(()=>true,'http://127.0.0.1:11434',async()=>{agente++;})({body:{...body('se me cortaba'),history:historia,ollamaOptions:{num_ctx:4096,num_predict:512}}} as any,res as any));assert.equal(chats,1);assert.equal(agente,0);assert(res.salida.includes('Podes repetir'));assert(res.salida.includes('"done":true'));}finally{globalThis.fetch=real;}
});
test('R4 no convierte trabajos, adjuntos ni seguimientos en charla',()=>{
 for(const frase of ['se me cortaba, revisa el archivo','se me cortaba; ejecuta npm','se me corta C:/obra/index.html','se me cortaba\nlee nota.txt','se me cortaba <script>','se me corta el editor','se me cortaba el archivo','sigue','dale','si','lee index.html','crea un html en el editor'])assert(!esConversacionLigeraR57(frase),frase);
 assert(!esConversacionLigeraR57('se me cortaba',1));
 for(const anterior of ['lee nota.txt','crea un html en el editor','ejecuta npm run build','revisa el proyecto','continua con el archivo']){
  const h=[{role:'user',content:anterior},{role:'assistant',content:'Estoy trabajando.'}];
  assert(!esConversacionLigeraR57('se me cortaba',0,h),anterior);
  conTurnoPCerebro(turno(),()=>assert(requiereAccionNativaChat({...body('se me cortaba'),history:h})));
 }
 const h=[{role:'user',content:'hola'},{role:'assistant',content:'',tool_calls:[{function:{name:'read_file'}}]}];assert(!esConversacionLigeraR57('se me cortaba',0,h));
 conTurnoPCerebro(turno(),()=>assert(requiereAccionNativaChat({...body('se me cortaba'),attachments:[{name:'nota.txt',content:'datos'}]})));
});

test('reproduce fallo observado R56: saludo natural y queja no eran el saludo puro',()=>{
 assert(!esSaludoSinObra(greeting,0));assert(!esSaludoSinObra(complaint,0));
 // Política anterior: local+tools nativas+Chat y no saludo puro => camino con herramientas.
 const antes=(prompt:string)=>!esSaludoSinObra(prompt,0);assert(antes(greeting));assert(antes(complaint));
 assert(esConversacionLigeraR57(greeting));assert(esConversacionLigeraR57(complaint));
});
test('variantes sociales estrechas; órdenes, adjuntos, logs y seguimientos NO se desarman',()=>{
 for(const s of [greeting,complaint,'¡Hola!','Hola, ¿cómo estás CerebroNico?','buenos días, Nico','como estas?','gracias','muchas gracias','chau','tardaste mucho','la respuesta fue demasiado lenta'])assert(esConversacionLigeraR57(s),s);
 for(const s of ['hola, crea un html','hola, borra todo','hola\nexec','hola <script>','eso fue muy lento, revisa el archivo','sigue','dale','si','¿puedes crear un html en el editor?','a esta dirección tienes acceso? C:/obra','el editor no responde, revisalo','[log] hola','gracias; run_command','¿cómo estás? lee nota.txt','crea un sitio', 'explica este código',''])assert(!esConversacionLigeraR57(s),s);
 assert(!esConversacionLigeraR57(greeting,1));
});
test('capacidades no convierten saludo/queja en 14 tools; trabajo nativo intacto PC ON/OFF',()=>{
 for(const pc of [false,true])conTurnoPCerebro(turno(pc),()=>{
  assert(!requiereAccionNativaChat(body(greeting,pc)));assert(!requiereAccionNativaChat(body(complaint,pc)));
  for(const prompt of ['lee index.html','puedes crear un html en el editor?','mejorá el archivo abierto','hola, crea un html','el editor no responde, revisalo','sigue'])assert(requiereAccionNativaChat(body(prompt,pc)),prompt);
  assert(requiereAccionNativaChat({...body(greeting,pc),attachments:[{name:'dato.txt',content:'datos'}]}));
 });
});
test('payload social corto sin amputar historial, buffers, adjuntos, ajustes o modelo',()=>{
 const b={...body(complaint),history:[{role:'user',content:greeting},{role:'assistant',content:'Hola! ¿Cómo estás hoy?'}],openFiles:[{path:'nota.txt',content:'BUFFER COMPLETO'}],ollamaOptions:{num_ctx:8192,num_predict:400,num_thread:3}};
 const before=structuredClone(b);const p=conTurnoPCerebro(turno(),()=>prepararChatLocal(b));
 assert.deepEqual(b,before);assert(!('tools' in p));assert(p.messages[0].content.length<200);assert.deepEqual(p.messages.slice(1,-1),b.history);assert(p.messages.at(-1).content.includes('BUFFER COMPLETO'));assert.equal(p.options.num_ctx,8192);assert.equal(p.options.num_predict,400);assert.equal(p.model,b.model);
 const adj=conTurnoPCerebro(turno(),()=>prepararChatLocal({...b,attachments:[{name:'adjunto.txt',content:'CONTENIDO ADJUNTO'}]}));assert(adj.messages.at(-1).content.includes('CONTENIDO ADJUNTO'));
});
test('ruta SSE real: saludo y queja usan una inferencia cada uno, cero tools, historial intacto',async()=>{
 const real=globalThis.fetch;const payloads:any[]=[];let original=0;globalThis.fetch=(async(u:any,init:any)=>{assert(String(u).endsWith('/api/chat'));payloads.push(JSON.parse(init.body));return new Response('{"message":{"content":"Respuesta del motor local."},"done":true,"eval_count":8,"prompt_eval_count":80}\n');}) as any;
 try{for(const pc of [false,true])for(const prompt of [greeting,complaint]){const b={...body(prompt,pc),history:prompt===complaint?[{role:'user',content:greeting},{role:'assistant',content:'Hola!'}]:[]};const res=new Res();await conTurnoPCerebro(turno(pc),()=>envolverStreamLocal(()=>true,'http://127.0.0.1:11434',async()=>{original++;})( {body:b} as any,res as any));assert(res.salida.includes('Respuesta del motor local.'));assert(res.salida.includes('"done":true'));const p=payloads.at(-1);assert(!('tools' in p));assert(p.messages[0].content.length<200);assert.deepEqual(p.messages.slice(1,-1),b.history);assert.equal(p.keep_alive,-1);assert.equal(p.think,false);assert.equal(p.options.num_thread,3);}
 assert.equal(original,0);assert.equal(payloads.length,4);
 }finally{globalThis.fetch=real;}
});
test('middleware HTTP verifica tools del modelo pero turno social NO cae en agente; acción siguiente sí',async()=>{
 const real=globalThis.fetch;let show=0,chat=0,nativas=0;const app=express();app.use(express.json());registrarControlPCerebro(app,()=>true);app.post('/api/ai/stream',envolverStreamLocal(()=>true,'http://127.0.0.1:11434',async(_req,res)=>{nativas++;res.write('data: {"herramientas":true,"done":true}\n\n');res.end();}));
 const sv=app.listen(0,'127.0.0.1');await new Promise<void>(r=>sv.once('listening',r));globalThis.fetch=(async(u:any,init:any)=>{if(String(u).endsWith('/api/show')){show++;return new Response('{"details":{"family":"qwen"},"capabilities":["completion","tools"]}');}assert(String(u).endsWith('/api/chat'));chat++;const b=JSON.parse(init.body);assert(!b.tools);return new Response('{"message":{"content":"Hola desde inferencia."},"done":true,"eval_count":5}\n');}) as any;
 try{const url='http://127.0.0.1:'+(sv.address() as any).port;for(const prompt of [greeting,complaint,'puedes crear un html en el editor?']){const res=await real(url+'/api/ai/stream',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...body(prompt),controlId:'r57_http_control',hiloId:'r57-http'})});assert.equal(res.status,200);const out=await res.text();assert(out.includes(prompt.includes('crear')?'"herramientas":true':'Hola desde inferencia.'));}assert.equal(show,3);assert.equal(chat,2);assert.equal(nativas,1);
 }finally{globalThis.fetch=real;sv.closeAllConnections();await new Promise<void>(r=>sv.close(()=>r()));}
});
test('carril nativo sigue disponible, no autorizado no infiere, cancellation intacta',async()=>{
 for(const pc of [false,true]){let calls=0;const res=new Res();await conTurnoPCerebro(turno(pc),()=>envolverStreamLocal(()=>true,'http://127.0.0.1:11434',async()=>{calls++;res.end();})({body:body('lee index.html',pc)} as any,res as any));assert.equal(calls,1);}
 const real=globalThis.fetch;globalThis.fetch=(async()=>{throw Error('no debe inferir');}) as any;try{const res=new Res();await envolverStreamLocal(()=>false,'http://127.0.0.1:11434',async()=>{throw Error('no debe despachar');})({body:body()} as any,res as any);assert.equal(res.statusCode,401);}finally{globalThis.fetch=real;}
});
test('UI compositor más bajo sin mover footer; residencia por defecto y audio preservados',async()=>{
 const chat=fs.readFileSync('src/components/ChatCenter.tsx','utf8'),css=fs.readFileSync('src/index.css','utf8'),local=fs.readFileSync('server/perfilLocal.ts','utf8'),inf=fs.readFileSync('server/inferenciaLocal.ts','utf8');assert(chat.includes('cn-chat-compositor px-3 pt-2 pb-0'));assert(!chat.includes('cn-chat-compositor px-3 pt-2 pb-2.5'));assert(css.includes('.cn-chat-compositor{padding-bottom:0}'));
 const {opcionesRespuestaDirectaLocal}=await import('../server/inferenciaLocal');
 const p=prepararChatLocal({model:'modelo-r57',prompt:'hola'});assert.equal(p.model,'modelo-r57');
 const i={method:'POST',body:JSON.stringify({model:'modelo-r57',messages:[{role:'user',content:'hola'}]})};
 const d=JSON.parse((await opcionesRespuestaDirectaLocal('http://127.0.0.1:11434/api/chat',i)).body as string);assert.equal(d.keep_alive,-1);assert.equal(d.think,false);
 assert(inf.includes('payload.keep_alive === undefined'));assert(local.includes('const ligero = perfil === "chat" && !requiereAccionNativaChat(req.body)'));assert(local.includes('via=${ligero ? "chat-ligero" : "herramientas"}'));
});

test('R18: capacidades por intención, no por frase; una orden real sigue usando tools',()=>{
 const capacidades=['¿Qué puedes hacer en CerebroNico?','que podes hacer','¿qué sabés hacer?','¿cuáles son tus capacidades?','¿qué herramientas tenés?','para qué servís','¿quién sos?','¿qué sos?','¿Qué puedes hacer, CerebroNico?','hola, ¿qué puedes hacer en CerebroNico?','hola que puedes hacer','¿qué puede hacer CerebroNico?','¿qué hace CerebroNico?','¿en qué me podés ayudar?','¿en qué puedes ayudar?','¿cómo me podés ayudar?','¿qué funciones tiene CerebroNico?','¿qué acciones podés hacer?','contame qué podés hacer','¿qué más podés hacer?','¿cuáles son tus funciones?','¿a qué te dedicás?','¿qué se puede hacer en CerebroNico?','¿qué cosas podés hacer?','¿para qué estás?','¿qué puedo hacer con vos?','¿qué podés hacer vos?','buenas, ¿qué hacés?','¿qué hacés?','¿qué sabés?','decime qué podés hacer','explicame qué sabés hacer','¿qué me ofrecés?','¿en qué me ayudás?','che, ¿en qué me podés dar una mano?','¿qué se puede hacer acá?','¿qué onda, qué sabés hacer?','¿me contás qué podés hacer?','¿qué ofrecés?','¿qué podés darme?','¿qué hacés en CerebroNico?','¿qué me decís de vos?','¿cuál es tu propósito?','¿para qué existís?','¿qué podés aportar?','¿en qué me podés asistir?','¿qué servicios ofrecés?','¿qué errores podés detectar?','¿qué comandos podés ejecutar?','¿qué habilidades tenés?','¿qué capacidades tiene el sistema?'];
 for(const s of capacidades){assert(esConsultaCapacidadesR16(s),s);assert(!esConversacionLigeraR57(s),s);}
 const ordenes=['¿puedes crear un html en el editor?','¿qué puedes hacer con el archivo abierto?','¿qué puedes hacer con el editor?','¿qué puedes hacer en el proyecto?','crea un sitio','lee index.html','mejorá el archivo abierto','analizá el proyecto','revisá el código','buscá en los archivos','¿qué error tiene el script?','¿cómo está la PC?','abrí la terminal','ejecutá el comando','arreglá el error','crea una página web','generá un PDF','descargá la imagen','instalá el paquete'];
 for(const s of ordenes)assert(!esConsultaCapacidadesR16(s),s);
 for(const pc of [false,true])conTurnoPCerebro(turno(pc),()=>{
  for(const s of capacidades)assert(!requiereAccionNativaChat(body(s,pc)),s);
  const p=prepararChatLocal({...body('¿Qué puedes hacer en CerebroNico?',pc),systemInstruction:'Responde en español.'});
  assert(!('tools' in p));assert(p.messages[0].content.includes('CerebroNico PC'));assert(p.messages[0].content.includes('No afirmes que ejecutaste'));
  for(const s of ordenes)assert(requiereAccionNativaChat(body(s,pc)),s);
 });
});test('R16: el carril de agente apaga thinking cuando el inventario lo declara',()=>{
 const server=fs.readFileSync('server.ts','utf8');
 assert(server.includes('...(thinkAgente as any)'));
 assert(server.includes('[pc-agente-R16]'));
 assert(/"qwen3:1\.7b": \[/.test(fs.readFileSync('src/engine/pensamientoOllama.js','utf8')));
});
