import {test} from 'node:test';import assert from 'node:assert/strict';
import {HighPerformanceAIStreamer} from '../src/utils/engine';
const cfg:any={provider:'zai',model:'glm-4.5-flash',perfilEjecucion:'chat',zaiApiKey:'prueba'};
const esperar=()=>new Promise(r=>setTimeout(r,10));
test('Detener conserva parcial real exactamente una vez, incluso buffer pendiente',async()=>{
 const original=globalThis.fetch;let controlador:any;let cancelado=false;
 globalThis.fetch=(async(_u:any,i:any)=>{i.signal.addEventListener('abort',()=>{cancelado=true;controlador.error(new Error('abort'));},{once:true});return new Response(new ReadableStream({start(c){controlador=c;c.enqueue(new TextEncoder().encode('data: {"text":"Texto completo recibido."}\n\n'));}}));}) as any;
 const motor=new HighPerformanceAIStreamer();const fin:any[]=[];const chunks:string[]=[];const errors:string[]=[];
 try {const trabajo=motor.stream('hola',[],[],cfg,{onChunk:t=>chunks.push(t),onDone:(t,m)=>fin.push([t,m]),onError:e=>errors.push(e)});await esperar();(motor as any).pendingChunkBuffer+=' Último buffer.';motor.abort();motor.abort();await trabajo;
 assert(cancelado);assert.equal(fin.length,1);assert(fin[0][0].includes('Texto completo recibido. Último buffer.'));assert(fin[0][1].incompleto);assert.equal(fin[0][1].motivoIncompleto,'Detenida por el usuario');assert.equal(errors.length,0);assert.equal(chunks.at(-1),fin[0][0]);}finally{globalThis.fetch=original;}
});
test('cancelación sin texto no inventa mensaje ni éxito',async()=>{
 const original=globalThis.fetch;globalThis.fetch=(async(_u:any,i:any)=>new Promise((_r,j)=>i.signal.addEventListener('abort',()=>j(new Error('abort')),{once:true}))) as any;
 const m=new HighPerformanceAIStreamer();let fin=0,err=0;
 try{const t=m.stream('hola',[],[],cfg,{onChunk:()=>{},onDone:()=>fin++,onError:()=>err++});await esperar();m.abort();await t;assert.equal(fin,0);assert.equal(err,0);}finally{globalThis.fetch=original;}
});
test('turno terminado no se duplica al detener después',async()=>{
 const original=globalThis.fetch;globalThis.fetch=(async()=>new Response('data: {"text":"Final íntegro."}\n\ndata: {"done":true,"model":"glm-4.5-flash"}\n\n')) as any;
 const m=new HighPerformanceAIStreamer();let fin=0;
 try{await m.stream('hola',[],[],cfg,{onChunk:()=>{},onDone:()=>fin++,onError:e=>assert.fail(e)});m.abort();assert.equal(fin,1);}finally{globalThis.fetch=original;}
});
