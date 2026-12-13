import { crearFetchOllama } from './ollamaAutenticado';
import { ejecutarPCerebroNativo } from './pcerebroNativo';
import { conTurnoLocal, fetchInferenciaLocal } from './inferenciaLocal';
import { detectarContenido } from './pcerebroCerebro';
import { inspeccionarWebPCerebro, guardarLeccionesWebPCerebro } from './pcerebroWeb';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { parseQuickAction, parseArchivoPcExplicito } from './quickParser';
import { motivoBloqueoPCerebro, turnoPCerebro, esPedidoAccionNativo } from './pcerebroControl'; import { aAccion, CerebroSesionPCerebro } from './pcerebroCerebro'; import type { Salida } from './pcerebroCerebro'; import type { ParsedAction } from './quickParser'; // EVO-PCEREBRO-2
import { abrirTurnoVivo, hojaEnCurso, empezarPasoVivo, terminarPasoVivo, cerrarTurnoVivo, anotarVivo } from '../src/engine/espejoVivo';
interface Stream { sendTaskEvent:(e:any)=>void; sendChunk:(s:string)=>void; sendDone:(s:string)=>void; isAborted?:()=>boolean; marcarIncompleto?:(motivo:string)=>void; identificarModelo?:(modelo:string)=>void; declararVentana?:(ventana:number,modelo:string)=>void; }
type Puente = (ruta:string,datos?:any,plazo?:number)=>Promise<any>;
export function resolverDestinoPCerebro(raw:string,info:any):string {
  const m=/^(Desktop|Documents|Downloads)[\\/](.*)$/i.exec(raw);
  if (!m) { if(!/^(?:[a-z]:[\\/]|\\\\|\/)/i.test(raw))throw new Error('Falta destino absoluto; no se usa el proyecto como escritorio.'); return raw; }
  const key = ({desktop:'desktop',documents:'documents',downloads:'downloads'} as Record<string,string>)[m[1].toLowerCase()];
  const base=info?.[key];
  if(typeof base!=='string' || !/^(?:[a-z]:[\\/]|\\\\|\/)/i.test(base))throw new Error('No se pudo resolver la carpeta real de Windows.');
  const win=/^[a-z]:|^\\\\/i.test(base); const p=win?path.win32:path.posix;
  const destino=p.resolve(base,m[2]); const rel=p.relative(base,destino);
  if(rel==='..'||rel.startsWith('..'+p.sep)||p.isAbsolute(rel))throw new Error('La ruta intenta salir de la carpeta solicitada.');
  return destino;
}
// Estado débil ligado al control real; separado por hilo y generación de permiso.
const conversacionesPC = new WeakMap<object, Map<string, { generacion: number; cerebro: CerebroSesionPCerebro }>>();
function cerebroDelTurno(): CerebroSesionPCerebro {
  const t = turnoPCerebro();
  if (!t || !t.hilo) return new CerebroSesionPCerebro();
  let hilos = conversacionesPC.get(t.estado);
  if (!hilos) { hilos = new Map(); conversacionesPC.set(t.estado, hilos); }
  let entrada = hilos.get(t.hilo);
  if (!entrada || entrada.generacion !== t.estado.generacion) {
    if (hilos.size >= 64) hilos.delete(hilos.keys().next().value!);
    entrada = { generacion: t.estado.generacion, cerebro: new CerebroSesionPCerebro() };
    hilos.set(t.hilo, entrada);
  }
  return entrada.cerebro;
}
import {resolverPedidoDirectoR17} from '../src/engine/pedidoDirectoR17';
export async function ejecutarPCerebro(prompt:string,ctx:Stream,puente:Puente,raiz:string,transporte:{ollamaUrl?:string;ollamaApiKey?:string}={}):Promise<boolean> {
  if (!turnoPCerebro()) return false; // No autoriza acciones sin control de conversación.
  const bloqueoClas = motivoBloqueoPCerebro(true);
  if (bloqueoClas) {
    if (/cancelado/i.test(bloqueoClas)) { ctx.sendChunk('⛔ ' + bloqueoClas); ctx.sendDone('PCerebro'); return true; }
    return false;
  }
  // Conserva inspección web explícita y el bloqueo dedicado de exec/delete.
  const rapido = /^(?:inspeccion[aá]|audit[aá]|revis[aá]|borr[aá]|elimin[aá]|ejecut[aá]|corr[eé])\s/iu.test(prompt.trim()) ? parseQuickAction(prompt) : null;
  const atajo = rapido && ['inspectweb','exec','delete'].includes(rapido.intent) ? rapido : null;
  // Sólo modelo nativo seleccionado explícitamente, o habilitación local por configuración.
  // Los atajos existentes conservan sus protecciones y no pagan otra inferencia.
  const tn=turnoPCerebro()!;
  const directaR17=resolverPedidoDirectoR17(prompt,tn.historia||[]);
  const nativo=tn.localVerificado === true && esPedidoAccionNativo(prompt,tn.historia) && !tn.toolsNativas;
  if(nativo&&!directaR17&&!atajo&&!parseQuickAction(prompt)){
    const pedirNativo:Puente=async(r,d,p)=>{const b=motivoBloqueoPCerebro(true);if(b||ctx.isAborted?.())throw new Error(b||'Turno cancelado.');return puente(r,d,p);};
    const emit=(e:any)=>{try{ctx.sendTaskEvent(e);}catch{}};
    try{
      const info=await pedirNativo('/api/pc/info',undefined,4000);
      if(info?.ok!==true)throw new Error('El puente no confirmó disponibilidad.');
      const ollamaBase=transporte.ollamaUrl||process.env.OLLAMA_URL||'http://127.0.0.1:11434';
      const urlLocal=new URL(ollamaBase);
      if(!['localhost','127.0.0.1','[::1]'].includes(urlLocal.hostname)||!['http:','https:'].includes(urlLocal.protocol))throw new Error('PCerebro nativo requiere Ollama en esta PC.');
      const pedirModelo=crearFetchOllama(ollamaBase,transporte.ollamaApiKey);
      const show=await pedirModelo(ollamaBase.replace(/\/$/,'')+'/api/show',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:tn.modelo}),signal:AbortSignal.any([tn.control.signal,AbortSignal.timeout(4000)])});
      if(!show.ok){await show.body?.cancel();throw new Error('PCerebro no está disponible en Ollama (HTTP '+show.status+'). Ejecutá CREAR-PCEREBRO.cmd y actualizá modelos.');}
      const metadata:any=await show.json();
      if(metadata.remote_host||metadata.remote_model||metadata.details?.remote_host||metadata.details?.remote_model)throw new Error('PCerebro apunta a cloud; el agente nativo no lo invoca.');
      if(ctx.isAborted?.()||motivoBloqueoPCerebro(true))throw new Error('Turno cancelado antes de la inferencia.');
      const raizNativa=tn.raiz || ''; // Sin fallback a una obra o raíz de otra sesión.
      const contenido=detectarContenido(prompt);
      const resolver=(raw:string)=>{
        const alias:Record<string,string>={desktop:'Desktop',documents:'Documents',downloads:'Downloads',escritorio:'Desktop',documentos:'Documents',descargas:'Downloads'};
        const nombre=alias[raw.toLowerCase().trim()];
        const pbase=/^[a-z]:|^\\/i.test(raizNativa)?path.win32:path.posix;
        if(!raizNativa && !nombre && !/^(Desktop|Documents|Downloads)[\\/]/i.test(raw) && !/^(?:[a-z]:[\\/]|\\\\|\/)/i.test(raw)) throw new Error('Sin raíz confirmada: indicá destino absoluto o vinculá una carpeta.');
        const dato=nombre?nombre+'/.':/^(Desktop|Documents|Downloads)[\\/]/i.test(raw)||/^(?:[a-z]:[\\/]|\\\\|\/)/i.test(raw)?raw:pbase.resolve(raizNativa,raw);
        const abs=resolverDestinoPCerebro(dato,info);
        const p=/^[a-z]:|^\\/i.test(abs)?path.win32:path.posix;
        const bases=[raizNativa,info.desktop,info.documents,info.downloads].filter((b:any)=>typeof b==='string'&&p.isAbsolute(b));
        if(!bases.some((base:string)=>{const rel=p.relative(p.resolve(base),p.resolve(abs));return rel!=='..'&&!rel.startsWith('..'+p.sep)&&!p.isAbsolute(rel);}))throw new Error('Ruta fuera de las raíces autorizadas del turno.');
        return p.resolve(abs);
      };
      ctx.identificarModelo?.(tn.modelo);ctx.declararVentana?.(4096,tn.modelo);
      const r=await conTurnoLocal({hilo:tn.hilo||tn.id,prioridad:'agente',signal:tn.control.signal},()=>ejecutarPCerebroNativo(prompt,{
        puente:pedirNativo,resolverRuta:resolver,bloqueo:()=>motivoBloqueoPCerebro(true),cancelado:()=>tn.control.signal.aborted||ctx.isAborted?.()===true,
        senal:tn.control.signal,fetchLocal:(u,i)=>fetchInferenciaLocal(u,i,crearFetchOllama(transporte.ollamaUrl||process.env.OLLAMA_URL||'http://127.0.0.1:11434',transporte.ollamaApiKey)),
        validarAccion:a=>a.accion==='escribir'&&(contenido.tipo!=='texto'||a.args.texto!==contenido.texto)?'El modelo no puede inventar contenido: indicá el texto literal a escribir.':null,
        progreso:e=>emit({type:'pcerebro-nativo',pcerebroNativo:e}),
        anotar:anotarVivo,
        inspeccionarWeb:async ruta=>{const informe=await inspeccionarWebPCerebro(resolver(ruta),pedirNativo);return {completo:informe.completo&&informe.faltantes.length===0&&informe.errores.length===0,resumen:informe.resumen};},
      },{historia:tn.historia,raiz:raizNativa,modelo:tn.modelo,proveedor:tn.proveedor,ollamaUrl:transporte.ollamaUrl||process.env.OLLAMA_URL||'http://127.0.0.1:11434',maxPasos:3,numCtx:4096,permisos:{escritura:true,borrado:false,ejecucion:false}}));
      if(r){
        emit({type:'action',action:{tool:'PCerebro nativo',detail:r.motivo,ok:r.estado==='completado'}});
        if(r.estado!=='completado'){ctx.marcarIncompleto?.(r.motivo);emit({type:'incomplete',message:r.motivo});}
        ctx.sendChunk((r.estado==='completado'?'✅':'⚠️')+' PCerebro nativo · '+r.texto+'\nEstado: '+r.estado+' · '+r.motivo);ctx.sendDone(tn.modelo);return true;
      }
      const motivo=ctx.isAborted?.()||motivoBloqueoPCerebro(true)?'Turno cancelado.':'PCerebro no devolvió una acción válida; no se delega a otro bucle ni se reintenta.';
      ctx.marcarIncompleto?.(motivo);emit({type:'incomplete',message:motivo});ctx.sendChunk('⚠️ '+motivo);ctx.sendDone(tn.modelo);return true;
    }catch(e:any){ctx.marcarIncompleto?.(String(e?.message||e));emit({type:'incomplete',message:String(e?.message||e)});ctx.sendChunk('⚠️ PCerebro nativo: '+String(e?.message||e));ctx.sendDone(tn.modelo);return true;}
  }
  const p2 = directaR17 ?? parseArchivoPcExplicito(prompt) ?? atajo ?? await cerebroDelTurno().resolver(prompt, { puente, senal: turnoPCerebro()?.control.signal });
  if (!p2) return false; // conversación: continúa por el chat normal, con su historial
  const clasificador = directaR17 ? 'directo-R17-sin-modelo' : atajo ? '' : 'intencion-explicita+dialogo';
  const esSalida=Object.prototype.hasOwnProperty.call(p2,'tipo');
  if(esSalida&&(p2 as Salida).tipo==='aclaracion'){ctx.sendChunk('❓ '+String((p2 as Salida & {pregunta?:string}).pregunta||'¿Carpeta y nombre?'));ctx.sendDone('PCerebro');return true;}
  const a:ParsedAction|null=esSalida?((p2 as Salida).tipo==='accion'?aAccion(p2 as Salida):null):(p2 as ParsedAction);
  if(!a)return false; // EVO-PCEREBRO-3
  const bloqueo=motivoBloqueoPCerebro(true); if(bloqueo){ctx.sendChunk('⛔ '+bloqueo);ctx.sendDone('PCerebro');return true;}
  const t=turnoPCerebro(); const id=randomUUID(); let destino=a.path||''; let registrado=false; let ok=false; let detalle='';
  const abrio=!hojaEnCurso();
  const carpeta=path.join(raiz,'.cerebro-db','pcerebro');
  const registrar=(estado:string,extra:Record<string,unknown>={})=>{
    fs.mkdirSync(carpeta,{recursive:true});
    // Deliberadamente sin contenido, comandos ni secretos: solo metadatos de ejecución.
    const ev={id,turno:t?.id||'',hilo:t?.hilo||'',planificador:t?.modelo||'',proveedor:t?.proveedor||'',ejecutor:'PCerebro',clasificador,accion:a.intent,destino,estado,fecha:new Date().toISOString(),...extra};
    fs.appendFileSync(path.join(carpeta,'acciones.jsonl'),JSON.stringify(ev)+'\n','utf8');
    ctx.sendTaskEvent({type:'action',action:{tool:'PCerebro',detail:`${estado}: ${a.intent} ${destino}`,ok:estado==='completada',...ev}});
  };
  const pedir:Puente=async(r,d,p)=>{const b=motivoBloqueoPCerebro(true);if(b||ctx.isAborted?.())throw new Error(b||'Turno cancelado.');return puente(r,d,p);};
  try {
    const info=await pedir('/api/pc/info',undefined,4000);
    if(!info?.ok)throw new Error(info?.error||'El puente no confirmó disponibilidad.');
    if(a.path)destino=resolverDestinoPCerebro(a.path,info);
    registrar('pendiente');registrado=true;
    if(abrio)abrirTurnoVivo('PCerebro · '+a.intent+' · '+destino);
    anotarVivo(`Ejecutor PCerebro; modelo seleccionado ${t?.modelo||'sin modelo'}; proveedor ${t?.proveedor||''}`);
    empezarPasoVivo('PCerebro',a.intent+' '+destino); registrar('ejecutando');
    if (a.intent === 'inspectweb') {
      const informe = await inspeccionarWebPCerebro(destino, pedir);
      ok = informe.completo && informe.faltantes.length === 0 && informe.errores.length === 0;
      detalle = informe.resumen;
      // Sólo hechos verificados: el informe puede ser parcial o detectar fallos.
      // El aprendizaje no cambia permisos ni modifica archivos del proyecto.
      if (motivoBloqueoPCerebro(true) || ctx.isAborted?.()) throw new Error('Turno cancelado; no se guardan nuevas lecciones.');
      try {
        const aprendido = guardarLeccionesWebPCerebro(raiz, informe);
        detalle += '\nMemoria PCerebro: ' + aprendido + ' hecho(s) nuevo(s) verificado(s); sin modelo ni recetas ejecutables.';
      } catch (e:any) { detalle += '\nNo se pudo guardar el aprendizaje: '+String(e?.message || e); }
    } else if(a.intent==='delete'||a.intent==='exec') {
      // Los atajos ya no ejecutan comandos libres ni borran sin confirmación dedicada.
      detalle='Esta acción requiere un procedimiento y confirmación específicos; no se ejecutó. No se deriva silenciosamente al modelo.';
    } else if(a.intent==='write') {
      const previo=await pedir('/api/fs/list',{path:(/^[a-z]:|^\\\\/i.test(destino)?path.win32:path.posix).dirname(destino)});
      if(!previo?.ok)throw new Error('No se pudo verificar el directorio de destino; no se escribe.');
      const nombre=(/^[a-z]:|^\\\\/i.test(destino)?path.win32:path.posix).basename(destino);
      const entradas=previo.items||previo.entries;
      if(!Array.isArray(entradas))throw new Error('Listado sin entradas verificables.');
      if(entradas.some((e:any)=>String(typeof e==='string'?e:e.name).toLowerCase()===nombre.toLowerCase()))throw new Error('El destino ya existe: sobrescritura bloqueada.');
      const r=await pedir('/api/fs/write',{path:destino,content:a.content??''});
      if(!r?.ok)throw new Error(r?.error||'Escritura no confirmada.');
      const v=await pedir('/api/fs/read',{path:destino});
      ok=v?.ok===true && v.content===(a.content??'');
      detalle=ok?`Archivo creado y contenido verificado${a.content===''?' (vacío solicitado)':''}.`:'Se escribió, pero no se pudo verificar el contenido; no se declara éxito.';
    } else if(a.intent==='mkdir') {
      const sistema=/^[a-z]:|^\\\\/i.test(destino)?path.win32:path.posix;
      const previo=await pedir('/api/fs/list',{path:sistema.dirname(destino)});
      const entradas=previo?.items||previo?.entries;
      if(previo?.ok!==true||!Array.isArray(entradas))throw new Error('No se pudo verificar la carpeta de destino; no se crea otra raíz.');
      if(entradas.some((e:any)=>String(typeof e==='string'?e:e.name).toLowerCase()===sistema.basename(destino).toLowerCase()))throw new Error('El destino ya existe: no se reemplaza ni se declara creado.');
      const r=await pedir('/api/fs/mkdir',{path:destino,require_new:true});if(!r?.ok)throw new Error(r?.error||'Creación no confirmada.');
      const v=await pedir('/api/fs/list',{path:destino});const e=v?.items||v?.entries;
      ok=v?.ok===true && Array.isArray(e)&&e.length===0;detalle=ok?'Carpeta vacía creada y verificada.':'Carpeta creada, pero su estado vacío no está confirmado.';
    } else {
      const r=await pedir(a.intent==='read'?'/api/fs/read':'/api/fs/list',{path:destino});ok=r?.ok===true;
      detalle=ok?(a.intent==='read'?String(r.content??''):(r.items||r.entries||[]).map((e:any)=>typeof e==='string'?e:e.name).join('\n')||'(vacío)'):r?.error||'Resultado no confirmado.';
    }
    if(!ok)ctx.marcarIncompleto?.(detalle);
    registrar(ok?'completada':'fallida',{verificado:ok});terminarPasoVivo(ok,ok?null:detalle);
    ctx.sendChunk(`${ok?'✅':'⚠️'} **PCerebro** · ${detalle}\n\nDestino: ${destino}\nEjecutor: PCerebro · proveedor seleccionado: ${t?.proveedor||'—'} · modelo seleccionado: ${t?.modelo||'—'} · clasificador: ${clasificador||'atajo determinista (sin modelo)'} · ejecutor: PCerebro.`);
  } catch(e:any) {
    detalle=String(e?.message||e);ctx.marcarIncompleto?.(detalle);if(registrado){try{registrar('fallida',{verificado:false});}catch{detalle+='; no se pudo guardar el resultado en el registro.';}terminarPasoVivo(false,detalle);}
    ctx.sendChunk('❌ PCerebro: '+detalle+(destino?'\nDestino: '+destino:''));
  } finally {if(abrio&&registrado)cerrarTurnoVivo();ctx.sendDone('PCerebro');}
  return true;
}
