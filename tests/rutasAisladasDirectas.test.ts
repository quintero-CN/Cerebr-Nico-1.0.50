import { esSaludoSinObra } from '../src/engine/saludoSinObra';
import {nombreProyectoSolicitado} from '../src/engine/destinoEntregaR6';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import express from 'express';
import {transform} from 'esbuild';
import {abrirProyecto,adoptarRutaExistente,leerRegistro,obraAbierta,cerrarProyecto} from '../server/proyectoRegistro';
import {leerRutaVinculada} from '../server/routers/carpetaProyecto';
import {registrarRutasProyecto} from '../server/routers/rutasProyecto';
import {registrarControlPCerebro,turnoPCerebro,conTurnoPCerebro,motivoBloqueoPCerebro,esHerramientaInternaDirecta,esPedidoAccionNativo} from '../server/pcerebroControl';
import {prepararChatLocal} from '../server/perfilLocal';
import {resetearRutas} from '../scripts/resetear-rutas.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const temp=path.join(root,'temp');fs.mkdirSync(temp,{recursive:true});const tmp=fs.mkdtempSync(path.join(temp,'aislamiento-'));
const datos=path.join(tmp,'datos'),ide=path.join(tmp,'ide');fs.mkdirSync(ide);fs.mkdirSync(path.join(datos,'.cerebro-db'),{recursive:true});
const anterior=path.join(datos,'RACER-3D');fs.mkdirSync(anterior);fs.writeFileSync(path.join(anterior,'conservar.txt'),'ORIGINAL');
const deps={raizDatos:datos,instalacion:ide,autorizado:(r:any)=>r.headers['x-test']==='si'};
let bien=0,mal=0;const caso=async(n:string,f:()=>any)=>{try{await f();bien++;console.log('PASS '+n);}catch(e:any){mal++;console.error('FALLO '+n+': '+e.stack);}};
const reg={version:2,abierto:{nombre:'RACER-3D',ruta:anterior,abiertoEn:1,origen:'existente',sembrado:[]},proyectos:[],actualizadoEn:1};
fs.writeFileSync(path.join(datos,'.cerebro-db','proyecto-abierto.json'),JSON.stringify(reg));fs.writeFileSync(path.join(datos,'.cerebro-db','carpeta-vinculada.json'),JSON.stringify({ruta:anterior}));
const antes=fs.readFileSync(path.join(datos,'.cerebro-db','proyecto-abierto.json'),'utf8');
const app=express();app.use(express.json());registrarRutasProyecto(app,deps);registrarControlPCerebro(app,deps.autorizado,()=>obraAbierta(deps));
app.post('/api/ai/stream',(_r,res)=>res.json({raiz:turnoPCerebro()?.raiz,historia:turnoPCerebro()?.historia}));
const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));const url='http://127.0.0.1:'+(server.address() as any).port;
const pedir=async(p:string,b:any={},autor=true)=>fetch(url+p,{method:'POST',headers:{'content-type':'application/json',...(autor?{'x-test':'si'}:{})},body:JSON.stringify(b)});
try {
 await caso('arranque no hereda registro ni pin RACER-3D',()=>{assert.equal(obraAbierta(deps),null);assert.equal(leerRutaVinculada(datos),null);assert.equal(fs.readFileSync(path.join(datos,'.cerebro-db','proyecto-abierto.json'),'utf8'),antes);});
 await caso('apertura explícita en memoria, sin alterar archivos legacy',()=>{assert(abrirProyecto(deps,'actual').ok);assert(obraAbierta(deps)?.endsWith('/actual'));assert.equal(leerRutaVinculada(datos),obraAbierta(deps));assert.equal(fs.readFileSync(path.join(datos,'.cerebro-db','proyecto-abierto.json'),'utf8'),antes);});
 await caso('otro proceso no carga la raíz abierta del anterior',()=>{const salida=spawnSync(process.execPath,['--import','tsx','-e',`import {obraAbierta} from './server/proyectoRegistro.ts'; console.log(JSON.stringify(obraAbierta(${JSON.stringify(deps)})));`],{cwd:root,encoding:'utf8'});assert.equal(salida.status,0,salida.stderr);assert.equal(salida.stdout.trim(),'null');});
 await caso('turno nuevo sin raíz explícita no hereda obra global; historia se conserva',async()=>{const r=await pedir('/api/ai/stream',{controlId:'aislado_hilo1',perfilEjecucion:'chat',pcMode:false,history:[{role:'user',content:'datos de esta sesión'}]});const d:any=await r.json();assert.equal(d.raiz,null);assert.equal(d.historia[0].content,'datos de esta sesión');});
 await caso('raíz explícita coincidente autorizada, antigua no se acepta',async()=>{for(const raizProyecto of [obraAbierta(deps),anterior]){const r=await pedir('/api/ai/stream',{controlId:'aislado_hilo2',perfilEjecucion:'agente',pcMode:false,raizProyecto});const d:any=await r.json();assert.equal(d.raiz,raizProyecto===anterior?null:obraAbierta(deps));}});
 await caso('reset HTTP exige autorización, conserva obra',async()=>{assert.equal((await pedir('/api/rutas/resetear',{},false)).status,401);assert(obraAbierta(deps));const r=await pedir('/api/rutas/resetear');assert(r.ok);assert.equal(obraAbierta(deps),null);assert.equal(leerRutaVinculada(datos),null);assert.equal(fs.readFileSync(path.join(anterior,'conservar.txt'),'utf8'),'ORIGINAL');});
 await caso('adoptar y cerrar no revive pin',()=>{assert(adoptarRutaExistente(deps,anterior).ok);assert(cerrarProyecto(deps).ok);assert.equal(obraAbierta(deps),null);assert.equal(leerRutaVinculada(datos),null);});
 const control=new AbortController();const t:any={estado:{modo:'chat',pc:false,generacion:1,controles:new Set()},generacion:1,control,id:'test',modelo:'x',proveedor:'ollama',hilo:'actual',raiz:null};
 await caso('internos directos en Chat/PC OFF; externos y shell siguen bloqueados',()=>conTurnoPCerebro(t,()=>{for(const n of ['write_file','read_file','list_files','set_plan','update_task','convertir_formato'])assert.equal(motivoBloqueoPCerebro(false,esHerramientaInternaDirecta(n)),null);for(const n of ['pc_write_file','fs_write','run_command','pc_exec','pc_delete']){assert(!esHerramientaInternaDirecta(n));assert(motivoBloqueoPCerebro(/^pc_|^fs_/.test(n),false));}}));
 await caso('cancelación bloquea también internos',()=>{control.abort();conTurnoPCerebro(t,()=>assert.match(motivoBloqueoPCerebro(false,true)!,/cancelado/i));});
 await caso('historial largo: se descarta lo viejo y se declara; lo que entra no se mutila',()=>{const history=Array.from({length:100},(_,i)=>({role:'user',content:`${i}:`+'ñ'.repeat(500)}));const p=prepararChatLocal({model:'x',prompt:'actual',history});assert.equal(p.messages.at(-1).content,'actual');assert(p.messages.length>=2,'queda al menos un turno previo');assert(!p.messages.some((m:any)=>String(m.content).includes('[…recortado')),'lo que entra, entra entero: R15 recorta por presupuesto, no por mensaje');assert.deepEqual(p.messages.slice(1,-1),history.slice(-(p.messages.length-2)));});
 await caso('adjuntos extraídos y editor viajan en Chat sin escritura de disco',()=>{const p=prepararChatLocal({model:'x',prompt:'analiza',attachments:[{name:'doc',extractedText:'TEXTO_ADJUNTO'}],openFiles:[{name:'obra.ts',content:'CODIGO_EDITOR'}]});assert(JSON.stringify(p).includes('TEXTO_ADJUNTO'));assert(JSON.stringify(p).includes('CODIGO_EDITOR'));assert.throws(()=>prepararChatLocal({model:'x',prompt:'a',attachments:[{name:'imagen',base64Data:'binario'}]}),/sin texto extraído/);});
 await caso('hola y preguntas conversacionales no se convierten en acciones PC',()=>{for(const p of ['hola','buenas','¿cómo estás?','gracias','qué significa esto']) assert.equal(esPedidoAccionNativo(p),false);assert(esPedidoAccionNativo('lee index.html'));assert(!esPedidoAccionNativo('sigue'));assert(esPedidoAccionNativo('sigue',[{role:'user',content:'lee index.html'}]));});
 await caso('reset offline solo dos registros, copia verificada, sin borrar KB ni obras',()=>{const kb=path.join(datos,'.cerebro-db','kb.json');fs.writeFileSync(kb,'KB_CONSERVADA');const sim=resetearRutas(datos);assert(sim.simulacion);assert.equal(sim.archivos.length,2);const r=resetearRutas(datos,{confirmar:true});assert.equal(r.archivos.length,2);assert.equal(fs.readFileSync(path.join(r.respaldo!,'proyecto-abierto.json'),'utf8'),antes);assert.equal(fs.readFileSync(kb,'utf8'),'KB_CONSERVADA');assert.equal(fs.readFileSync(path.join(anterior,'conservar.txt'),'utf8'),'ORIGINAL');assert(!fs.existsSync(path.join(datos,'.cerebro-db','carpeta-vinculada.json')));});
 const fuente=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');
 await caso('nuevo chat espera reset antes de crear obra y limpia refs de raíz',()=>{assert(fuente.includes('const preparacion = reset.then(()=>limpiarSandboxParaNuevaTarea());'));assert(fuente.includes('raizTrabajoRef.current=null; raizEditorObraRef.current=null;'));assert(fuente.includes("fetch('/api/rutas/resetear'"));assert(fuente.includes('preparacionTrabajoRef.current=reset;'));});
 await caso('editor recibe vallas y conversor aunque sea Chat',()=>{assert(fuente.includes('const codeBlocks = extractCodeBlocksFromMessage(finalText);'));assert(fuente.includes('if (!bloqueoPCerebroRef.current) void aplicarOrdenesDelChat(finalText);'));});
 // Ejecutar la función real de admisión, no sólo buscar cadenas en el código.
 const inicioAdmision=fuente.indexOf('  handleSendMessageWithRAGRef.current = async');
 const finAdmision=fuente.indexOf('\n  /** Lanzar ocupado',inicioAdmision);
 const funcionAdmision=fuente.slice(inicioAdmision,finAdmision).trim().replace(/^handleSendMessageWithRAGRef\.current = /,'').replace(/;$/,'');
 const codigoAdmision=(await transform('const admitir = '+funcionAdmision+';', {loader:'ts'})).code;
 const ejecutarAdmision=async(perfil:string,pc:boolean,fallaObra=false,texto="hola")=>{
  const estado={consultas:0,envios:0,cola:[] as any[],logs:[] as string[],despachos:0};
  const pausa={current:false}; const streaming={current:false}; const preparing={current:false};
  const valores:any={
   bloqueoPCerebroRef:{current:false},resolverPedidoDirectoR17:()=>null,isStreamingRef:streaming,preparingSendRef:preparing,despachoColaRef:{current:false},
   setMessageQueue:(f:any)=>{estado.cola=f(estado.cola);},
   setIsStreaming:(v:boolean)=>{streaming.current=v;},perfilLocal:perfil,pcMode:pc,
   esSaludoSinObra,parseQuickAction:()=>null,asegurarTrabajoActual:async()=>{estado.consultas++;if(fallaObra)throw new Error('No hay proyecto abierto.');return '/obra-confirmada';},
   currentModelRef:{current:'modelo-local'},slmInfoRef:{current:{}},provider:'ollama',
   esCerebroAuto:()=>false,enviarTurnoAlEnjambre:async()=>{},relevoContinuacionRef:{current:null},
   relevoTurnoRef:{current:null},relevoPrefido:()=>false,getRecommendedEvolutionLessons:()=>[],
   buildSLMSystemPromptAddon:()=>'',directrizModo:()=>'',proSettings:{},
   raizTrabajoRef:{current:null},carpetaVinculadaRef:{current:{ruta:'/ANTERIOR'}},
   executeSendMessage:async()=>{estado.envios++;streaming.current=false;},messagesRef:{current:[]},
   colaPausadaRef:pausa,textoSeguro:(x:string)=>x,
   setTerminalLogs:(f:any)=>{estado.logs=f(estado.logs);},
   desencolarSiguiente:()=>{if(!pausa.current)estado.despachos++;},
  };
  const admitir=new Function(...Object.keys(valores),codigoAdmision+';return admitir;')(...Object.values(valores));
  await admitir(texto,[]);return {...estado,pausada:pausa.current,preparando:preparing.current};
 };
 for(const pc of [false,true]) {
  await caso('admisión real Chat/PC '+(pc?'ON':'OFF')+' sin obra envía hola sin consultar disco',async()=>{
   const r=await ejecutarAdmision('chat',pc,true);assert.equal(r.consultas,0);assert.equal(r.envios,1);assert.equal(r.cola.length,0);assert.equal(r.preparando,false);
  });
 }
 await caso('admisión real Agente conserva exigencia de obra y explica causa sin desencolar',async()=>{
  const r=await ejecutarAdmision('agente',false,true,'crea un archivo');assert.equal(r.consultas,1);assert.equal(r.envios,0);assert.equal(r.cola.length,1);assert.match(r.cola[0].errorFondo,/No hay proyecto abierto/);assert(r.pausada);assert.equal(r.despachos,0);
 });
 await caso('admisión real Agente con obra confirmada continúa',async()=>{
  const r=await ejecutarAdmision('agente',false,false,'crea un archivo');assert.equal(r.consultas,1);assert.equal(r.envios,1);assert.equal(r.cola.length,0);
 });
 await caso('admisión real Agente envía saludo sin obra y no retiene el mensaje',async()=>{
  const r=await ejecutarAdmision('agente',false,true);assert.equal(r.consultas,0);assert.equal(r.envios,1);assert.equal(r.cola.length,0);assert(!r.pausada);
 });
 await caso('payload no toma autorización de una ruta escrita en conversación ni pin anterior',()=>{
  const linea=fuente.split('\n').find(l=>l.includes('raizProyecto: raizTrabajoRef.current'))!;
  assert(linea.includes('raizTrabajoRef.current || ""'));assert(!linea.includes('carpetaVinculadaRef'));assert(!linea.includes('.exec('));
  assert(fuente.includes('const canal = raizTrabajoRef.current ? {ruta:raizTrabajoRef.current} : null;'));
 });
 await caso('raíz de datos no puede adoptarse como proyecto',()=>{const r=adoptarRutaExistente(deps,datos);assert.equal(r.ok,false);assert.match(r.motivo,/no es una obra/);});
 await caso('HTML completo de la sesión se entrega al editor y no se devuelve código en chat',async()=>{
   const {extractCodeBlocksFromMessage,textoVisibleSinCodigo}=await import('../src/utils/codeParser');
   const html='```html\n<!doctype html><html><body>PRUEBA</body></html>\n```';
   const bloques=extractCodeBlocksFromMessage(html);assert.equal(bloques.length,1);assert.equal(bloques[0].filePath,'index.html');assert(bloques[0].content.includes('PRUEBA'));assert(!textoVisibleSinCodigo(html).includes('<html>'));
   assert.equal(extractCodeBlocksFromMessage('```html\n<div>ejemplo incompleto</div>\n```').length,0);
 });
 await caso('crear carpeta al entregar no borra buffers ni afirma escribir antes del sync',()=>{
   const a=fuente.indexOf('const asegurarCarpetaParaEntrega'),b=fuente.indexOf('const desvincularRutasDeSesion',a);const f=fuente.slice(a,b);
   assert(f.includes('nuevoUnico:true'));assert(f.includes('!d.ok || !d.ruta'));assert(!f.includes('setWorkspaceFiles([])'));assert(fuente.includes('asegurarCarpetaParaEntrega(codeBlocks[0].filePath, entregaControl).then(() => syncToDisk(false, true))'));
 });
 await caso('no se aplana ni borra la raíz de datos y exec no responde después de timeout',()=>{
  const server=fs.readFileSync(path.join(root,'server.ts'),'utf8');assert(server.includes('Aplanado a la raíz de datos deshabilitado'));assert(server.includes('Borrado global deshabilitado'));assert(server.includes('let workDir = resolveSafePath(cwd ? String(cwd) : ".")'));assert(server.includes('if (!puedeContestar(res)) return; return res.json({ ...result'));
 });
 await caso('función real de entrega crea carpeta nombrada y conserva editor sin vaciarlo',async()=>{
  const a=fuente.indexOf('  const asegurarCarpetaParaEntrega ='),b=fuente.indexOf('  const desvincularRutasDeSesion',a);
  const code=(await transform(fuente.slice(a,b),{loader:'ts'})).code;let enviado:any;const ruta={current:null as string|null},editor={current:null as string|null};
  const vals:any={nombreProyectoSolicitado,messagesRef:{current:[{role:'user',id:'sesion-actual'}]},preparacionTrabajoRef:{current:null},controlPCerebroRef:{current:'actual'},raizTrabajoRef:ruta,errorPreparacionTrabajoRef:{current:null},nombreTrabajoNuevo:'trabajo-nuevo',fetch:async(_u:any,i:any)=>{enviado=JSON.parse(i.body);return {ok:true,json:async()=>({ok:true,ruta:path.join(datos,'proyecto-index-UNICO')})};},raizEditorObraRef:editor,editorRecuperadoSinRaizRef:{current:true},setEstadoTrabajo:()=>{},setTerminalLogs:()=>{},asegurarTrabajoActual:()=>assert.fail('sin obra no consulta estado anterior')};
  const f=new Function(...Object.keys(vals),code+';return asegurarCarpetaParaEntrega;')(...Object.values(vals));await f('index.html','actual');assert.equal(enviado.nombre,'proyecto-index');assert.equal(enviado.nuevoUnico,true);assert.equal(ruta.current,editor.current);assert(ruta.current?.includes('proyecto-index-UNICO'));
 });
 await caso('una afirmación del modelo no se transforma en creación confirmada',async()=>{const {textoVisibleSinCodigo}=await import('../src/utils/codeParser');assert.match(textoVisibleSinCodigo('He creado la estructura completa para ti.'),/no confirma creación/);});
 await caso('resolución real rechaza raíz de datos incluso confirmada y sin persistencia',async()=>{
   const server=fs.readFileSync(path.join(root,'server.ts'),'utf8'),a=server.indexOf('function resolveSafePath(relPath: string)'),b=server.indexOf('\n}',a)+2;
   const code=(await transform(server.slice(a,b),{loader:'ts'})).code;
   const f=new Function('turnoPCerebro','otraObraAbierta','resolverRutaDeObra','PROJECT_ROOT','leerRutaVinculada','raizDeObraEnCurso','path','fs',code+';return resolveSafePath;')(()=>({raiz:datos}),()=>datos,()=>assert.fail('no caer a fallback'),datos,()=>datos,()=>datos,path,fs);
   assert.throws(()=>f('index.html'),/no se permiten archivos sueltos/);assert(!fs.existsSync(path.join(datos,'index.html')));
 });
 await caso('función real de resolución rechaza raíces ausentes antes de fallback viejo',async()=>{const s=fs.readFileSync(path.join(root,'server.ts'),'utf8');const start=s.indexOf('function resolveSafePath(relPath: string)');const end=s.indexOf('\n}',start)+2;const code=(await transform(s.slice(start,end),{loader:'ts'})).code;let fallback=false;const f=new Function('turnoPCerebro','otraObraAbierta','resolverRutaDeObra','PROJECT_ROOT','leerRutaVinculada','raizDeObraEnCurso','path','fs',code+';return resolveSafePath;')(()=>({raiz:null}),()=>anterior,()=>{fallback=true;return {abs:anterior};},datos,()=>anterior,()=>anterior,path,fs);assert.throws(()=>f('index.html'),/No hay raíz confirmada/);assert(!fallback);});
} finally {await new Promise<void>(r=>server.close(()=>r()));fs.rmSync(tmp,{recursive:true,force:true});}
console.log(`RUTAS AISLADAS DIRECTAS: ${bien} correctas · ${mal} fallidas`);process.exitCode=mal?1:0;
