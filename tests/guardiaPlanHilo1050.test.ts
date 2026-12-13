import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { conGuardiaHilo, guardiaDelHilo } from '../server/guardiaPorHilo';
import { conHoja, planGuardado, registrarPasoHoja, validarPasoHoja, leerHoja } from '../server/hojaRutaPersistente';
import { nuevoContextoBucle, abrirTurnoBucle, registrarPaso, evaluarContextoBucle } from '../src/engine/contextoBucle';
import { reestructurarPlan, migrarRevisionesLegadas, validarRevisionPlan, type PlanRevisable } from '../server/revisionPlan';
import { simular } from './soporteOllama1050';
let n=0;
const ck=(nombre:string,valor:unknown)=>{assert(valor,nombre);n++;console.log('  ✓ '+nombre);};
const plan=():PlanRevisable=>({tareas:[],acciones:[],revision:0,cambios:[]});
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cn-guardia-plan-'));
try {
 let guardiaA:any;
 await conHoja(dir,'hilo-a','C:/obra',async()=>{
  guardiaA=guardiaDelHilo();
  for(let i=0;i<4;i++)registrarPaso(guardiaA,'pc_exec\0mismo',false);
  ck('bucle real dentro de hilo A sigue cortando',evaluarContextoBucle(guardiaA).debeCortar);
  await new Promise(r=>setTimeout(r,5));
  ck('contexto de guardia sobrevive await',guardiaDelHilo()===guardiaA);
 });
 await conHoja(dir,'hilo-b','C:/obra',async()=>{
  const g=guardiaDelHilo();abrirTurnoBucle(g);registrarPaso(g,'pc_list_dir\0{}',false);
  ck('hilo B no hereda secuencia de A',g!==guardiaA&&g.secuencia.length===1&&!evaluarContextoBucle(g).debeCortar);
 });
 await conHoja(dir,'hilo-a','C:/otra',async()=>ck('otro proyecto del mismo hilo tiene guardia distinta',guardiaDelHilo()!==guardiaA&&guardiaDelHilo().secuencia.length===0));
 await conHoja(dir,'hilo-a','c:\\OBRA\\',async()=>ck('ruta Windows equivalente recupera guardia de A',guardiaDelHilo()===guardiaA));
 await conHoja(dir,'hilo-a','C:/obra',async()=>ck('cambiar proveedor en el mismo hilo mantiene dueño sin heredar otro hilo',guardiaDelHilo()===guardiaA));
 let x:any,y:any;
 await Promise.all([
  conHoja(dir,'paralelo-a','C:/obra',async()=>{x=guardiaDelHilo();await new Promise(r=>setTimeout(r,10));registrarPaso(x,'solo-a',false);ck('contexto A concurrente no cambia',guardiaDelHilo()===x);}),
  conHoja(dir,'paralelo-b','C:/obra',async()=>{y=guardiaDelHilo();await new Promise(r=>setTimeout(r,5));registrarPaso(y,'solo-b',false);ck('contexto B concurrente no cambia',guardiaDelHilo()===y);})
 ]);
 ck('secuencias concurrentes están separadas',x!==y&&x.secuencia.join()==='solo-a'&&y.secuencia.join()==='solo-b');
 ck('sin identidad no hay singleton de respaldo',guardiaDelHilo()!==guardiaDelHilo());
 let threw=false;try{await conGuardiaHilo('error-guardia',async()=>{throw Error('prueba');});}catch{threw=true;}
 ck('rechazo asíncrono se propaga',threw);
 ck('rechazo libera guardia para siguiente turno',conGuardiaHilo('error-guardia',()=>true));
 conGuardiaHilo('mismo-activo',()=>{assert.throws(()=>conGuardiaHilo('mismo-activo',()=>{}));ck('no comparte guardia entre turnos simultáneos del mismo hilo',true);});
 for(let i=0;i<300;i++)conGuardiaHilo('cache-'+i,()=>registrarPaso(guardiaDelHilo(),'x',false));
 ck('caché acotada admite más de 256 hilos sucesivos sin compartir estado',conGuardiaHilo('cache-nuevo',()=>guardiaDelHilo().secuencia.length===0));
 const h=plan();
 reestructurarPlan(h,[{id:'t1',description:'Leer archivo'},{id:'t2',description:'Corregir motor'}]);
 h.tareas[0].status='done';h.acciones.push({tool:'pc_read_file',detail:'motor.js',ok:true,cuando:1,taskId:'t1'});
 reestructurarPlan(h,[{id:'t1',description:'Leer archivo'},{id:'t2',description:'Corregir motor'}]);
 ck('repetir el mismo plan no duplica tareas',h.tareas.length===2);
 ck('plan idéntico conserva completed',h.tareas[0].status==='done');
 ck('plan idéntico conserva evidencia',h.acciones.some(a=>a.taskId==='t1')&&h.historial?.length===0);
 reestructurarPlan(h,[{id:'t1',description:'Leer  archivo'},{id:'t2',description:'Corregir motor'}]);
 ck('espacios cosméticos no invalidan evidencia',h.tareas[0].status==='done'&&h.acciones.length===1);
 reestructurarPlan(h,[{id:'t1',description:'Leer otro archivo'},{id:'t2',description:'Corregir motor'}]);
 ck('cambiar requisito mantiene una sola tarea activa con su ID',h.tareas.length===2&&h.tareas.filter(t=>t.id==='t1').length===1);
 ck('requisito cambiado vuelve pendiente, no completed',h.tareas[0].status==='pending');
 ck('versión anterior conserva estado completed en historial',h.historial?.[0].tarea.status==='done'&&h.historial[0].tarea.description.replace(/\s+/g,' ')==='Leer archivo');
 ck('evidencia vieja archivada no pasa a requisito nuevo',h.acciones.length===0&&h.historial?.[0].acciones[0].detail==='motor.js');
 reestructurarPlan(h,[{id:'t1',description:'Leer otro archivo'}]);
 ck('omitir t2 conserva su pendiente sin inventar sufijos',h.tareas.some(t=>t.id==='t2')&&h.tareas.length===2);
 reestructurarPlan(h,[{id:'t1',description:'Leer otro archivo'},{id:'arreglo',description:'Corregir colisión',reemplaza:['t2']}]);
 ck('sustitución explícita retira vieja ID de activas',h.tareas.length===2&&!h.tareas.some(t=>t.id==='t2'));
 ck('sustitución preserva pendiente anterior en historial',h.historial?.some(v=>v.motivo==='sustitucion'&&v.tarea.id==='t2'&&v.tarea.status==='pending'));
 const before=JSON.stringify(h);
 assert.throws(()=>reestructurarPlan(h,[{id:'z',description:'Nueva',reemplaza:['no-existe']}]));
 ck('sustitución inválida no cambia el plan',JSON.stringify(h)===before);
 ck('no se puede reemplazar una tarea también incluida',!!validarRevisionPlan(h,[{id:'t1',description:'Leer'},{id:'z',description:'Nueva',reemplaza:['t1']}]));
 ck('IDs vacías rechazadas',!!validarRevisionPlan(h,[{id:' ',description:'Leer'}]));
 ck('status supplied no inventa completitud',(()=>{const h=plan();reestructurarPlan(h,[{id:'a',description:'Leer',status:'completed'}]);return h.tareas[0].status==='pending';})());
 const criterios=plan();reestructurarPlan(criterios,[{id:'a',description:'Verificar',criterios_aceptacion:['código 0']}]);criterios.tareas[0].status='done';
 reestructurarPlan(criterios,[{id:'a',description:'Verificar',criterios_aceptacion:['código 0 y preview correcto']}]);
 ck('criterio cambiado invalida completed aunque descripción sea igual',criterios.tareas[0].status==='pending'&&criterios.historial?.length===1);
 const legacy:PlanRevisable={tareas:[{id:'t1',description:'Leer actual',status:'pending'},{id:'t1-r2',description:'Leer anterior',status:'pending'},{id:'otro-r2',description:'Pendiente independiente',status:'pending'}],acciones:[{tool:'pc_read_file',detail:'anterior.js',ok:true,cuando:1,taskId:'t1-r2'}],revision:2,cambios:['Revisada t1: Leer anterior → Leer actual; anterior conservada como t1-r2']};
 ck('migración reconoce sólo duplicado con procedencia explícita',migrarRevisionesLegadas(legacy)===1&&legacy.tareas.length===2);
 ck('sufijo r2 sin procedencia no se elimina',legacy.tareas.some(t=>t.id==='otro-r2'));
 ck('migración no pierde pendiente ni evidencia antigua',legacy.historial?.[0].tarea.status==='pending'&&legacy.historial[0].acciones[0].detail==='anterior.js');
 ck('migración idempotente',migrarRevisionesLegadas(legacy)===0&&legacy.historial?.length===1);
 await conHoja(dir,'persistencia','C:/obra',async()=>{
  registrarPasoHoja('set_plan',{tasks:[{id:'a',description:'Leer original'}]},'{"ok":true}');
  registrarPasoHoja('pc_read_file',{path:'original.js'},'{"ok":true}');
  registrarPasoHoja('set_plan',{tasks:[{id:'a',description:'Leer otro archivo'}]},'{"ok":true}');
  ck('evidencia de versión vieja no autoriza completed nuevo',!!validarPasoHoja('update_task',{task_id:'a',status:'completed',evidencia:'pc_read_file original.js'}));
  ck('historial y única activa se guardan en disco',leerHoja(dir,'persistencia','C:/obra').historial?.length===1&&planGuardado().length===1);
 });
 await conHoja(dir,'persistencia','C:/obra',async()=>ck('nuevo turno recupera plan sin reactivar versiones archivadas',planGuardado().length===1&&planGuardado()[0].status==='pending'));
 await conHoja(dir,'loop-a','C:/obra',async()=>{
  const r=await simular('pc_list_dir',Array.from({length:8},()=>({path:'C:/obra'})),false,false,{guardiaDelHilo});
  ck('bucle Ollama real sigue deteniendo repetición estéril',r.eventos.some(e=>e.type==='incomplete'));
 });
 await conHoja(dir,'loop-b','C:/obra',async()=>{
  const r=await simular('pc_list_dir',[{path:'C:/obra'}],false,false,{guardiaDelHilo});
  ck('bucle Ollama de otro hilo ejecuta primera lectura sin heredar corte',r.ejecutadas.length===1&&!String(r.texto).includes('cerré el turno'));
 });
 const server=fs.readFileSync('server.ts','utf8'),compat=fs.readFileSync('server/cicloOpenAICompat.ts','utf8');
 ck('Ollama y Gemini están cableados al contexto del hilo',(server.match(/= guardiaDelHilo\(\); abrirTurnoBucle/g)||[]).length===2);
 ck('OpenAI compatible conserva contexto explícito o usa el hilo',compat.includes('opts.contextoBucle ?? guardiaDelHilo()'));
 ck('ningún bucle productivo usa el singleton anterior',!server.includes('= contextoBucleSesion;')&&!compat.includes('?? contextoBucleSesion;'));
 ck('esquema de herramientas enseña sustitución explícita',server.includes('reemplaza: { type: "array"'));
 console.log(`\n═══ GUARDIA / PLAN POR HILO 1050: ${n} correctas · 0 fallidas ═══`);
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
