import { embedCerebroLocal } from '../src/engine/embedderLocal';
import { prepararChatLocal } from '../server/perfilLocal';
import { registrarRutasPCerebro } from '../server/routers/pcerebro';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { parseQuickAction } from '../server/quickParser';
import { ejecutarPCerebro, resolverDestinoPCerebro } from '../server/pcerebro';
import { registrarControlPCerebro, motivoBloqueoPCerebro, turnoPCerebro, conTurnoPCerebro } from '../server/pcerebroControl';
import { VerificacionPCerebro, comprobarPresupuestoPCerebro, esRechazoLongitudPCerebro } from '../server/pcerebroVerificacion';
import { CATALOGO_PCEREBRO, buscarRecetasPCerebro } from '../server/pcerebroCatalogo';
import { crearFetchOllama } from '../server/ollamaAutenticado';
const raiz=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
let pasan=0,fallan=0;
async function caso(nombre:string,fn:()=>any){try{await fn();pasan++;console.log('  ✓ '+nombre);}catch(e:any){fallan++;console.log('  ✗ '+nombre+' — '+e.message);}}
await caso('Carpeta solicitada explícitamente',()=>assert.deepEqual(parseQuickAction('crea una carpeta vacía en el escritorio renómbrala herramientaprueba'),{intent:'mkdir',path:'Desktop/herramientaprueba'}));
await caso('Archivo vacío conserva nombre',()=>assert.equal(parseQuickAction('CREA EN EL ESCRITORIO UN ARCHIVO DE TEXTO VACIO LLAMADO PRUEBA-HERRAMIENTA')?.content,''));
await caso('Pregunta no ejecuta',()=>assert.equal(parseQuickAction('puedes crear un archivo en el escritorio llamado prueba?'),null));
await caso('Orden negada no ejecuta',()=>assert.equal(parseQuickAction('no crea un archivo en el escritorio llamado prueba'),null));
await caso('Escritorio OneDrive',()=>assert.equal(resolverDestinoPCerebro('Desktop/prueba',{desktop:'C:\\Users\\Nico\\OneDrive\\Desktop'}),'C:\\Users\\Nico\\OneDrive\\Desktop\\prueba'));
await caso('Escritorio desconocido falla',()=>assert.throws(()=>resolverDestinoPCerebro('Desktop/prueba',{})));
await caso('No se usa relativo como escritorio',()=>assert.throws(()=>resolverDestinoPCerebro('prueba',{})));
await caso('No permite escape del escritorio',()=>assert.throws(()=>resolverDestinoPCerebro('Desktop/../../fuera',{desktop:'C:\\Users\\Nico\\Desktop'})));
await caso('Tres resultados iguales paran',()=>{const v=new VerificacionPCerebro();v.resultado('read_file',{a:1,b:2},'x');v.resultado('read_file',{b:2,a:1},'x');assert.throws(()=>v.resultado('read_file',{a:1,b:2},'x'));});
await caso('Resultado cambiado permite seguir',()=>{const v=new VerificacionPCerebro();for(let i=0;i<10;i++)v.resultado('read_file',{},String(i));});
await caso('Texto repetido para',()=>{const v=new VerificacionPCerebro();const s='No puedo completar la tarea porque no acepta la evidencia de read_file.';v.texto(s);v.texto(s);assert.throws(()=>v.texto(s));});
await caso('Tope absoluto no se extiende',()=>{const v=new VerificacionPCerebro(2);v.paso();v.paso();assert.throws(()=>v.paso());});
await caso('1261 es longitud, no red',()=>assert.equal(esRechazoLongitudPCerebro('{"code":"1261","message":"Prompt exceeds max length"}'),true));
await caso('Presupuesto cuenta herramientas',()=>assert.throws(()=>comprobarPresupuestoPCerebro({messages:[{content:'hola'}],tools:[{description:'x'.repeat(40000)}]},24000)));
await caso('Presupuesto no muta mensajes',()=>{const b={messages:[{content:'hola'}],max_tokens:512};const antes=JSON.stringify(b);comprobarPresupuestoPCerebro(b);assert.equal(JSON.stringify(b),antes);});
await caso('Instalación no finge validación Windows',()=>assert.equal(CATALOGO_PCEREBRO.find(r=>r.id==='instalar-programa')?.activa,false));
await caso('Recetas con verificaciones y límites',()=>{for(const r of CATALOGO_PCEREBRO){assert.ok(r.maxPasos>0&&r.maxReintentos<=1);assert.ok(r.pasos.every(p=>p.verificar&&p.plazoMs>0));}});
await caso('Embedding solo textos de catálogo y consulta',async()=>{let textos:string[]=[];const r=await buscarRecetasPCerebro('instala git',async t=>{textos=t;return t.map(()=>[1,0]);});assert.equal(textos.length,CATALOGO_PCEREBRO.length+1);assert.ok(r.every(x=>!('ejecutado' in x)));});
await caso('Secreto no llama embedder',async()=>{let n=0;await buscarRecetasPCerebro('api_key: secreto',async()=>{n++;return [];});assert.equal(n,0);});
await caso('Chat local conserva residencia explicita',async()=>{let b:any;const f=crearFetchOllama('http://127.0.0.1:11434','',(async(_u:any,i:any)=>{b=JSON.parse(i.body);return new Response('{}');}) as typeof fetch);await f('http://127.0.0.1:11434/api/chat',{body:JSON.stringify({model:'modelo:1b',keep_alive:0,options:{num_ctx:8192}})});assert.equal(b.keep_alive,0);assert.equal(b.options.num_ctx,8192);});
await caso('Ajustes UI llegan sin valores paralelos',()=>{const p=prepararChatLocal({model:'modelo:1b',prompt:'hola',ollamaOptions:{num_ctx:8192,num_thread:4,num_predict:777,top_p:0.8}});assert.equal(p.options.num_ctx,8192);assert.equal(p.options.num_thread,4);assert.equal(p.options.num_predict,777);assert.equal(p.options.top_p,0.8);});
await caso('Ajuste UI inválido no se sustituye en silencio',()=>{assert.throws(()=>prepararChatLocal({model:'modelo',prompt:'hola',ollamaOptions:{num_thread:0}}));});
await caso('Embedding residente en endpoint canónico y alias',async()=>{for(const alias of [false,true]){let visto:any;await embedCerebroLocal(['receta'],undefined,{baseUrl:'http://localhost:11434',modelo:'embed',keepAliveMs:120000,residentePCerebro:true,fetchImpl:(async(u:any,i:any)=>{if(alias&&String(u).endsWith('/api/embed'))return new Response('{}',{status:404});visto=JSON.parse(i.body);return new Response(JSON.stringify({embeddings:[[1,0]]}));}) as typeof fetch});assert.equal(visto.keep_alive,-1);}});
await caso('Autenticación cloud no altera residencia del proveedor',async()=>{let visto:any;const f=crearFetchOllama('https://ollama.com','clave',(async(_u:any,i:any)=>{visto=JSON.parse(i.body);return new Response('{}');}) as typeof fetch);await f('https://ollama.com/api/chat',{body:JSON.stringify({keep_alive:'5m'})});assert.equal(visto.keep_alive,'5m');});
await caso('Catálogo, búsqueda y diagnóstico reales no ejecutan recetas',async()=>{
 const a=express();a.use(express.json());let embeds=0;registrarRutasPCerebro(a,r=>r.headers['x-test']==='si',{embed:async textos=>{embeds++;return textos.map(()=>[1,0]);}},'http://127.0.0.1:1');
 const sv=a.listen(0,'127.0.0.1');await new Promise<void>(r=>sv.once('listening',r));const base='http://127.0.0.1:'+(sv.address() as any).port;
 try{
  assert.equal((await fetch(base+'/api/pcerebro/catalogo')).status,401);
  const cat:any=await (await fetch(base+'/api/pcerebro/catalogo',{headers:{'x-test':'si'}})).json();assert.equal(cat.recetas.length,CATALOGO_PCEREBRO.length);
  const post=(consulta:string)=>fetch(base+'/api/pcerebro/recetas/buscar',{method:'POST',headers:{'x-test':'si','Content-Type':'application/json'},body:JSON.stringify({consulta})});
  assert.equal((await post('')).status,400);assert.equal((await post('x'.repeat(401))).status,400);assert.equal(embeds,0);
  const privado:any=await (await post('password: secreto')).json();assert.deepEqual(privado.candidatas,[]);assert.equal(embeds,0);
  const d:any=await (await post('crear archivo')).json();assert.equal(d.ejecutado,false);assert.equal(embeds,1);
  const diag=await fetch(base+'/api/pcerebro/residencia',{headers:{'x-test':'si'}});assert.equal(diag.status,503);assert.equal((await diag.json() as any).medido,false);
 }finally{await new Promise<void>(r=>sv.close(()=>r()));}
});
const tmp=path.join(raiz,'.tmp-pcerebro-tests');fs.mkdirSync(tmp,{recursive:true});
// Turno autorizado sólo para el puente simulado: la guardia real no se modifica.
const turnoSimulado = (): NonNullable<ReturnType<typeof turnoPCerebro>> => ({
  estado: { modo: 'agente', pc: true, generacion: 0, controles: new Set<AbortController>() },
  generacion: 0, control: new AbortController(), id: 'prueba_pcerebro1050',
  modelo: 'modelo-simulado', proveedor: 'ollama', hilo: 'prueba', raiz: tmp,
});
await caso('Sin turno no ejecuta ni toca el puente', async () => {
  let llamadas = 0;
  const r = await ejecutarPCerebro('crea un archivo vacío en el escritorio llamado prueba',
    {sendTaskEvent:()=>{},sendChunk:()=>{},sendDone:()=>{}},
    async () => { llamadas++; return {ok:true}; }, tmp);
  assert.equal(r, false); assert.equal(llamadas, 0);
});
await caso('Ejecución simulada vacío + registro antes + Mesa',async()=>{
  const llamadas:string[]=[];const chunks:string[]=[];
  const r=await conTurnoPCerebro(turnoSimulado(), () => ejecutarPCerebro('crea un archivo vacío en el escritorio llamado prueba',{sendTaskEvent:()=>{},sendChunk:s=>chunks.push(s),sendDone:s=>assert.equal(s,'PCerebro')},async(url)=>{llamadas.push(url);if(url==='/api/pc/info')return {ok:true,desktop:'/tmp/Desktop'};if(url==='/api/fs/list')return {ok:true,entries:[]};if(url==='/api/fs/write'){assert.ok(fs.existsSync(path.join(tmp,'.cerebro-db','pcerebro','acciones.jsonl')));return {ok:true};}return {ok:true,content:''};},tmp));
  assert.equal(r,true);assert.ok(chunks.join('').includes('verificado'));// La vía directa comprueba primero capacidades y luego disponibilidad/destino.
  assert.deepEqual(llamadas,['/api/pc/info','/api/pc/info','/api/fs/list','/api/fs/write','/api/fs/read']);
  const reg=fs.readFileSync(path.join(tmp,'.cerebro-db','pcerebro','acciones.jsonl'),'utf8');assert.ok(reg.includes('"ejecutor":"PCerebro"'));assert.ok(reg.includes('"estado":"completada"'));
});
await caso('No sobrescribe destino existente',async()=>{let escritos=0;let listados=0;await conTurnoPCerebro(turnoSimulado(), () => ejecutarPCerebro('crea un archivo vacío en el escritorio llamado prueba',{sendTaskEvent:()=>{},sendChunk:()=>{},sendDone:()=>{}},async u=>{if(u==='/api/pc/info')return {ok:true,desktop:'/tmp/Desktop'};if(u==='/api/fs/list'){listados++;return {ok:true,entries:['prueba']};}escritos++;return {ok:true};},tmp));assert.equal(listados,1);assert.equal(escritos,0);});
const app=express();app.use(express.json());registrarControlPCerebro(app,()=>true);
let admitirLive:()=>void=()=>{};let liberarLive:()=>void=()=>{};
app.post('/api/ai/stream',async(_req,res)=>{const antes=motivoBloqueoPCerebro(true);if(_req.body.esperar){admitirLive();await new Promise<void>(r=>{liberarLive=r;});}res.json({antes,despues:motivoBloqueoPCerebro(true),modelo:turnoPCerebro()?.modelo});});
const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',()=>r()));const puerto=(server.address() as any).port;
const post=(ruta:string,b:any)=>fetch('http://127.0.0.1:'+puerto+ruta,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
try{
 await caso('Cloud sin autorización externa se bloquea también en Chat',async()=>{const r=await post('/api/ai/stream',{controlId:'control_chat',perfilEjecucion:'chat',pcMode:false,model:'glm-4.5-flash',provider:'zai'});const d:any=await r.json();assert.match(d.antes,/Acceso PC OFF: acceso externo no autorizado/i);});
 await caso('Agente PC OFF bloquea PC',async()=>{const r=await post('/api/ai/stream',{controlId:'control_off',perfilEjecucion:'agente',pcMode:false,model:'1b'});assert.match((await r.json() as any).antes,/acceso externo no autorizado/);});
 await caso('Agente PC ON permite con controles',async()=>{const r=await post('/api/ai/stream',{controlId:'control_on',perfilEjecucion:'agente',pcMode:true,model:'1b'});assert.equal((await r.json() as any).antes,null);});
 await caso('OFF en vivo cancela siguiente paso',async()=>{const admitido=new Promise<void>(r=>{admitirLive=r;});const p=post('/api/ai/stream',{controlId:'control_live',perfilEjecucion:'agente',pcMode:true,esperar:true});await admitido;await post('/api/pcerebro/control',{controlId:'control_live',modo:'agente',pc:false});liberarLive();const d:any=await (await p).json();assert.match(d.despues,/cancelado/);});
 await caso('Petición vieja no reactiva permisos',async()=>{const r=await post('/api/ai/stream',{controlId:'control_live',perfilEjecucion:'agente',pcMode:true});assert.equal(r.status,409);});
 await caso('Control de otra ventana no interfiere',async()=>{const r=await post('/api/ai/stream',{controlId:'control_on',perfilEjecucion:'agente',pcMode:true});assert.equal((await r.json() as any).antes,null);});
}finally{await new Promise<void>(r=>server.close(()=>r()));fs.rmSync(tmp,{recursive:true,force:true});}
console.log(`RESULTADO: ${pasan} comprobaciones correctas, ${fallan} fallos`);if(fallan)process.exitCode=1;
