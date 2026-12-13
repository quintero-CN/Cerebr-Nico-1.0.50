import {test} from 'node:test';import assert from 'node:assert/strict';import express from 'express';
import {registrarControlPCerebro,turnoPCerebro} from '../server/pcerebroControl';
import {incorporarAclaracionesR10} from '../server/aclaracionesR10';
async function caso(cancelar:boolean){
 const app=express();app.use(express.json());registrarControlPCerebro(app,r=>r.headers['x-prueba']==='si');
 let seguir!:()=>void;const limite=new Promise<void>(r=>{seguir=r;});let turno:any;const transcript:any[]=[{role:'user',content:'Hola'}];
 app.post('/api/ai/stream',async(_r,res)=>{
  turno=turnoPCerebro();res.setHeader('Content-Type','text/event-stream');res.write('data: {"text":"Paso en curso"}\n\n');
  await limite;transcript.push({role:'assistant',content:'Resultado del paso previo'});
  transcript.push(...incorporarAclaracionesR10(turnoPCerebro()?.id));
  res.end('data: {"done":true,"model":"modelo-a"}\n\n');
 });
 const srv=app.listen(0,'127.0.0.1');await new Promise<void>(r=>srv.once('listening',r));const url=`http://127.0.0.1:${(srv.address() as any).port}`;
 const headers={'Content-Type':'application/json','x-prueba':'si'};const identidad={controlId:cancelar?'control-cancel-r10':'control-flow-r10',hilo:'hilo-r10',model:'modelo-a',provider:'zai',turno:cancelar?'token-cancel-r10':'token-flow-r10'};
 const post=async(path:string,b:any)=>{const r=await fetch(url+path,{method:'POST',headers,body:JSON.stringify(b)});return {status:r.status,...await r.json()};};
 try{
  const response=await fetch(url+'/api/ai/stream',{method:'POST',headers,body:JSON.stringify({...identidad,aclaracionTurnoId:identidad.turno,hiloId:identidad.hilo,perfilEjecucion:'agente',pcMode:false,prompt:'Hola',history:[]})});
  assert.equal(response.status,200);assert.equal(turno.modelo,identidad.model);assert.equal(turno.proveedor,identidad.provider);assert.equal(turno.estado.pc,false);
  assert.equal((await post('/api/ai/aclaracion',{...identidad,id:'nota',texto:'¿Qué estás comprobando?'})).estado,'recibida');
  assert.equal(transcript.length,1);assert.equal(turno.control.signal.aborted,false);
  if(cancelar){assert.equal((await post('/api/pcerebro/control',{controlId:identidad.controlId,modo:'chat',pc:false})).ok,true);assert.equal(turno.control.signal.aborted,true);assert.equal((await post('/api/ai/aclaracion',{...identidad,id:'otra',texto:'otra'})).status,409);}
  seguir();const text=await response.text();
  if(cancelar){assert.equal(transcript.length,2);assert.doesNotMatch(text,/aclaracion-incorporada/);}else {assert.equal(transcript.length,3);assert.equal(transcript[2].role,'user');assert.match(transcript[2].content,/Qué estás comprobando/);assert.match(text,/aclaracion-incorporada/);assert.match(text,/modelo-a/);assert.equal(turno.estado.pc,false);}
  await new Promise(r=>setTimeout(r,10));assert.equal((await post('/api/ai/aclaracion',{...identidad,id:'tarde',texto:'tarde'})).status,409);
 }finally{seguir();srv.closeAllConnections();await new Promise<void>((r,j)=>srv.close(e=>e?j(e):r()));}
}
test('middleware real y SSE: recepción mientras paso está en curso, incorporación siguiente sin cambiar identidad ni permisos',()=>caso(false));
test('middleware real: cambiar modo cancela autorización y purga buzón, sin trasladar aclaración',()=>caso(true));
