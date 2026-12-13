import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {transformSync} from 'esbuild';
import {fuentesBrowser} from '../server/entradasBrowser';
import {errorTranscriptTools} from '../server/transcriptTools';
import {elegirViaPreview,fuentesATranspilar} from '../src/engine/viaRapidaPreview';
import {ejecutarCicloHerramientasOpenAICompat} from '../server/cicloOpenAICompat';
import {textoVisibleSinCodigo} from '../src/utils/codeParser';
import {HighPerformanceAIStreamer} from '../src/utils/engine';
import {conTurnoPCerebro} from '../server/pcerebroControl';
const base={tieneIndexHtml:true,tienePackageJson:true,tieneNodeModules:false,tieneConfigPropia:false,frameworkConServidor:false};
const ac=(ids:string[])=>({role:'assistant',content:'',tool_calls:ids.map(id=>({id,type:'function',function:{name:'update_task',arguments:'{}'}}))});
const tr=(id:string)=>({role:'tool',tool_call_id:id,content:'{"ok":false}'});
const respuesta=(delta:any,finish='stop')=>new Response('data: '+JSON.stringify({choices:[{delta,finish_reason:finish}]})+'\n\ndata: [DONE]\n\n');
const turno=()=>({estado:{modo:'agente' as const,pc:true,generacion:0,controles:new Set<AbortController>()},generacion:0,control:new AbortController(),id:'r53',modelo:'simulado',proveedor:'deepseek',hilo:'r53',raiz:null});
const contexto=()=>({isAborted:()=>false,sendChunk:()=>{},sendTaskEvent:()=>{},marcarIncompleto:()=>{}} as any);

test('defecto sembrado: herramientas .mjs provocaban compilación; HTML inline real solo necesita servir estático',()=>{
 const f=JSON.parse(fs.readFileSync('tests/fixtures/browserR53.json','utf8'));
 assert(f['index.html'].includes('type="module"'));
 const fuentes=fuentesBrowser(f['index.html'],r=>f[r]??null);
 assert.deepEqual(fuentes,[]);
 assert.equal(elegirViaPreview({...base,fuentes}).via,'estatico-directo');
 assert.equal(elegirViaPreview({...base,fuentes:fuentesATranspilar(['Tools/validar.mjs','Web/test/juego.test.mjs'])}).via,'estatico-compilado','control: reproduce la clasificación defectuosa anterior');
});
test('mjs de navegador es nativo; tsx alcanzable sí necesita compilar',()=>{
 const f:any={'web/main.mjs':'import "./lib.mjs";','web/lib.mjs':'export const a=1;'};
 assert.deepEqual(fuentesBrowser('<script type="module" src="./web/main.mjs"></script>',r=>f[r]??null),[]);
 f['web/lib.mjs']='import "./widget.tsx";';f['web/widget.tsx']='export const a=<div/>;';
 assert.deepEqual(fuentesBrowser('<script src="./web/main.mjs"></script>',r=>f[r]??null),['web/widget.tsx']);
});
test('importe desnudo sin importmap necesita compilación; con importmap no se cambia la obra',()=>{
 const f:any={'a.js':'import React from "react";'};
 assert.deepEqual(fuentesBrowser('<script type="module" src="./a.js"></script>',r=>f[r]??null),['a.js']);
 assert.deepEqual(fuentesBrowser('<script type="importmap">{"imports":{"react":"/vendor/react.js"}}</script><script type="module" src="./a.js"></script>',r=>f[r]??null),[]);
 assert.equal(elegirViaPreview({...base,fuentes:[],frameworkConServidor:true}).via,'npm-dev');
});
test('ciclos del grafo acotados, declaraciones y comentarios HTML no fabrican una entrada TSX',()=>{
 const f:any={'a.mjs':'import "./b.mjs";','b.mjs':'import "./a.mjs";'};
 assert.deepEqual(fuentesBrowser('<!-- <script src="./falso.tsx"></script> --><script src="./a.mjs"></script>',r=>f[r]??null),[]);
});
test('transcript estricto: todos los resultados contiguos; rechazo de huérfano, faltante y duplicado',()=>{
 assert.equal(errorTranscriptTools([ac(['a','b']),tr('a'),tr('b'),{role:'user',content:'aviso'}]),null);
 assert.match(errorTranscriptTools([ac(['a','b']),tr('a'),{role:'user',content:'aviso'},tr('b')])||'',/Faltan respuestas contiguas/);
 assert(errorTranscriptTools([tr('a')]));assert(errorTranscriptTools([ac(['a']),tr('a'),tr('a')]));
 assert(errorTranscriptTools([ac(['a','a'])]));assert(errorTranscriptTools([ac(['a'])]));
});
test('ciclo nativo real: tercer fallo dentro de lote de 4 no inserta user antes de la cuarta respuesta',async()=>{
 let solicitudes=0,acciones=0;
 const r=await conTurnoPCerebro(turno(),()=>ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'simulado'},mensajes:[{role:'user',content:'Revisá en modo solo lectura y terminá con el informe.'}],herramientas:[{type:'function',function:{name:'update_task',parameters:{type:'object',properties:{}}}}],ctx:contexto(),doFetch:async b=>{
  solicitudes++;assert.equal(errorTranscriptTools(b.messages),null);
  if(solicitudes===1)return respuesta({content:'Conservo el informe parcial.',tool_calls:Array.from({length:4},(_,index)=>({index,id:'c'+index,type:'function',function:{name:'update_task',arguments:JSON.stringify({task_id:String(index),status:'completed'})}}))},'tool_calls');
  const idx=b.messages.findIndex((m:any)=>m.tool_calls);assert.deepEqual(b.messages.slice(idx+1,idx+5).map((m:any)=>m.role),['tool','tool','tool','tool']);
  return respuesta({content:'Informe cerrado: las acciones fallaron y no se declaran completadas.'});
 },ejecutarHerramienta:async()=>{acciones++;return '{"ok":false,"error":"No se completa: falta evidencia"}';}}));
 assert.equal(r.ok,true,r.failReason);assert.equal(acciones,4);assert.equal(solicitudes,2);
});
test('historial inicial inválido se denuncia localmente sin enviar ni ejecutar herramientas',async()=>{
 let envios=0,acciones=0;
 const r=await conTurnoPCerebro(turno(),()=>ejecutarCicloHerramientasOpenAICompat({cuerpoBase:{model:'simulado'},mensajes:[ac(['faltante'])],herramientas:[],ctx:contexto(),doFetch:async()=>{envios++;return respuesta({content:'no'});},ejecutarHerramienta:async()=>{acciones++;return '{}';}}));
 assert.equal(r.ok,false);assert.equal(envios,0);assert.equal(acciones,0);assert.match(r.failReason||'',/Historial de herramientas inválido/);
});
test('el aviso de afirmación no borra original ni diagnóstico ni nota de corte',()=>{
 const original='He creado la carpeta. Pero el puerto no respondió.\n⚠️ [Respuesta incompleta: lo escrito arriba se conserva.]';
 const visible=textoVisibleSinCodigo(original);assert(visible.startsWith(original));assert(visible.includes('registro de acciones'));
});
test('transporte SSE real: texto parcial + error se compromete antes de avisar; el filtro conserva ambos',async()=>{
 const previo=globalThis.fetch;const events:string[]=[];let conservado='';
 try{globalThis.fetch=(async()=>new Response('data: '+JSON.stringify({text:'He creado la carpeta. El proceso falló y no lo doy por bueno.'})+'\n\ndata: '+JSON.stringify({error:'tool_call_id sin respuesta'})+'\n\n')) as any;
 await new HighPerformanceAIStreamer().stream('Revisá',[],[],{provider:'deepseek',model:'simulado',perfilEjecucion:'chat'},{onChunk:()=>{},onDone:(s:string,m:any)=>{events.push('done');conservado=textoVisibleSinCodigo(s);assert(m.incompleto);},onError:()=>events.push('error')});
 assert.deepEqual(events,['done','error']);assert(conservado.includes('He creado la carpeta. El proceso falló'));assert(conservado.includes('Respuesta incompleta'));
 }finally{globalThis.fetch=previo;}
});
test('handler real: dos starts simultáneos no inician dos procesos ni matan el puerto desconocido',async()=>{
 const s=fs.readFileSync('server.ts','utf8');const i=s.indexOf('app.post("/api/sandbox/start"');const a=s.indexOf('  if (!sandboxAuthorized',i);const b=s.indexOf('    // v2.6.2',a);
 assert(a>0&&b>a);let starts=0,kills=0;let liberar:any;const espera=new Promise<void>(r=>liberar=r);
 const codigo=transformSync('let arranqueSandboxEnCurso=false;async function inicio(req,res){'+s.slice(a,b)+'return res.json({ok:true});}finally{arranqueSandboxEnCurso=false;}}return inicio;', {loader:'ts',target:'es2022'}).code;
 const vars:any={sandboxAuthorized:()=>true,otraObraAbierta:()=>null,resolveSafePath:()=>'/obra',path:{resolve:(r:string)=>r},prepararArranque:async()=>{starts++;await espera;return {raiz:'/obra',tienePkg:true,tieneHtml:true,yaCorre:false};},PROJECT_ROOT:'/datos',leerRutaVinculada:()=>null,sandboxVivo:()=>false,pidSandbox:()=>null,raizServidaActual:()=>null,SANDBOX_PORT:3500,execAsync:()=>{},matarProceso:()=>{},olvidarProceso:()=>{},isPortUp:async()=>true,killPortListeners:()=>{kills++;},puertoLibre:async()=>3501,cuerpo409PuertoOcupado:()=>({port:3500})};
 const fn=new Function(...Object.keys(vars),codigo)(...Object.values(vars));const res=()=>({statusCode:200,data:null as any,status(n:number){this.statusCode=n;return this;},json(d:any){this.data=d;return this;}});
 const primero=res(),segundo=res();const p=fn({body:{}},primero);await fn({body:{}},segundo);assert.equal(segundo.statusCode,409);assert.equal(starts,1);liberar();await p;assert.equal(primero.statusCode,409);assert.equal(kills,0);assert.match(primero.data.error,/no se mata/);
 const tercero=res();await fn({body:{}},tercero);assert.equal(starts,2,'la guardia se libera al terminar');assert.equal(kills,0);
});
test('cableado real usa grafo HTML antes de decidir vía; errores npm no continúan el arranque',()=>{
 const s=fs.readFileSync('server.ts','utf8');assert(s.includes('fuentes: hasIndexHtml ? fuentesBrowser('));assert(s.includes('return res.status(422).json({ok:false,online:false,error:"La instalación de dependencias falló'));
 assert(!s.includes('🧟 GUARDA-ZOMBIE v1:'));assert(s.includes('ok: online && vivo,'));
 const app=fs.readFileSync('src/App.tsx','utf8');assert(app.indexOf('El historial de llamadas a herramientas quedó mal formado')<app.indexOf('Revisa la clave de DeepSeek'));
});
