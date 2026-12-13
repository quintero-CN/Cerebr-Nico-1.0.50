import {simular} from './soporteOllama1050';
import assert from 'node:assert/strict';
import express from 'express';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {conHoja,planGuardado,validarPasoHoja,registrarPasoHoja,notaHoja,leerHoja,motivoHoja,registrarHojaRuta} from '../server/hojaRutaPersistente';
import {normalizarRespuestaOllama,ProgresoOllama,requiereRamLocal,herramientasConPlan} from '../server/protocoloOllama';
import {notaContinuidad} from '../server/continuidadPlan';
import {hojaEnCurso,abrirTurnoVivo,cerrarTurnoVivo} from '../src/engine/espejoVivo';
import {transform} from 'esbuild';
let n=0;function ck(s:string,v:unknown){assert(v,s);n++;console.log('  ✓ '+s);}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cn-hoja-'));
const tools=['pc_exec','pc_write_file','pc_read_file','set_plan','update_task'].map(name=>({type:'function',function:{name}}));
const call=(name:string,args:any,ok=true)=>{const err=validarPasoHoja(name,args);if(err)return {ok:false,error:err};registrarPasoHoja(name,args,JSON.stringify({ok}));return {ok};};
try {
 await conHoja(dir,'chat-a','C:/obra',async()=>{
 ck('R21: trabajo sin plan permitido',validarPasoHoja('pc_exec',{command:'node prueba.js'})===null);
 ck('JSON plan vacío rechazado',!!validarPasoHoja('set_plan',{tasks:[]}));
 ck('ID duplicado rechazado',!!validarPasoHoja('set_plan',{tasks:[{id:'a',description:'Leer'},{id:'a',description:'Escribir'}]}));
 ck('modelo registra plan real',call('set_plan',{tasks:[{id:'leer',description:'Leer archivos actuales'},{id:'crear',description:'Crear archivo nuevo'},{id:'test',description:'Verificar sintaxis con prueba'}]}).ok);
 ck('plan tiene tres tareas',planGuardado().length===3);
 ck('completed sin prueba bloqueado',!call('update_task',{task_id:'leer',status:'completed'}).ok);
 ck('tarea desconocida bloqueada',!!validarPasoHoja('update_task',{task_id:'no-existe',status:'completed'}));
 ck('estado no conocido rechazado',!!validarPasoHoja('update_task',{task_id:'leer',status:'magia'}));
 call('update_task',{task_id:'leer',status:'in_progress'});call('pc_read_file',{path:'uno.js'});
 ck('lectura con evidencia cierra tarea',call('update_task',{task_id:'leer',status:'completed',evidencia:'pc_read_file uno.js'}).ok);
 call('update_task',{task_id:'crear',status:'in_progress'});call('pc_exec',{command:'node --check uno.js'});
 ck('un comando de lectura no demuestra archivo creado',!call('update_task',{task_id:'crear',status:'completed',evidencia:'pc_exec'}).ok);
 call('pc_write_file',{path:'nuevo.js'},false);
 ck('escritura fallida no prueba completitud',!call('update_task',{task_id:'crear',status:'completed',evidencia:'pc_write_file nuevo.js'}).ok);
 call('pc_write_file',{path:'nuevo.js'});
 ck('escritura correcta con evidencia cierra tarea',call('update_task',{task_id:'crear',status:'completed',evidencia:'pc_write_file nuevo.js'}).ok);
 call('set_plan',{tasks:[{id:'leer',description:'Leer archivos actuales'},{id:'crear',description:'Crear archivo nuevo'},{id:'extra',description:'Revisar recursos nuevos'}]});
 ck('replan no borra pendiente anterior',planGuardado().some(t=>t.id==='test'));
 ck('replan conserva tarea hecha',planGuardado().find(t=>t.id==='crear')?.status==='done');
 ck('nota da pasos hechos y abiertos',notaHoja()?.includes('[done] crear')&&notaHoja()?.includes('[pending] test'));
 ck('nota continuidad usa hoja exacta',notaContinuidad()===notaHoja());
 motivoHoja('corte: falta verificar');
 });
 ck('disco creado por hilo/proyecto',fs.readdirSync(dir).length===1);
 ck('reinicio lee pendientes del disco',leerHoja(dir,'chat-a','c:/OBRA').tareas.some(t=>t.id==='test'));
 ck('mayúsculas Windows no separan hoja',leerHoja(dir,'chat-a','C:\\OBRA').revision===2);
 ck('motivo del corte sobrevive reinicio',leerHoja(dir,'chat-a','C:/obra').motivo.includes('falta verificar'));
 const nuevaInstancia=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','--eval',`import {leerHoja} from './server/hojaRutaPersistente.ts';console.log(JSON.stringify(leerHoja(${JSON.stringify(dir)},'chat-a','C:/obra')));`],{cwd:process.cwd(),encoding:'utf8'}));
 ck('proceso Node nuevo recupera hoja sin memoria previa',nuevaInstancia.tareas.some((t:any)=>t.id==='test'&&t.status==='pending')&&nuevaInstancia.tareas.some((t:any)=>t.id==='crear'&&t.status==='done'));
 ck('otro hilo no hereda plan',leerHoja(dir,'chat-b','C:/obra').tareas.length===0);
 ck('otro proyecto no hereda plan',leerHoja(dir,'chat-a','C:/otra').tareas.length===0);
 await Promise.all([conHoja(dir,'chat-b','C:/obra',async()=>{await new Promise(r=>setTimeout(r,5));call('set_plan',{tasks:[{id:'b',description:'Leer b'}]});ck('petición b aislada',planGuardado()[0].id==='b');}),conHoja(dir,'chat-c','C:/otra',async()=>{call('set_plan',{tasks:[{id:'c',description:'Leer c'}]});await new Promise(r=>setTimeout(r,10));ck('petición c aislada',planGuardado()[0].id==='c');})]);
 await conHoja(dir,'revision','C:/obra',async()=>{
 call('set_plan',{tasks:[{id:'a',description:'Leer archivo original'}]});call('pc_read_file',{path:'original.js'});
 call('set_plan',{tasks:[{id:'a',description:'Crear archivo distinto'}]});
 ck('revisión de la misma ID archiva el pendiente original sin duplicarlo',planGuardado().length===1&&leerHoja(dir,'revision','C:/obra').historial?.some(h=>h.tarea.description==='Leer archivo original'&&h.tarea.status==='pending'));
 ck('evidencia anterior no cierra tarea redefinida',!call('update_task',{task_id:'a',status:'completed',evidencia:'pc_read_file original.js'}).ok);
 let bloqueado=false;try{conHoja(dir,'revision','C:/obra',()=>{});}catch{bloqueado=true;}
 ck('turnos simultáneos del mismo hilo no pisan disco',bloqueado);
 });
 await conHoja(dir,'revision','C:/obra',async()=>{ck('el hilo se puede reabrir después del turno',planGuardado().length===1);});
 await conHoja(dir,'fallos','C:/obra',async()=>{
 call('set_plan',{tasks:[{id:'test',description:'Verificar test',criterios_aceptacion:['código 0']} ]});
 ck('criterios de aceptación sobreviven al disco',(leerHoja(dir,'fallos','C:/obra').tareas[0] as any).criterios_aceptacion[0]==='código 0');
 registrarPasoHoja('pc_exec',{command:'node test.js'},JSON.stringify({ok:true,exitCode:1}));
 ck('exitCode no cero no vale como prueba',!call('update_task',{task_id:'test',status:'completed',evidencia:'pc_exec node test.js'}).ok);
 registrarPasoHoja('pc_exec',{command:'node test.js'},JSON.stringify({ok:true,exitCode:0}));
 ck('test correcto permite cierre con evidencia',call('update_task',{task_id:'test',status:'completed',evidencia:'pc_exec node test.js'}).ok);
 });
 // API real en loopback: disco, aislamiento, autorización y exclusión durante SSE.
 const api=express();api.use(express.json());registrarHojaRuta(api,dir,req=>req.headers['x-prueba']==='si');
 let liberar:()=>void=()=>{};let iniciada:()=>void=()=>{};const arrancada=new Promise<void>(r=>{iniciada=r;});
 api.post('/api/ai/stream',async(req,res)=>{call('set_plan',{tasks:[{id:'http',description:'Leer HTTP'}]});if(req.body.esperar){iniciada();await new Promise<void>(r=>{liberar=r;});}res.json({ok:true,tareas:planGuardado(),systemInstruction:req.body.systemInstruction||''});});
 const servidor=api.listen(0,'127.0.0.1');await new Promise<void>(r=>servidor.once('listening',r));const direccion=servidor.address() as any;const url=`http://127.0.0.1:${direccion.port}`;
 const post=(body:any)=>fetch(url+'/api/ai/stream',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 try{
 const primera=post({hiloId:'http',raizProyecto:'C:/http',esperar:true});await arrancada;
 const segunda=await post({hiloId:'http',raizProyecto:'C:/http'});ck('HTTP bloquea turno concurrente con 409',segunda.status===409);
 liberar();ck('HTTP primer turno termina correctamente',(await primera).status===200);
 const denegada=await fetch(url+'/api/mesa/hoja?hiloId=http&raizProyecto=C:/http');ck('HTTP hoja sin autorización es 403',denegada.status===403);
 const recuperada=await fetch(url+'/api/mesa/hoja?hiloId=http&raizProyecto=C:/http',{headers:{'x-prueba':'si'}});ck('HTTP recupera plan de disco', (await recuperada.json()).hoja.tareas[0].id==='http');
 const continuacion=await post({hiloId:'http',raizProyecto:'C:/http'});ck('HTTP libera bloqueo al terminar respuesta',continuacion.status===200);ck('hoja viaja en systemInstruction común a cualquier proveedor',(await continuacion.json()).systemInstruction.includes('HOJA DE RUTA PERSISTENTE'));
 }finally{liberar();await new Promise<void>((r,e)=>servidor.close(err=>err?e(err):r()));}
 const texto='Ahora verifico.<|open|>tools<|sep|><|open|>call tool="pc_exec" index="1"<|sep|><|open|>argument key="command" type="string"<|sep|>node prueba.js<|close|>argument<|sep|><|open|>argument key="timeout" type="number"<|sep|>120<|close|>argument<|sep|><|close|>call<|sep|>';
 let r=normalizarRespuestaOllama({content:texto},tools);
 ck('formato real Kimi reconocido',r.message.tool_calls.length===1);
 ck('comando Kimi conservado exacto',r.message.tool_calls[0].function.arguments.command==='node prueba.js');
 ck('timeout Kimi tipado número',r.message.tool_calls[0].function.arguments.timeout===120);
 ck('marcadores no van al chat',r.message.content==='Ahora verifico.');
 r=normalizarRespuestaOllama({content:texto+texto},tools);ck('dos llamadas completas conservadas',r.message.tool_calls.length===2);
 r=normalizarRespuestaOllama({content:texto.slice(0,-25)},tools);ck('call truncada no ejecutada',r.truncado&&r.message.tool_calls.length===0);
 r=normalizarRespuestaOllama({content:texto+'<|open|>call tool="pc_write_file" index="2"<|sep|><|open|>'},tools);ck('completa + truncada solo ejecuta completa',r.truncado&&r.message.tool_calls.length===1);
 r=normalizarRespuestaOllama({content:texto.replace('pc_exec','inventada')},tools);ck('herramienta no autorizada no ejecutada',r.message.tool_calls.length===0);
 r=normalizarRespuestaOllama({content:JSON.stringify({type:'set_plan',tasks:[{id:'a',description:'Leer'}]})},tools);ck('JSON textual de plan se convierte a llamada real',r.message.tool_calls[0]?.function.name==='set_plan');
 r=normalizarRespuestaOllama({content:'Texto normal del usuario sin llamadas'},tools);ck('prosa normal no se altera',r.message.content==='Texto normal del usuario sin llamadas'&&!r.message.tool_calls.length);
 r=normalizarRespuestaOllama({content:texto,tool_calls:[{function:{name:'pc_read_file',arguments:{path:'a'}}}]},tools);ck('canal nativo tiene prioridad: no doble ejecución',r.message.tool_calls.length===1&&r.message.tool_calls[0].function.name==='pc_read_file');
 ck('canal nativo no deja marcadores Kimi en el chat',!r.message.content.includes('<|open|>'));
 const prog=new ProgresoOllama();for(let i=0;i<32;i++)prog.registrar('pc_exec',{command:'node lectura-'+i+'.js'},true);ck('32 comandos sanos no quedan al techo base 16',prog.techo(16,96)===40);
 for(let i=0;i<200;i++)prog.registrar('pc_exec',{command:'node lectura-1.js'},true);ck('repetición no compra presupuesto',prog.techo(16,96)===40);
 for(let i=0;i<200;i++)prog.registrar('pc_write_file',{path:'x'+i},false);ck('fallos no compran presupuesto',prog.techo(16,96)===40);
 for(let i=0;i<100;i++)prog.registrar('pc_write_file',{path:'x'+i},true);ck('tope duro 96 permanece',prog.techo(16,96)===96);
 ck('Cloud por remote_host no usa RAM local',!requiereRamLocal({name:'kimi-k3.1-pro',remote_host:'https://ollama.com'}));
 ck('Cloud por remote_model no usa RAM local',!requiereRamLocal({name:'deepseek',remote_model:'deepseek'}));
 ck('tag cloud no usa RAM local',!requiereRamLocal({name:'modelo-cloud:latest'}));
 ck('local conserva admisión RAM',requiereRamLocal({name:'qwen:4b'}));
 ck('set_plan siempre ofrecido con herramientas',herramientasConPlan([tools[0]],tools).some(t=>t.function.name==='set_plan'));
 ck('sin herramientas no inventa acceso',herramientasConPlan([],tools).length===0);
 const app=fs.readFileSync('src/App.tsx','utf8'),server=fs.readFileSync('server.ts','utf8');
 ck('no borra tareas al mandar mensaje',!app.includes('setAgentTasks([]);\n    setActionLog([]);'));
 ck('cliente recupera hoja al abrir hilo',app.includes('/api/mesa/hoja?'));
 ck('servidor monta hoja y valida antes de ejecutar',server.includes('registrarHojaRuta(app')&&server.indexOf('validarPasoHoja(name,args)')<server.indexOf('let salida = await executeToolCallInterno'));
 ck('resultado rechazado no emite plan exitoso',server.includes('if (onTask && !isError)'));
 ck('esquema ofrecido a Ollama enseña evidencia',server.slice(server.indexOf('name: "update_task"'),server.indexOf('name: "run_tests"')).includes('evidencia:'));
 ck('nube recuperada conserva contrato de pendientes',fs.readFileSync('server/cicloOpenAICompat.ts','utf8').includes('let planTocadoEsteTurno = planTurno.length > 0'));
 // Ejecución del bucle REAL y registro de hoja con transporte controlado.
 await conHoja(dir,'integracion','C:/ensayo',async()=>{
 call('set_plan',{tasks:[{id:'diagnostico',description:'Leer código antes del arreglo'}]});
 const integracion=await simular('pc_exec',Array.from({length:30},(_,i)=>({command:'node inspeccion-'+i+'.js'})),false,false,{
  PASOS_BASE:16,techoDePasos:()=>16,verificarCompletitud:()=>null,decidirAperturaCierre:()=>null,bytesObraEnDisco:()=>0,concederProrrogaTecho:()=>null,rutasMencionadasEnPlan:()=>[],
  executeToolCall:async(nombre:string,args:any)=>JSON.stringify(call(nombre,args)),
 });
 ck('bucle real supera 16 con 30 ejecuciones sanas distintas',integracion.ejecutadas.length===0&&integracion.transcripts.length>=31);
 ck('30 acciones del bucle quedan en disco',leerHoja(dir,'integracion','C:/ensayo').acciones.filter(a=>a.tool==='pc_exec').length===30);
 ck('cambio de turno recibe la hoja existente',integracion.transcripts[0].some((m:any)=>String(m.content).includes('HOJA DE RUTA PERSISTENTE')));
 });
 console.log(`\n═══ HOJA RUTA PERSISTENTE 1050: ${n} correctas · 0 fallidas ═══`);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
