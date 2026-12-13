import {conGuardiaHilo} from './guardiaPorHilo';
import {reestructurarPlan,validarRevisionPlan,migrarRevisionesLegadas,type RevisionArchivada} from './revisionPlan';
import {declararPlanVivo} from '../src/engine/espejoVivo';
import {AsyncLocalStorage} from 'node:async_hooks';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {redactarSecretos} from '../src/engine/redaccionSecretos';
import {normalizarEstado,type TareaPlan} from '../src/engine/bucleAutonomo';

export function resultadoHojaCorrecto(d:any):boolean{return !!d&&typeof d==='object'&&d.ok!==false&&!d.error&&!d.timedOut&&[d.exitCode,d.exit_code,d.returncode].every(c=>c===undefined||c===null||Number(c)===0);}
type Accion={tool:string;detail:string;ok:boolean;cuando:number;taskId?:string};
export type HojaRuta={version:1;hiloId:string;raiz:string;revision:number;tareas:TareaPlan[];acciones:Accion[];cambios:string[];motivo:string;actualizado:number;historial?:RevisionArchivada[]};
type Contexto={archivo:string;hoja:HojaRuta};
const contexto=new AsyncLocalStorage<Contexto>();
const activas=new Set<string>();
export function raizHoja(raiz:string):string {return String(raiz||'').replace(/\\/g,'/').replace(/\/+$/,'').toLowerCase();}
export function rutaDeclarada(texto:string):string {return /[A-Za-z]:[\\/][^\r\n,;]+/.exec(texto||'')?.[0]?.trim()||'';}
function clave(hilo:string,raiz:string){return createHash('sha256').update(hilo+'\0'+raizHoja(raiz)).digest('hex');}
export function leerHoja(directorio:string,hiloId:string,raiz:string):HojaRuta {
 const archivo=path.join(directorio,clave(hiloId,raiz)+'.json');
 if(fs.existsSync(archivo)) {const d=JSON.parse(fs.readFileSync(archivo,'utf8'));if(d.version!==1||d.hiloId!==hiloId||raizHoja(d.raiz)!==raizHoja(raiz)||!Array.isArray(d.tareas)||!Array.isArray(d.acciones)||!Array.isArray(d.cambios)||(d.historial!==undefined&&!Array.isArray(d.historial)))throw new Error('Hoja de ruta inválida; no se sustituye por un plan vacío');if(migrarRevisionesLegadas(d)>0&&!fs.existsSync(archivo+'.pre-guardia-plan.bak'))fs.copyFileSync(archivo,archivo+'.pre-guardia-plan.bak',fs.constants.COPYFILE_EXCL);return d;}
 return {version:1,hiloId,raiz,revision:0,tareas:[],acciones:[],cambios:[],motivo:'',actualizado:Date.now()};
}
function guardar(c:Contexto){fs.mkdirSync(path.dirname(c.archivo),{recursive:true});c.hoja.actualizado=Date.now();const tmp=c.archivo+'.tmp';fs.writeFileSync(tmp,redactarSecretos(JSON.stringify(c.hoja,null,2)).texto);fs.renameSync(tmp,c.archivo);}
export function conHoja<T>(directorio:string,hilo:string,raiz:string,fn:()=>T):T {
 const archivo=path.join(directorio,clave(hilo,raiz)+'.json');if(activas.has(archivo))throw new Error('Este hilo/proyecto ya tiene un turno activo; espera a que termine antes de continuar');
 const h=leerHoja(directorio,hilo,raiz);activas.add(archivo);try{const resultado=contexto.run({archivo,hoja:h},()=>conGuardiaHilo(clave(hilo,raiz),fn));if(resultado&&typeof (resultado as any).then==='function')return (Promise.resolve(resultado).finally(()=>activas.delete(archivo))) as T;activas.delete(archivo);return resultado;}catch(e){activas.delete(archivo);throw e;}
}
export function restaurarPlanEnMesa(plan:TareaPlan[],emitir?:((e:any)=>void)):void {if(plan.length){declararPlanVivo(plan);emitir?.({type:"plan",tasks:plan.map(t=>({...t,status:t.status==="done"?"completed":t.status==="running"?"in_progress":t.status}))});}}
export function sesionNavegacionHoja():string|undefined {const h=contexto.getStore()?.hoja;return h?clave(h.hiloId,h.raiz):undefined;}
export function hayHoja():boolean{return !!contexto.getStore();}
export function planGuardado():TareaPlan[]{return contexto.getStore()?.hoja.tareas.map(t=>({...t}))||[];}
export function notaHoja():string|null {const h=contexto.getStore()?.hoja;if(!h||!h.tareas.length)return null;return 'HOJA DE RUTA PERSISTENTE — este es el plan vigente de ESTE hilo/proyecto. Continúa desde aquí, no reinventes lo ya comprobado. Puedes mejorar descripciones manteniendo IDs: la versión anterior va al historial, no a pendientes duplicados. Omitir una tarea no la cancela; para sustituir otra ID usa reemplaza:[id]. Se conservan pendientes ajenos; completed exige evidencia de una herramienta realmente ejecutada.\n'+h.tareas.map(t=>`[${t.status}] ${t.id}: ${t.description}`).join('\n')+'\nÚltimas acciones: '+h.acciones.slice(-8).map(a=>`${a.ok?'OK':'FALLO'} ${a.tool} ${a.detail}`).join('\n')+(h.motivo?'\nPunto de continuación: '+h.motivo:'');}
export function validarPasoHoja(nombre:string,args:any):string|null {
 const c=contexto.getStore();if(!c)return null;
 if(nombre==='set_plan') return validarRevisionPlan(c.hoja,args?.tasks);
 if(nombre==='update_task') {const t=c.hoja.tareas.find(t=>t.id===String(args?.task_id??args?.taskId??''));if(!t)return 'La tarea no existe en la hoja vigente';const estado=normalizarEstado(args?.status);if(!estado)return 'Estado de tarea inválido';if(estado==='done') {const evidencia=String(args?.evidencia??'').trim();const escritura=/crear|escrib|implemen|correg|repar|modific|actualiz|integr/i.test(t.description);const verificacion=/verific|prueba|test|sintaxis|validar/i.test(t.description);const prueba=c.hoja.acciones.some(a=>a.ok&&a.taskId===t.id&&(!escritura||/write|edit|append|crear|forjar/.test(a.tool))&&(!verificacion||/exec|command|test|audit|revisar/.test(a.tool))&&(evidencia.includes(a.tool)||(a.detail.length>2&&evidencia.includes(a.detail))));if(!evidencia||!prueba)return 'No se completa: aporta evidencia que cite una acción correcta registrada (herramienta o ruta/comando). Una promesa no es evidencia';}return null;}
 // R21: plan opcional. La falta de plan no bloquea ninguna herramienta.
 return null;
}
export function registrarPasoHoja(nombre:string,args:any,salida:string):void {
 const c=contexto.getStore();if(!c)return;let d:any;try{d=JSON.parse(salida)}catch{d={ok:false};}const ok=resultadoHojaCorrecto(d);
 if(nombre==='set_plan'&&ok) reestructurarPlan(c.hoja,args.tasks);
 else if(nombre==='update_task'&&ok){const t=c.hoja.tareas.find(t=>t.id===String(args.task_id??args.taskId));if(t){t.status=normalizarEstado(args.status)||t.status;c.hoja.cambios.push(`${t.id} → ${t.status}: ${String(args.evidencia||'')}`);}}
 else {c.hoja.acciones.push({tool:nombre,detail:String(args?.path??args?.command??'').slice(0,1000),ok,cuando:Date.now(),taskId:c.hoja.tareas.find(t=>t.status==='running')?.id||c.hoja.tareas.find(t=>t.status==='pending')?.id});}
 c.hoja.acciones=c.hoja.acciones.slice(-120);c.hoja.cambios=c.hoja.cambios.slice(-200);guardar(c);
}
export function guardarPlanHoja(plan:TareaPlan[]):boolean {const c=contexto.getStore();if(!c)return false;/* El dispatch es la autoridad: no aceptar el estado especulativo del modelo. */return true;}
export function motivoHoja(motivo:string):void {const c=contexto.getStore();if(c){c.hoja.motivo=motivo;guardar(c);}}
export function registrarHojaRuta(app:any,directorio:string,autorizar:(req:any)=>boolean=()=>true,omitirHoja:(req:any)=>boolean=()=>false):void {
 app.use('/api/ai/stream',(req:any,res:any,next:any)=>{if(omitirHoja(req))return next();try{const primero=(req.body?.history||[]).find((m:any)=>m.role==='user');const hilo=String(req.body?.hiloId||primero?.id||createHash('sha256').update(primero?.content||req.body?.prompt||'').digest('hex'));const raiz=String(req.body?.raizProyecto||rutaDeclarada(primero?.content||req.body?.prompt||''));void conHoja(directorio,hilo,raiz,()=>new Promise<void>(resolve=>{res.once('finish',resolve);res.once('close',resolve);const nota=notaHoja();if(nota)req.body.systemInstruction=String(req.body.systemInstruction||'')+'\n\n'+nota;next();}));}catch(e:any){res.status(409).json({error:'No se pudo recuperar la hoja: '+e.message});}});
 app.get('/api/mesa/hoja',(req:any,res:any)=>{if(!autorizar(req))return res.status(403).json({ok:false});try{const hilo=String(req.query.hiloId||'');if(!hilo||hilo.length>300)return res.status(400).json({ok:false,error:'Falta hiloId válido'});res.json({ok:true,hoja:leerHoja(directorio,hilo,String(req.query.raizProyecto||''))});}catch(e:any){res.status(409).json({ok:false,error:e.message});}});
}
