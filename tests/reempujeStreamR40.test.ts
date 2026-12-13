import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ejecutarCicloHerramientasOpenAICompat} from '../server/cicloOpenAICompat';
function respuesta(texto:string){return new Response('data: '+JSON.stringify({choices:[{delta:{content:texto},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});}
function contexto(){return {isAborted:()=>false,sendChunk:()=>{},sendTaskEvent:()=>{},marcarIncompleto:()=>{}} as any;}
test('informe completo con puntos suspensivos internos: una solicitud y cero herramientas posteriores',async()=>{
 let llamadas=0,tools=0;
 const r=await ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'deepseek-prueba'},mensajes:[{role:'user',content:'Revisá en modo estrictamente de solo lectura. Terminá con el informe.'}],herramientas:[],ctx:contexto(),ejecutarHerramienta:async()=>{tools++;return '{}';},doFetch:async()=>{llamadas++;return respuesta('Rutas comprobadas: runtime/…/python.exe. Datos históricos separados. Informe cerrado.');}});
 assert.equal(r.ok,true);assert.equal(llamadas,1);assert.equal(tools,0);
});
test('anuncio real en pedido de lectura: aviso neutro, sin convertirlo a construcción',async()=>{
 let llamadas=0;
 const r=await ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'deepseek-prueba'},mensajes:[{role:'user',content:'Buscá las cadenas en modo solo lectura. No modifiques archivos.'}],herramientas:[],ctx:contexto(),ejecutarHerramienta:async()=>assert.fail('no debía ejecutar herramientas'),doFetch:async b=>{
 llamadas++;
 if(llamadas===1)return respuesta('Voy a revisar los archivos.');
 const aviso=b.messages.at(-1).content;assert(!aviso.includes('FASE DEL TURNO: CREAR'));assert(!aviso.includes('npm run validar'));assert(aviso.includes('solo lectura'));return respuesta('Resultado: las ubicaciones están identificadas. Informe terminado.');
 }});assert.equal(r.ok,true,r.failReason);assert.equal(llamadas,2);
});
