import assert from 'node:assert/strict';
import { modelosParaCarpeta, cortarDuplicados } from '../src/engine/selectorModelos';
import { registerModelDiscoveryRoutes } from '../server/routers/modelos';
import { fetchCatalogo } from '../src/engine/presupuestoConn';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const leer=(p:string)=>readFileSync(fileURLToPath(new URL('../'+p,import.meta.url)),'utf8');
let n=0;const ok=(nombre:string,condicion:unknown)=>{assert.ok(condicion,nombre);n++;console.log('PASS '+nombre);};
const pares=[{name:'gpt-4o-mini',provider:'openai'},{name:'gpt-4o-mini',provider:'custom'}];
ok('defecto anterior reproducido: preferencia ranuras oculta custom globalmente',cortarDuplicados(pares,'ranuras').visibles.every(m=>m.provider!=='custom'));
ok('Unificada conserva su ruta aun con preferencia ranuras',modelosParaCarpeta(pares,'ranuras','custom').some(m=>m.provider==='custom'));
ok('Todos conserva preferencia global del usuario',modelosParaCarpeta(pares,'ranuras','all')[0].provider==='openai');
ok('duplicados dentro de Unificada se colapsan',modelosParaCarpeta([...pares,pares[1]],'ranuras','custom').length===1);
const rutas:any={};registerModelDiscoveryRoutes({get:(p:string,f:any)=>rutas[p]=f} as any);
const previo=globalThis.fetch;let objetivo='',auth='';let payload:any={data:[{id:'a'},{id:'b'}]};
globalThis.fetch=(async (url:any,init:any)=>{objetivo=String(url);auth=init.headers.Authorization;return new Response(JSON.stringify(payload),{status:200,headers:{'Content-Type':'application/json'}});}) as any;
async function consultar(){let codigo=200,body:any;const res:any={status:(n:number)=>{codigo=n;return res;},json:(v:any)=>{body=v;return res;}};await rutas['/api/custom/models']({headers:{'x-custom-url':'http://127.0.0.1:3001/v1','x-custom-key':'clave-ficticia'},query:{}},res);return {codigo,body};}
try{
 let r=await consultar();ok('router real consulta /v1/models local sin cuarentena',objetivo==='http://127.0.0.1:3001/v1/models');ok('Bearer conserva clave de la ranura',auth==='Bearer clave-ficticia');ok('respuesta OpenAI carga ids',r.codigo===200&&r.body.models.map((m:any)=>m.id).join(',')==='a,b');
 payload={models:['cadena-modelo']};r=await consultar();ok('lista de strings tambien se carga',r.codigo===200&&r.body.models[0].id==='cadena-modelo');
 payload={ok:true};r=await consultar();ok('JSON sin lista no se convierte en 0 exitoso',r.codigo===502&&!!r.body.error);
 payload={models:[{}]};r=await consultar();ok('lista sin identificadores da error visible',r.codigo===502&&!!r.body.error);
 payload={models:[]};r=await consultar();ok('lista realmente vacia conserva total 0',r.codigo===200&&r.body.total===0);
}finally{globalThis.fetch=previo;}
const ctrl = new AbortController();
let cancelada = false;
globalThis.fetch = (async (_url: any, init: any) => new Promise((_resolve, reject) => {
  init.signal.addEventListener('abort', () => { cancelada = true; reject(new Error('cancelada')); });
})) as any;
try {
  const consulta = fetchCatalogo('/catalogo-de-prueba', { signal: ctrl.signal }).catch(() => null);
  await new Promise(resolve => setTimeout(resolve, 0));
  ctrl.abort();
  await consulta;
  ok('el presupuesto propaga la cancelación real del llamador', cancelada);
} finally { globalThis.fetch = previo; }
const app=leer('src/App.tsx'),modal=leer('src/components/ModelSelectorModal.tsx');
ok('spinner propio de Unificada cableado desde App',app.includes('isDetectingCustom={isDetectingCustom}')&&modal.includes('sondeando: isDetectingCustom'));
ok('respuestas antiguas no publican en una URL nueva',app.includes('if (!vigente()) return;')&&app.includes('customDetectionAbortRef.current?.abort()'));
ok('estado y error visibles aun con modelos previos',modal.includes('data-cn="estado-unificada"')&&modal.indexOf('data-cn="estado-unificada"')<modal.indexOf('displayModels.length === 0'));
ok('panel integrado no cambia proveedor al navegar a una clave',leer('src/components/ApiKeyModal.tsx').includes('if (!integrado) onSelectProvider'));
ok('panel de claves oculto no vuelve a sondear al editar la URL',modal.includes('if (!isOpen || mostrarClaves || isDetectingCustom) return;'));
ok('reintentos automaticos esperan la deteccion en curso',app.includes('if (!customServerUrl || isDetectingCustom) return;'));
console.log(`RESULTADO FINAL unificadaVisible1050: ${n} correctas · 0 fallos`);
