import {abrirAclaracionesR10,registrarAclaracionesR10} from './aclaracionesR10';
import {resolverPedidoDirectoR17} from '../src/engine/pedidoDirectoR17';
import {esPedidoEntregaEditorR14} from '../src/engine/pedidoEditorR14';
import {esOrdenDelEditorWeb, pareceContenidoPegado, extraerRutaPcExplicita} from './quickParser';
import path from 'node:path';
import {raizExplicitaR29} from './diagnosticoR29';
import {accesoHarness,esDireccionLoopback,metadataEsLocal} from '../src/engine/accesoHarness';
import {crearFetchOllama} from './ollamaAutenticado';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { Express, Request } from 'express';
export type ModoPCerebro = 'chat' | 'agente';
interface Estado { modo: ModoPCerebro; pc: boolean; generacion: number; controles: Set<AbortController>; raices?:Map<string,string>; }
interface Turno { localVerificado?:boolean; toolsNativas?:boolean; estado: Estado; generacion: number; control: AbortController; id: string; modelo: string; proveedor: string; hilo: string; raiz?: string | null; historia?: Array<{role:string;content:string}>; }
const estados = new Map<string, Estado>();
const contexto = new AsyncLocalStorage<Turno>();
export function turnoPCerebro() { return contexto.getStore(); }
export function fijarRaizTurno(raiz:string):void {const t=contexto.getStore();if(t){t.raiz=raiz;if(t.hilo){t.estado.raices??=new Map();t.estado.raices.set(t.hilo,raiz);}}}
/** Ejecuta `fn` con un turno fijo. Uso: pruebas del ejecutor y llamadas internas. */
export function conTurnoPCerebro<T>(t: NonNullable<ReturnType<typeof turnoPCerebro>>, fn: () => T): T { return contexto.run(t, fn); }
export const HERRAMIENTAS_INTERNAS_DIRECTAS = new Set(['componer_esqueleto','obtener_plantilla_motor','contexto_rutas','abrir_proyecto','abrir_previsualizador','consultar_espejo','cerebro_consultar','cerebro_recordar','recursos_maquina','ollama_estado','set_plan','update_task','list_files','read_file','read_file_range','write_file','edit_file','search_files','convertir_formato','append_file','search_in_files','make_dir','delete_file','find_symbol','revisar_cambios','deshacer_cambios','ingresar_archivo_workspace','promover_archivo_sandbox','crear_pdf','crear_docx','crear_zip']);
export const esHerramientaInternaDirecta = (nombre:string) => HERRAMIENTAS_INTERNAS_DIRECTAS.has(nombre);
export function esPedidoAccionNativo(prompt:string,historia:Array<{role:string;content:string}>=[]):boolean {
  const p=prompt.trim().replace(/^hola\s*[,!:]\s*/iu,'').replace(/^por\s+favor\s*[,!:]?\s*/iu,'').replace(/^PCerebro\s+/iu,'');
  if (!p || esOrdenDelEditorWeb(p) || pareceContenidoPegado(p) || /[\r\n?¿]/u.test(p)) return false;
  // Sólo una orden inicial. Verbos dentro de explicaciones, citas o negaciones no autorizan.
  const accion=/^(?:le[eé]|leer|list[aá]|listar|escrib[ií]|escribe|escribir|cre[aá]|crear|gener[aá]|genera|abr[ií]|abre|abrir|revis[aá]|revisa|inspeccion[aá]|inspecciona|audit[aá]|audita|borr[aá]|borra|elimin[aá]|elimina|ejecut[aá]|ejecuta|haz|hac[eé]|make|read|write|list|create|open|run)(?=\s|$|[,.:])/iu;
  if(accion.test(p)) return true;
  const previo=[...historia].reverse().find(m=>m.role==='user')?.content||'';
  return /^(sigue|continu[aá]|contin[uú]a|dale|continue)[.!\s]*$/iu.test(p) && !/^(sigue|continu[aá]|contin[uú]a|dale|continue)[.!\s]*$/iu.test(previo.trim()) && esPedidoAccionNativo(previo);
}
/** Freno de transporte externo: no clasifica pedidos del editor como PC. */
export function esPedidoExternoPC(prompt:string,historia:Array<{role:string;content:string}>=[]):boolean {
  const p=String(prompt||'').trim();
  if (resolverPedidoDirectoR17(p,historia)) return true;
  if (esPedidoEntregaEditorR14(p) || esOrdenDelEditorWeb(p) || !esPedidoAccionNativo(p,historia)) return false;
  if (/^(sigue|continu[aá]|contin[uú]a|dale|continue)[.!\s]*$/iu.test(p)) return esPedidoExternoPC([...historia].reverse().find(m=>m.role==='user')?.content||'');
  return !!extraerRutaPcExplicita(p) || /\b(?:escritorio|desktop|documentos|documents|descargas|downloads|onedrive)\b/iu.test(p) || /^(?:por\s+favor\s*[,!:]?\s*)?(?:ejecut[aá]|ejecuta|run)\s+(?:el\s+)?(?:comando|script)\b/iu.test(p);
}

export function motivoBloqueoPCerebro(pc = false, interna = false): string | null {
  const t = contexto.getStore();
  // Otros módulos de la IDE no son conversaciones: no se cambia su autorización existente.
  if (!t) return null;
  if (t.control.signal.aborted || t.generacion !== t.estado.generacion) return 'Turno cancelado: no se ejecutan más acciones.';
  if(interna) return null; // Sigue aplicando cancelación; no concede shell ni acceso PC.
  if (!accesoHarness(t.localVerificado === true,t.estado.pc).externo) return 'Acceso PC OFF: acceso externo no autorizado para este turno local o cloud. El editor, sandbox y mesa siguen disponibles.';
  return null;
}
export async function verificarOrigenModelo(base:string, modelo:string, clave='', signal?:AbortSignal) {
  if(!esDireccionLoopback(base))return {local:false,tools:false,verificado:true};
  const r=await crearFetchOllama(base,clave)(base.replace(/\/$/,'')+'/api/show',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:modelo.replace(/\.ollama$/,'')}),signal:signal ? AbortSignal.any([signal,AbortSignal.timeout(4000)]) : AbortSignal.timeout(4000)});
  if(!r.ok){await r.body?.cancel();throw new Error('Ollama HTTP '+r.status);}
  const meta:any=await r.json();
  if(!meta || typeof meta!=='object' || Array.isArray(meta) || (!meta.remote_host&&!meta.remote_model&&!meta.details?.remote_host&&!meta.details?.remote_model&&!metadataEsLocal(meta)))throw new Error('Respuesta de origen no verificable.');
  return {local:metadataEsLocal(meta),tools:Array.isArray(meta.capabilities)&&meta.capabilities.includes('tools'),verificado:true};
}
export function registrarControlPCerebro(app: Express, autorizado: (r: Request) => boolean, raizActual?: () => string | null, baseLocal='http://127.0.0.1:11434'): void {
  registrarAclaracionesR10(app,autorizado);
  app.post('/api/pcerebro/origen', async(req,res)=>{
    if(!autorizado(req)){res.status(401).json({error:'No autorizado'});return;}
    try{
      if(typeof req.body?.model!=='string'||!req.body.model.trim()){res.status(400).json({error:'Modelo requerido'});return;}
      if(req.body.provider!=='ollama'){res.json({local:false,tools:false,verificado:true});return;}
      res.json(await verificarOrigenModelo(String(req.body.ollamaUrl||baseLocal),req.body.model,String(req.body.ollamaApiKey||'')));
    }catch(e:any){res.status(503).json({local:false,verificado:false,error:String(e.message||e)});}
  });
  app.post('/api/pcerebro/control', (req,res) => {
    if (!autorizado(req)) { res.status(401).json({ error:'No autorizado' }); return; }
    const id = String(req.body?.controlId || '');
    const modo = req.body?.modo;
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(id) || !['chat','agente'].includes(modo) || typeof req.body?.pc !== 'boolean') { res.status(400).json({ error:'Control, modo o estado PC inválido.' }); return; }
    if (!estados.has(id) && estados.size >= 256) { res.status(503).json({error:'Demasiados controles activos; reiniciá la IDE cuando no haya tareas.'}); return; }
    const e: Estado = estados.get(id) || {modo:'chat' as ModoPCerebro,pc:false,generacion:0,controles:new Set<AbortController>()};
    const cambio=e.modo!==modo || e.pc!==(req.body.pc===true);
    e.modo = modo; e.pc = req.body.pc === true;
    if(cambio){e.generacion++;for (const c of e.controles) c.abort(new Error('Cambio de modo o autorización PC.'));}
    estados.set(id,e);
    res.json({ ok:true, modo:e.modo, pc:e.pc, generacion:e.generacion });
  });
  app.use('/api/ai/stream', async (req,res,next) => {
    if (!autorizado(req)) { res.status(401).json({error:'No autorizado'}); return; }
    const id = String(req.body?.controlId || randomUUID());
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(id)) { res.status(400).json({error:'controlId inválido'}); return; }
    const modo = req.body?.perfilEjecucion;
    if (modo !== undefined && !['chat','agente'].includes(modo)) { res.status(400).json({error:'Modo inválido'}); return; }
    if (!estados.has(id) && estados.size >= 256) { res.status(503).json({error:'Límite de controles activos'}); return; }
    const e: Estado = estados.get(id) || {modo:(modo === 'agente' ? 'agente' : 'chat') as ModoPCerebro,pc:req.body.pcMode === true,generacion:0,controles:new Set<AbortController>()};
    estados.set(id,e);
    if (modo !== e.modo || (req.body.pcMode === true) !== e.pc) { res.status(409).json({error:'El modo cambió: reenviá la petición desde el estado actual.'}); return; }
    const c = new AbortController(); e.controles.add(c);
    const limpiar = () => { c.abort(); e.controles.delete(c); };
    res.once('close',limpiar);
    const turno: Turno = {localVerificado:false,toolsNativas:false,estado:e,generacion:e.generacion,control:c,id:randomUUID(),modelo:String(req.body.model || ''),proveedor:String(req.body.provider || ''),hilo:String(req.body.hiloId || ''), raiz:(String(req.body.raizProyecto || "").trim() && raizActual?.() && path.resolve(String(req.body.raizProyecto)).toLowerCase()===path.resolve(raizActual!()!).toLowerCase()) ? raizActual!() : (e.raices?.get(String(req.body.hiloId || "")) ?? null), historia:(Array.isArray(req.body.history)?req.body.history:[]).filter((m:any)=>["user","assistant"].includes(m?.role)&&typeof m.content==="string").map((m:any)=>({role:m.role,content:m.content}))};
    const explicitaR29=raizExplicitaR29(req.body,e.pc);if(explicitaR29)turno.raiz=explicitaR29;
    if(turno.raiz && turno.hilo){e.raices??=new Map();e.raices.set(turno.hilo,turno.raiz);}
    // R15: una orden explícita hacia Windows con OFF termina antes de /api/show,
    // de la cola, de materializar adjuntos y de cualquier inferencia o puente.
    if (!e.pc && esPedidoExternoPC(String(req.body.prompt||''),turno.historia||[])) {
      limpiar(); res.status(403).json({error:'Acceso PC OFF: orden externa bloqueada antes de inferir. El editor y proyecto internos siguen disponibles.'}); return;
    }
    // Sólo una comprobación del servidor concede autorización local; se ignoran flags del cliente.
    if (req.body.provider === 'ollama' && esDireccionLoopback(req.body.ollamaUrl || baseLocal)) {
      try {
        const origen=await verificarOrigenModelo(String(req.body.ollamaUrl||baseLocal),turno.modelo,String(req.body.ollamaApiKey||''),c.signal);turno.localVerificado=origen.local;turno.toolsNativas=origen.tools;
      } catch(e:any) {limpiar();if(!res.headersSent)res.status(503).json({error:'No se pudo verificar el origen local: '+String(e.message||e)+'. No se concedieron permisos ni se cambió el modelo.'});return;}
    }
    if(e.modo==='agente' && typeof req.body.aclaracionTurnoId==='string' && req.body.aclaracionTurnoId.length<=200){
      try {
        const cerrar=abrirAclaracionesR10({id:turno.id,token:req.body.aclaracionTurnoId,controlId:id,hilo:turno.hilo,model:turno.modelo,provider:turno.proveedor,signal:c.signal,
          emitir:(n)=>{if(!res.writableEnded&&!res.destroyed&&res.headersSent)res.write('data: '+JSON.stringify({task:{type:'aclaracion-incorporada',id:n.id,texto:n.texto}})+'\n\n');}});
        res.once('close',cerrar);
      }catch(err:any){limpiar();res.status(409).json({error:err.message});return;}
    }
    contexto.run(turno,()=>next());
  });
}

// La política Chat vive fuera del case evaluado como JavaScript por la valla.
// El puente inyectado vuelve a comprobar autorización/cancelación en cada paso.
export async function escribirPCChat(args: any, puente: (ruta: string, body?: any) => Promise<any>) {
  const destino = typeof args?.path === 'string' ? args.path : '';
  const p = /^[a-z]:[\\/]|^\\\\/i.test(destino) ? path.win32 : path.posix;
  if (!p.isAbsolute(destino)) return {ok:false,error:'Chat requiere destino absoluto explícito.'};
  if (typeof args?.content !== 'string') return {ok:false,error:'Falta contenido textual explícito.'};
  const previo = await puente('/api/fs/list', {path:p.dirname(destino)});
  const entradas = previo?.items || previo?.entries;
  if (!previo?.ok || !Array.isArray(entradas)) return {ok:false,error:'No se pudo verificar el directorio; no se escribe.'};
  if (entradas.some((e:any) => String(typeof e === 'string' ? e : e?.name).toLowerCase() === p.basename(destino).toLowerCase())) return {ok:false,error:'El archivo ya existe: sobrescritura bloqueada en Chat.'};
  // La comprobación previa no es una creación atómica: depende del puente actual.
  const escrito = await puente('/api/fs/write', {path:destino,content:args.content});
  if (!escrito?.ok) return {...escrito,ok:false};
  const leido = await puente('/api/fs/read', {path:destino});
  const verificado = leido?.ok === true && leido.content === args.content;
  return {ok:verificado,path:destino,verificado,...(verificado ? {} : {error:'Escritura realizada pero no verificada.'})};
}
