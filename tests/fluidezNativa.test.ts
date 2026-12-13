import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
import {leerRespuestaNativa,ejecutarPCerebroNativo} from '../server/pcerebroNativo';
import {conTurnoLocal,fetchInferenciaLocal} from '../server/inferenciaLocal';
const enc=new TextEncoder();
const linea=(d:any)=>JSON.stringify(d)+'\n';
const parte=(s:string,done=false)=>linea({message:{content:s},done});
function flujo(partes:string[],espera=0,onCancel=()=>{}){
 let i=0;return new Response(new ReadableStream({async pull(c){if(espera)await new Promise(r=>setTimeout(r,espera));if(i<partes.length)c.enqueue(enc.encode(partes[i++]));else c.close();},cancel(){onCancel();}}),{headers:{'content-type':'application/x-ndjson'}});
}
test('progreso antes del cierre: no espera el JSON completo',async()=>{
 const t=performance.now();let primero=0;const texto=await leerRespuestaNativa(flujo([parte('{"accion":'),parte('"responder",'),parte('"args":{"texto":"hola"}}',true)],35),()=>{primero ||=performance.now()-t;});
 const total=performance.now()-t;assert(primero>0&&primero<total);assert.deepEqual(JSON.parse(texto),{accion:'responder',args:{texto:'hola'}});
});
test('registros y UTF-8 divididos se reconstruyen sin perder ñ o emoji',async()=>{
 const bytes=enc.encode(parte('mañana 🙂',true));let i=0;const resp=new Response(new ReadableStream({pull(c){if(i<bytes.length)c.enqueue(bytes.slice(i,i+=1));else c.close();}}),{headers:{'content-type':'application/x-ndjson'}});
 assert.equal(await leerRespuestaNativa(resp,()=>{}),'mañana 🙂');
});
test('EOF sin done rechaza aun cuando el JSON de acción parezca completo',async()=>{
 await assert.rejects(leerRespuestaNativa(flujo([parte('{"accion":"listar","args":{}}')]),()=>{}),/sin confirmar done/);
});
test('registro malformado o error de Ollama cancelan el cuerpo',async()=>{
 for(const s of ['{mal}\n',linea({error:'modelo falló'})]){let cancelado=false;await assert.rejects(leerRespuestaNativa(flujo([s],0,()=>{cancelado=true;}),()=>{}));assert(cancelado);}
});
test('cancelación durante read pendiente libera el lector sin esperar otro token',async()=>{
 const control=new AbortController();let cancelado=false;const resp=new Response(new ReadableStream({pull(){},cancel(){cancelado=true;}}),{headers:{'content-type':'application/x-ndjson'}});
 const p=leerRespuestaNativa(resp,()=>{},control.signal);setTimeout(()=>control.abort(),15);await assert.rejects(p,/cancelado/);assert(cancelado);
});
test('JSON clásico sigue admitido para transporte compatible y mocks existentes',async()=>{
 assert.equal(await leerRespuestaNativa(new Response(JSON.stringify({message:{content:'hola'}}),{headers:{'content-type':'application/json'}}),()=>{}),'hola');
 await assert.rejects(leerRespuestaNativa(new Response('{"error":"fallo"}',{headers:{'content-type':'application/json'}}),()=>{}),/fallo/);
 await assert.rejects(leerRespuestaNativa(new Response('{"done":false,"message":{"content":"parcial"}}',{headers:{'content-type':'application/json'}}),()=>{}),/no confirmó/);
});
test('límite de respuesta y contenido de tipo incorrecto no ejecutan',async()=>{
 for(const d of [{message:{content:'x'.repeat(131073)},done:true},{message:{content:{accion:'listar'}},done:true}])await assert.rejects(leerRespuestaNativa(flujo([linea(d)]),()=>{}));
});
test('enganche real no toca puente hasta done; progreso limitado y acción completa',async()=>{
 let done=false,pedidos=0;const eventos:any[]=[];
 const resp=flujo([parte('{"accion":"listar",'),parte('"args":{"ruta":"."}}'),linea({done:true})],15);
 const out=await ejecutarPCerebroNativo('listado',{bloqueo:()=>null,cancelado:()=>false,progreso:e=>eventos.push(e),resolverRuta:()=>'/obra',fetchLocal:async()=>{
  pedidos++;if(pedidos>1)return new Response(JSON.stringify({message:{content:'{"accion":"responder","args":{"texto":"observado"}}'}}));
  const reader=resp.body!.getReader();return new Response(new ReadableStream({async pull(c){const r=await reader.read();if(r.done)c.close();else{if(new TextDecoder().decode(r.value).includes('"done":true'))done=true;c.enqueue(r.value);}},cancel(){return reader.cancel();}}),{headers:resp.headers});
 },puente:async()=>{assert(done,'acción antes del cierre');return {ok:true,items:[]};}},{raiz:'/obra',modelo:'cerebronico-pcerebro:0.8b',proveedor:'ollama',maxPasos:2});
 assert.equal(out?.estado,'completado');assert(eventos.some(e=>e.tipo==='generacion'));assert.equal(eventos.filter(e=>e.tipo==='generacion').length,1);
});
test('EOF con JSON parcial no llama al puente y queda cortado',async()=>{
 let acciones=0;const r=await ejecutarPCerebroNativo('pedido',{bloqueo:()=>null,cancelado:()=>false,progreso:()=>{},resolverRuta:r=>r,fetchLocal:async()=>flujo([parte('{"accion":"listar","args":{}}')]),puente:async()=>{acciones++;return {ok:true};}},{raiz:'/obra',proveedor:'ollama'});
 assert.equal(r?.estado,'cortado');assert.equal(acciones,0);
});
test('streaming conserva permiso hasta done y deja avanzar siguiente sin solapamiento',async()=>{
 let cancelado=false,segunda=false;
 const r=await conTurnoLocal({hilo:'primero',prioridad:'agente'},()=>fetchInferenciaLocal('http://127.0.0.1:11434/api/chat',{method:'POST',body:'{"model":"x"}'},(async()=>flujo([parte('hola'),parte('',true)],20,()=>{cancelado=true;})) as any));
 const siguiente=conTurnoLocal({hilo:'segundo',prioridad:'chat'},()=>fetchInferenciaLocal('http://127.0.0.1:11434/api/chat',{},(async()=>{assert(cancelado);segunda=true;return new Response('ok');}) as any));
 assert(!segunda);assert.equal(await leerRespuestaNativa(r,()=>{}),'hola');const r2=await siguiente;assert.equal(await r2.text(),'ok');assert(segunda);
});
test('UI reemplaza progreso, mantiene errores y no crea registro por cada fragmento',()=>{
 const s=fs.readFileSync('src/App.tsx','utf8');assert(s.includes("event.pcerebroNativo.tipo==='generacion'"));assert(s.includes('[...l.slice(0,-1),linea]'));
});
