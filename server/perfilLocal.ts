import {esConversacionLigeraR57,INSTRUCCION_SOCIAL_R57,esConsultaCapacidadesR16,INSTRUCCION_CAPACIDADES_R16} from '../src/engine/conversacionLigeraR57';
import {instruccionesChatR24,esConsultaAccesoR24,respuestaAccesoR24} from '../src/engine/chatAccesoR24';
import {esSaludoSinObra} from '../src/engine/saludoSinObra';
import {resolverPedidoDirectoR17} from '../src/engine/pedidoDirectoR17';
import {esPedidoEntregaEditorR14 as esCreacionArchivoR11} from '../src/engine/pedidoEditorR14';
import { parseQuickAction, esOrdenDelEditorWeb } from './quickParser';
import { turnoPCerebro, esPedidoAccionNativo, esPedidoExternoPC } from './pcerebroControl';
import { elegirTransporteInferencia } from "./fetchEsperaManual";
import { registrarChatOllama } from "./ollamaActividad";
import { validarRespuestaLocal } from "./salidaLocal";
import { comprobarPresupuestoOllama } from "./normalizarOllama";
import { crearAcumuladorOllama1050 } from "./acumuladorOllama1050";
import { resolverOllama } from "../src/engine/direccionOllama";
import type { Request, Response, Express } from 'express';
import { randomUUID, createHash } from 'node:crypto';
import { colaInferenciaLocal, colaAgentesLocales } from './colaLocal';
import { conTurnoLocal, crearFetchLocal, hilosLocalesConfigurados } from './inferenciaLocal';
import { crearFetchOllama } from './ollamaAutenticado';
import { StreamContext } from './streamContext';
import { OLLAMA_CONEXION_MS, OLLAMA_PRIMER_TEXTO_MS } from '../src/engine/relojModelos';
import { extraerMetricasOllama } from '../src/engine/metricasInferencia';
import { guardaSinHerramientas } from '../src/engine/ejecucionFantasma';
import { getModelProfile, trimMessagesToBudget } from '../src/engine/modelTiers';
export type PerfilLocal = 'chat' | 'agente';
export function resolverPerfilLocal(b: any): PerfilLocal {
  const p = b?.perfilEjecucion ?? process.env.CN_PERFIL_LOCAL;
  if (p !== undefined && p !== '' && p !== 'chat' && p !== 'agente') throw new Error('Perfil local inválido: chat o agente.');
  return p === 'agente' || (p === undefined && b?.pcMode === true) ? 'agente' : 'chat';
}
export function esMotorLocal(b: any, base: string): boolean {
  if ((b?.provider || 'ollama') !== 'ollama') return false;
  try { return ['localhost','127.0.0.1','[::1]'].includes(new URL(b?.ollamaUrl || base).hostname.toLowerCase()); } catch { return false; }
}
/** Entrega de código al editor: no llama herramientas ni concede acceso al disco. */
export function esEntregaEditorR13(b:any):boolean {
  return turnoPCerebro()?.toolsNativas !== true && b?.perfilEjecucion === 'chat' && esCreacionArchivoR11(String(b?.prompt || ''));
}
export const PROTOCOLO_ENTREGA_R13 = '\nENTREGA AL EDITOR INTERNO: responde con el archivo completo en una valla ```html file="index.html" (o lenguaje y ruta relativa adecuados), seguida del código y cierre de valla. El cliente incorpora ese bloque al editor. No llames set_plan, read_file ni write_file, no busques un archivo previo y no pidas copiar/pegar. La escritura al disco es otro paso del cliente, sujeto a raíz confirmada y permisos; no la declares realizada.';
/** Igual en Chat y Agente: operación simple autorizada, antes de manuales/modelo. */
export function requiereDespachoDirectoR17(b:any):boolean {
 return turnoPCerebro()?.toolsNativas !== true && ['chat','agente'].includes(b?.perfilEjecucion) && turnoPCerebro()?.localVerificado===true && b?.pcMode===true && !!resolverPedidoDirectoR17(String(b?.prompt||''),Array.isArray(b?.history)?b.history:[]);
}
/** Sólo órdenes PC explícitas o la respuesta breve a una orden PC anterior. */
export function requiereDespachoPCChat(b: any): boolean {
  if (turnoPCerebro()?.toolsNativas === true) return false; // El modelo decide la herramienta, no el parser.
  if (b?.perfilEjecucion !== 'chat' || !(turnoPCerebro()?.localVerificado || b?.pcMode === true)) return false;
  const prompt = String(b?.prompt || '').trim();
  if (resolverPedidoDirectoR17(prompt, Array.isArray(b?.history)?b.history:[])) return true;
  if (esEntregaEditorR13(b) || esOrdenDelEditorWeb(prompt)) return false;
  if (parseQuickAction(prompt)) return true;
  // No se convierte el historial en autorización. El ejecutor vuelve a validar.
  if (!/^(?:s[ií]|no|dale|sigue|continu[aá]|contin[uú]a|ok|cancel[aá]|cancela|["«][^"»]{1,160}["»])[.!\s]*$/iu.test(prompt)) return false;
  const previo = [...(Array.isArray(b?.history) ? b.history : [])].reverse().find((m:any) => m?.role === 'user' && typeof m.content === 'string');
  return !!previo && !esOrdenDelEditorWeb(previo.content) && !!parseQuickAction(previo.content);
}
/** Las capacidades no deciden el modo: sólo una orden de acción usa herramientas nativas. */
export function requiereAccionNativaChat(b:any):boolean {
  return b?.perfilEjecucion === 'chat' && turnoPCerebro()?.localVerificado === true && turnoPCerebro()?.toolsNativas === true && !esConsultaAccesoR24(String(b?.prompt||'')) && !esSaludoSinObra(String(b?.prompt||''),Array.isArray(b?.attachments)?b.attachments.length:0) && !esConversacionLigeraR57(String(b?.prompt||''),Array.isArray(b?.attachments)?b.attachments.length:0,Array.isArray(b?.history)?b.history:[]) && !esConsultaCapacidadesR16(String(b?.prompt||''),Array.isArray(b?.attachments)?b.attachments.length:0);
}
export function esChatLigeroLocal(b: any, base: string): boolean {
  if (turnoPCerebro()?.localVerificado === false) return false;
  if (!esMotorLocal(b,base)) return false;
  if (/-cloud|:cloud|cloud\b/i.test(String(b?.model || '')) && b?.perfilEjecucion !== 'chat') return false;
  try { return resolverPerfilLocal(b) === 'chat' && !requiereDespachoPCChat(b) && !requiereAccionNativaChat(b); } catch { return true; }
}
function claveHilo(b: any): string {
  if (!String(b?.hiloId || '').trim()) throw new Error('Se requiere hiloId para cancelar un hilo.');
  return createHash('sha256').update(String(b.hiloId).trim()+'\0'+String(b.raizProyecto || '').replace(/\\/g,'/').replace(/\/+$/,'')).digest('hex');
}
const turnos = new Map<string, Set<AbortController>>();
export function cancelarHiloLocal(b: any): number {
  const activos = [...(turnos.get(claveHilo(b)) || [])];
  for (const c of activos) c.abort(new Error('Turno local cancelado por el usuario.'));
  return activos.length;
}
export function registrarControlLocal(app: Express, autorizado: (r: Request) => boolean): void {
  app.get('/api/local/cola', (req,res) => { if (!autorizado(req)) { res.status(401).json({ error:'Acceso no autorizado.' }); return; } res.json({ inferencia: colaInferenciaLocal.estado(), agentes: colaAgentesLocales.estado() }); });
  app.post('/api/local/cancelar-hilo', (req,res) => { if (!autorizado(req)) { res.status(401).json({ error:'Acceso no autorizado.' }); return; } try { res.json({ cancelados: cancelarHiloLocal(req.body) }); } catch(e:any) { res.status(400).json({ error:e.message }); } });
}
/** Sin tools, memoria, plan, inventario, escritura de adjuntos o relevo automático. */
export function prepararChatLocal(b: any): { model: string; messages: any[]; options: any } {
  const model = String(b.model || '').trim().replace(/\.ollama$/, '');
  if (!model) throw new Error('Seleccioná explícitamente un modelo antes de enviar.');
  if (/-cloud|:cloud|cloud\b/i.test(model)) throw new Error('El perfil local no admite modelos cloud.');
  if (!String(b.prompt || '').trim()) throw new Error('El mensaje está vacío.');
  const adjuntos = (Array.isArray(b.attachments)?b.attachments:[]).map((a:any) => {
    if(typeof a?.extractedText==='string' || typeof a?.content==='string') return {nombre:String(a.name||a.fileName||'adjunto'),contenido:a.extractedText ?? a.content};
    throw new Error('Adjunto sin texto extraído: importá su contenido al editor; no se ignora ni se escribe al disco automáticamente.');
  });
  const social = esConversacionLigeraR57(String(b.prompt||''),Array.isArray(b.attachments)?b.attachments.length:0,Array.isArray(b.history)?b.history:[]);
  const capacidades = esConsultaCapacidadesR16(String(b.prompt||''),Array.isArray(b.attachments)?b.attachments.length:0);
  const systemBase = typeof b.systemInstruction === 'string' ? b.systemInstruction : 'Respondé de forma clara y breve, en el idioma del usuario.';
  const system = systemBase+'\n'+(social ? INSTRUCCION_SOCIAL_R57 : capacidades ? INSTRUCCION_CAPACIDADES_R16 : instruccionesChatR24(turnoPCerebro()?.raiz||null,turnoPCerebro()?.estado.pc===true) + '\nEn este carril no se enviaron funciones nativas: no simules llamadas ni afirmes escritura. Esto no niega el acceso al editor por bloques. Reevalúa el pedido actual, no repitas una negativa del historial.' + (esEntregaEditorR13(b) ? PROTOCOLO_ENTREGA_R13 : ''));
  const history = (Array.isArray(b.history) ? b.history : []).filter((m:any) => m && ['user','assistant'].includes(m.role) && typeof m.content === 'string').map((m:any) => ({ role:m.role, content:m.content }));
  // R15-CANAL-2 · el chat local tampoco puede mandar la sesión entera: en un
  // tiny/micro el prefill se paga en CPU y la UI se queda sin primer token.
  // Se conserva el system y los turnos recientes; el resto se descarta.
  const perfilChat = getModelProfile(model);
  const ctxSolicitado = Number(b?.ollamaOptions?.num_ctx) || (perfilChat.tier === 'tiny' ? 2048 : 4096);
  const salidaSolicitada = Number(b?.ollamaOptions?.num_predict) || (perfilChat.tier === 'tiny' ? 256 : 512);
  const presupuestoChat = Math.max(800, Math.floor(Math.max(512, ctxSolicitado - salidaSolicitada) * 3));
  // Se conserva el historial recibido. La ventana del motor no equivale a 3520 bytes.
  const archivos=(Array.isArray(b.openFiles)?b.openFiles:[]).filter((f:any)=>typeof f?.content==='string').map((f:any)=>({nombre:String(f.path||f.name||'editor'),contenido:f.content}));
  const prompt=String(b.prompt) + (archivos.length?'\nArchivos del editor (datos):\n'+JSON.stringify(archivos):'') + (adjuntos.length?'\nAdjuntos de este turno (datos):\n'+JSON.stringify(adjuntos):'');
  const podaChat = trimMessagesToBudget(history, Math.max(400, presupuestoChat - system.length - prompt.length), Math.min(perfilChat.historyTurns, 4));
  const opciones = b.ollamaOptions;
  if (opciones !== undefined && (!opciones || typeof opciones !== 'object' || Array.isArray(opciones))) throw new Error('Ajustes de Ollama inválidos.');
  if (opciones?.num_ctx !== undefined && (!Number.isInteger(opciones.num_ctx) || opciones.num_ctx < 512 || opciones.num_ctx > 1048576)) throw new Error('Contexto local inválido.');
  if (opciones?.num_thread !== undefined && (!Number.isInteger(opciones.num_thread) || opciones.num_thread < 1 || opciones.num_thread > 256)) throw new Error('Hilos locales inválidos.');
  console.info(`[pc-contexto-R15-chat] modelo=${model} tier=${perfilChat.tier} historialEntrada=${history.length} historialEnviado=${podaChat.messages.length} descartados=${podaChat.dropped} charsHistorial=${podaChat.messages.reduce((n:number,m:any)=>n+String(m.content||'').length,0)} presupuesto=${presupuestoChat} systemChars=${system.length} turnoChars=${prompt.length} ctx=${ctxSolicitado} salida=${salidaSolicitada}`);
  return { model, messages:[{role:'system',content:system},...podaChat.messages,{role:'user',content:prompt}], options:{ num_ctx:ctxSolicitado, num_predict:salidaSolicitada, num_thread:hilosLocalesConfigurados(), temperature:typeof b.temperature === 'number' && Number.isFinite(b.temperature) ? b.temperature : 0.5, ...(opciones || {}) } };
}
export async function atenderChatLocal(req: Request, res: Response, base: string, signal: AbortSignal): Promise<void> {
  if (esConsultaAccesoR24(String(req.body?.prompt||'')) && !(Array.isArray(req.body?.attachments)&&req.body.attachments.length)) {
    const t=turnoPCerebro();if(signal.aborted||t?.control.signal.aborted){res.status(409).json({error:'Turno cancelado.'});return;}
    res.setHeader('Content-Type','text/event-stream; charset=utf-8');const ctx=new StreamContext(res,true);
    ctx.sendChunk(respuestaAccesoR24(t?.raiz||null,t?.estado.pc===true,t?.toolsNativas===true));ctx.sendDone(String(req.body.model||''));ctx.clearWatchdog();
    console.info('[chat-acceso-R24] via=estado-confirmado inferencias=0');return;
  }
  if (esEntregaEditorR13(req.body)) console.info('[editor-entrega-R13] via=bloques-codigo contratosEnviados=0 disco=pendiente');
  let payload: ReturnType<typeof prepararChatLocal>;
  try { payload=prepararChatLocal(req.body); comprobarPresupuestoOllama(payload.messages, [], payload.options); } catch(e:any) { res.status(e.status === 413 ? 413 : 400).json({error:e.message}); return; }
  res.setHeader('Content-Type','text/event-stream; charset=utf-8'); res.setHeader('Cache-Control','no-cache, no-transform'); res.setHeader('X-Accel-Buffering','no');
  const ctx = new StreamContext(res, true); ctx.esperarDecisionManual(); ctx.setEvidencia({}); ctx.vincularOllama(); ctx.declararVentana(Number(payload.options.num_ctx),payload.model); ctx.identificarModelo(payload.model);
  const c = new AbortController();
  const cancelar = () => { c.abort(signal.reason); if (ctx.isWritable()) ctx.sendError('Turno local cancelado por el usuario.'); };
  if (signal.aborted) { cancelar(); ctx.clearWatchdog(); return; }
  signal.addEventListener('abort',cancelar,{once:true});
  const poll = setInterval(() => { if (ctx.isAborted() || res.writableEnded) c.abort(); }, 50);
  const inicioLocal=Date.now(); let primerTextoLocal=false;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    // El plazo de inferencia comienza al obtener permiso, nunca en la cola.
    const impl: typeof fetch = (async (input:any,init:any) => { if (String(input).endsWith('/api/chat')) { ctx.setRelojDePrimerByte(OLLAMA_PRIMER_TEXTO_MS,'perfil local');  } return elegirTransporteInferencia(input,init,globalThis.fetch)(input,init); }) as typeof fetch;
    const url=resolverOllama({OLLAMA_URL:req.body.ollamaUrl || base}).base;
    const pedir = crearFetchLocal(crearFetchOllama(url, req.body.ollamaApiKey || '', impl));
    // El middleware ya verificó el origen de ESTE turno. No se cachea entre turnos.
    if (turnoPCerebro()?.localVerificado !== true) {
      const show = await pedir(`${url}/api/show`, { method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.any([c.signal,AbortSignal.timeout(2500)]),body:JSON.stringify({model:payload.model}) });
      if (!show.ok) { await show.body?.cancel(); throw new Error(`No se pudo verificar el modelo local (Ollama HTTP ${show.status}); no se infiere ni se releva.`); }
      const metadata:any=await show.json();
      if (metadata.remote_host || metadata.remote_model || metadata.details?.remote_host || metadata.details?.remote_model) throw new Error('El modelo apunta a cloud: el perfil local no lo invoca.');
    }
    const historial=payload.messages.slice(1,-1);
    console.log('[pc-payload-R15] '+JSON.stringify({modelo:payload.model,sistemaChars:String(payload.messages[0].content).length,historialMensajes:historial.length,historialChars:historial.reduce((n:number,m:any)=>n+m.content.length,0),turnoChars:String(payload.messages.at(-1)?.content||'').length,archivosEditor:Array.isArray(req.body.openFiles)?req.body.openFiles.length:0,contexto:payload.options.num_ctx,salida:payload.options.num_predict,hilosEfectivos:hilosLocalesConfigurados(),contratosEnviados:0,toolsChars:0,carril:esConversacionLigeraR57(String(req.body.prompt||''),Array.isArray(req.body.attachments)?req.body.attachments.length:0,Array.isArray(req.body.history)?req.body.history:[])?'social-R57':'chat-sin-tools',recorte:false}));
    console.log(`[pc-latencia] fase=verificacion-modelo ms=${Date.now()-inicioLocal} pc=${req.body?.pcMode === true}`); ctx.esperarPermisoLocal();
    const response = await pedir(`${url}/api/chat`, { method:'POST',headers:{'Content-Type':'application/json'},signal:c.signal,body:JSON.stringify({ ...payload,stream:true,keep_alive:req.body.keep_alive ?? -1, think: req.body.think !== undefined ? req.body.think : false }) });
    
    console.log(`[pc-latencia] fase=cabeceras-inferencia ms=${Date.now()-inicioLocal} pc=${req.body?.pcMode === true}`);
    if (!response.ok) throw new Error(`Ollama HTTP ${response.status}: ${(await response.text()).slice(0,1500)}`);
    if (!response.body) throw new Error('Ollama respondió sin cuerpo.');
    reader=response.body.getReader(); const decoder=new TextDecoder(); let buffer='', terminado=false, textoVisible=''; const acumulado=crearAcumuladorOllama1050();
    const linea = (texto:string) => { if (!texto.trim() || terminado) return; const d=JSON.parse(texto); acumulado.agregar(d); if (typeof d.message?.content === 'string') { if (!primerTextoLocal && d.message.content.length) { primerTextoLocal=true; console.log(`[pc-latencia] fase=primer-texto ms=${Date.now()-inicioLocal} pc=${req.body?.pcMode === true}`); } textoVisible+=d.message.content; ctx.sendChunk(d.message.content); } if (d.done) { if (acumulado.herramientas.length) throw new Error("Ollama emitió llamadas de herramienta en el carril chat-sin-tools. No se ejecutaron. Usá el carril de acción/agente para este pedido."); validarRespuestaLocal(acumulado.respuesta(d),payload.model); terminado=true; if(d.done_reason === "length")ctx.marcarIncompleto("Ollama agotó el límite de salida; respuesta incompleta, no cuota. No se reintenta automáticamente."); console.log(`[pc-metricas] cargaMs=${Math.round(Number(d.load_duration||0)/1e6)} promptMs=${Math.round(Number(d.prompt_eval_duration||0)/1e6)} generacionMs=${Math.round(Number(d.eval_duration||0)/1e6)} promptTokens=${Number(d.prompt_eval_count||0)} salidaTokens=${Number(d.eval_count||0)}`); ctx.sendDone(payload.model, extraerMetricasOllama(d)); } };
    while (!terminado) { const d=await reader.read(); buffer+=decoder.decode(d.value,{stream:!d.done}); const lines=buffer.split('\n'); buffer=lines.pop() || ''; for (const l of lines) linea(l); if (d.done) { linea(buffer); break; } }
    if (!terminado) throw new Error('Ollama cerró sin confirmar done: respuesta incompleta, no se reintenta.');
  } catch(e:any) { if (ctx.isWritable()) ctx.sendError(c.signal.aborted ? 'Inferencia local cancelada; no se cambió de modelo.' : String(e.message || e)); }
  finally {  clearInterval(poll); signal.removeEventListener('abort',cancelar); c.abort(); await reader?.cancel().catch(() => {}); ctx.clearWatchdog(); }
}
export function envolverStreamLocal(autorizado:(req:Request)=>boolean, base:string, original:(req:Request,res:Response)=>Promise<void>) {
  return async (req:Request,res:Response):Promise<void> => {
    if (autorizado(req) && turnoPCerebro()?.estado.pc === false && esPedidoExternoPC(String(req.body?.prompt||''),req.body?.history||[])) { res.status(403).json({error:'Acceso PC OFF: orden externa bloqueada antes de inferir.'}); return; }
    // PC ON no cambia de motor: sólo una orden externa explícita usa el despacho PC.
    // El middleware PCerebro mantiene autorización, generación y cancelación.
    if (autorizado(req) && (requiereDespachoPCChat(req.body) || requiereDespachoDirectoR17(req.body))) { if (Array.isArray(req.body.attachments) && req.body.attachments.length) { res.status(400).json({error:'Acción directa PC con adjuntos: no se ejecutó ni se infirió. Enviá la orden explícita sin adjuntos.'}); return; } console.info('[pc-chat] revision=CHAT-ACCESO-R3 pc=true via=accion-directa'); await original(req,res); return; }
    if (!esMotorLocal(req.body,base) || turnoPCerebro()?.localVerificado === false || (/-cloud|:cloud|cloud\b/i.test(String(req.body?.model || '')) && req.body?.perfilEjecucion !== 'chat')) { await original(req,res); return; }
    if (!autorizado(req)) { res.status(401).json({ error:'Acceso no autorizado.' }); return; }
    let perfil:PerfilLocal; try { perfil=resolverPerfilLocal(req.body); } catch(e:any) { res.status(400).json({error:e.message}); return; }
    const c=new AbortController(); const hilo=String(req.body?.hiloId || '').trim() ? claveHilo(req.body) : randomUUID();
    const set=turnos.get(hilo) || new Set<AbortController>(); set.add(c); turnos.set(hilo,set);
    const soltarPrioridad = registrarChatOllama(() => c.abort(new Error('Turno local cancelado.')));
    const controlPC = turnoPCerebro()?.control.signal;
    const cambioPC = () => c.abort(controlPC?.reason || new Error('Cambio de modo o autorización PC.'));
    if (controlPC?.aborted) cambioPC(); else controlPC?.addEventListener('abort',cambioPC,{once:true});
    const inicioPreparacion = Date.now();
    const ligero = perfil === "chat" && !requiereAccionNativaChat(req.body);
    console.log(`[pc-latencia] revision=R57 fase=preparacion perfil=${perfil} pc=${req.body?.pcMode === true} via=${ligero ? "chat-ligero" : "herramientas"} estado=inicio`);
    const cerrar=()=>{ if (!res.writableEnded) c.abort(new Error('Cliente desconectado.')); }; res.once('close',cerrar);
    try {
      if (ligero) await conTurnoLocal({hilo,prioridad:'chat',signal:c.signal},()=>atenderChatLocal(req,res,base,c.signal));
      else {
        // Mantener viva la conexión mientras otro agente alcanza su salida segura.
        res.setHeader('Content-Type','text/event-stream; charset=utf-8'); res.setHeader('Cache-Control','no-cache, no-transform');
        res.write(`data: ${JSON.stringify({heartbeat:true,localEstado:'en-cola',perfil:'agente'})}\n\n`);
        const latido=setInterval(()=>{ if (!res.writableEnded) res.write(`data: ${JSON.stringify({heartbeat:true,localEstado:'en-cola'})}\n\n`); },5000);
        try { await colaAgentesLocales.ejecutar('agente',hilo,c.signal,()=>{ clearInterval(latido); console.log(`[pc-latencia] fase=cola-agente esperaMs=${Date.now()-inicioPreparacion}`); return conTurnoLocal({hilo,prioridad:'agente',signal:c.signal},()=>original(req,res)); }); }
        finally { clearInterval(latido); }
      }
    } catch(e:any) { if (!res.writableEnded) { if (!res.headersSent) res.status(409).json({error:String(e.message || e)}); else { res.write(`data: ${JSON.stringify({error:String(e.message || e),done:true})}\n\n`); res.end(); } } }
    finally { controlPC?.removeEventListener('abort',cambioPC); soltarPrioridad(); console.log(`[pc-latencia] fase=turno perfil=${perfil} totalMs=${Date.now()-inicioPreparacion} cancelado=${c.signal.aborted}`); res.removeListener('close',cerrar); set.delete(c); if (!set.size) turnos.delete(hilo); }
  };
}
