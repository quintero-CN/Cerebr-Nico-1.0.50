/**
 * pcerebroNativo — el bucle agéntico como función nativa de Cerebrónico
 * ======================================================================
 * Une tres cosas que ya existen en el proyecto y que hasta ahora no se hablaban:
 *   · el bucle acotado (pcerebroAgente.ts),
 *   · el turno autorizado (turnoPCerebro / motivoBloqueoPCerebro),
 *   · el ejecutor real del puente (/api/fs/*, /api/exec, inspeccionar web).
 *
 * Regla: el modelo PROPONE una acción por vez; acá se traduce al contrato del
 * ejecutor (`intent/path/content`), se comprueban permisos y cancelación ANTES
 * de tocar nada, y se emite progreso en cada paso para que la UI no parezca
 * congelada durante el prefill.
 *
 * Todo lo del proyecto se inyecta (`DepsNativo`): este archivo no importa
 * pcerebro.ts ni pcerebroControl.ts, así que no adivina nombres ni firmas.
 * Se compila y se prueba solo, y se conecta pasando las funciones reales.
 */
import path from 'node:path';
import {
  bucleAgente, aIntencionPCerebro, bloqueoPorPermiso, sistemaContrato, ESQUEMA_ACCION,
  PERMISOS_TURNO_SIN_PC,
  type AccionPCerebro, type PermisosPCerebro, type ResultadoBucle,
} from './pcerebroAgente';

export interface EventoProgreso {
  tipo: 'inicio' | 'paso' | 'fin' | 'error' | 'generacion';
  detalle: string;
  paso?: number;
  accion?: string;
  ok?: boolean;
}

export interface DepsNativo {
  /** Llamada al puente: (ruta, cuerpo, plazoMs) → JSON. Debe rechazar si no hay puente. */
  puente: (ruta: string, cuerpo?: unknown, plazoMs?: number) => Promise<any>;
  /** Resuelve Desktop/Documents/Downloads y rutas absolutas; lanza si intenta escapar. */
  resolverRuta: (raw: string, raiz: string) => string;
  /** Motivo por el que el turno no puede seguir, o null. */
  bloqueo: () => string | null;
  /** Cancelación del turno (AbortSignal del control). */
  cancelado: () => boolean;
  /** Progreso hacia la UI. En el servidor real: ctx.sendTaskEvent. */
  progreso: (evento: EventoProgreso) => void;
  /** Anotación en el espejo vivo del turno. */
  anotar?: (texto: string) => void;
  /** Inspección web nativa; si falta, `web` se rechaza en vez de inventarse. */
  inspeccionarWeb?: (url: string) => Promise<{ completo: boolean; resumen: string }>;
  /** Invocador del proveedor cloud del turno. */
  razonarCloud?: (p: { sistema: string; usuario: string; modelo: string; proveedor: string; senal?: AbortSignal }) => Promise<string>;
  /** fetchInferenciaLocal del proyecto: respeta la cola local. Si falta, se usa fetch. */
  fetchLocal?: (url: string, init: RequestInit) => Promise<Response>;
  validarAccion?: (accion:AccionPCerebro) => string | null;
  /** Cancelación que se pasa al transporte. */
  senal?: AbortSignal;
}

export interface ConfigNativo {
  historia?: Array<{role:string;content:string}>;
  raiz: string;
  proveedor?: string;
  modelo?: string;
  /** URL base de Ollama. */
  ollamaUrl?: string;
  /** Modelo local por defecto si el turno no trae uno. */
  modeloLocal?: string;
  /** Contexto del bucle local. Acotado a propósito: cada paso paga prefill. */
  numCtx?: number;
  numPredict?: number;
  maxPasos?: number;
  permisos?: PermisosPCerebro;
  /** Compacta cada observación antes de devolverla al modelo. */
  topeObservacion?: number;
}

export interface ResultadoNativo {
  estado: ResultadoBucle['estado'];
  motivo: string;
  texto: string;
  pasos: number;
  bucle: ResultadoBucle;
}

/** Consume Ollama sin exponer ni ejecutar JSON parcial. El cierre NDJSON debe estar confirmado. */
export async function leerRespuestaNativa(resp:Response, progreso:(caracteres:number)=>void, senal?:AbortSignal, cancelado:()=>boolean=()=>false):Promise<string>{
  const guardia=()=>{if(senal?.aborted||cancelado())throw new Error('Turno cancelado durante la generación.');};
  guardia();
  const tipo=resp.headers?.get('content-type')||'';
  if(!resp.body||!/ndjson|jsonl/i.test(tipo)){
    const d:any=await resp.json();guardia();if(d.error)throw new Error(String(d.error));
    if(d.done===false)throw new Error('Ollama no confirmó el cierre de la respuesta.');
    return String(d?.message?.content??'');
  }
  const reader=resp.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let pendiente='',texto='',terminado=false;
  const abortar=()=>{void reader.cancel().catch(()=>{});};
  senal?.addEventListener('abort',abortar,{once:true});
  const linea=(raw:string)=>{
    if(!raw.trim())return;guardia();const d=JSON.parse(raw);
    if(d.error)throw new Error(String(d.error));
    const parte=d?.message?.content;
    if(parte!==undefined&&typeof parte!=='string')throw new Error('Contenido de Ollama inválido.');
    if(parte){texto+=parte;if(texto.length>131072)throw new Error('Respuesta nativa excede el límite seguro.');progreso(texto.length);}
    if(d.done===true)terminado=true;
  };
  try{
    while(!terminado){
      guardia();const r=await reader.read();guardia();
      if(r.done){pendiente+=decoder.decode();if(pendiente.trim())linea(pendiente);break;}
      pendiente+=decoder.decode(r.value,{stream:true});
      if(pendiente.length>262144)throw new Error('Registro de Ollama demasiado grande.');
      let n:number;while(!terminado&&(n=pendiente.indexOf('\n'))>=0){linea(pendiente.slice(0,n));pendiente=pendiente.slice(n+1);}
    }
    guardia();if(!terminado)throw new Error('Ollama cerró el flujo sin confirmar done: no se ejecuta el JSON parcial.');
    return texto;
  }finally{senal?.removeEventListener('abort',abortar);try{await reader.cancel();}catch{}reader.releaseLock();}
}

const LIMITE_CTX = (v: number | undefined, d: number) => Math.max(1024, Math.min(v ?? d, 8192));

/** Local si el turno lo es, o si el nombre del modelo lo delata. */
export function esTurnoLocal(proveedor?: string, modelo?: string): boolean {
  const p = String(proveedor || '').toLowerCase();
  const m = String(modelo || '').toLowerCase();
  if (/-cloud(?::|$)/i.test(m))return false;
  if (p) return p.includes('ollama') || p.includes('local');
  return m.includes('cerebronico') || m.includes('qwen') || m.includes(':0.8b') || m.includes('lfm');
}

/** Traduce una acción al cuerpo que espera el puente. Nunca inventa campos. */
export function cuerpoDeAccion(accion: AccionPCerebro, destino: string): { ruta: string; cuerpo: unknown } | null {
  const intencion = aIntencionPCerebro(accion);
  if (!intencion) return null;
  switch (intencion.intent) {
    case 'list': return { ruta: '/api/fs/list', cuerpo: { path: destino } };
    case 'read': return { ruta: '/api/fs/read', cuerpo: { path: destino } };
    case 'write': return { ruta: '/api/fs/write', cuerpo: { path: destino, content: intencion.content ?? '' } };
    case 'mkdir': return { ruta: '/api/fs/mkdir', cuerpo: { path: destino, require_new: true } };
    case 'delete': return { ruta: '/api/fs/delete', cuerpo: { path: destino } };
    case 'exec': return { ruta: '/api/exec', cuerpo: { command: intencion.command, cwd: destino } };
    default: return null;
  }
}

/**
 * Ejecuta el bucle nativo. Devuelve null cuando el turno no está autorizado o
 * cuando el modelo no propuso ninguna acción: en los dos casos el llamador debe
 * seguir con su flujo normal (CerebroSesionPCerebro), sin bloquear la cola.
 */
export async function ejecutarPCerebroNativo(
  prompt: string,
  deps: DepsNativo,
  cfg: ConfigNativo,
): Promise<ResultadoNativo | null> {
  const bloqueo = deps.bloqueo();
  if (bloqueo || deps.cancelado()) return null;

  const local = esTurnoLocal(cfg.proveedor, cfg.modelo);
  const modelo = local
    ? String(cfg.modelo || cfg.modeloLocal || 'cerebronico-pcerebro:0.8b')
    : String(cfg.modelo || '');
  const numCtx = LIMITE_CTX(cfg.numCtx, local ? 4096 : 8192);
  const numPredict = Math.max(32, Math.min(cfg.numPredict ?? 200, 512));
  const tope = Math.max(200, Math.min(cfg.topeObservacion ?? 1500, 6000));
  const permisos = cfg.permisos || PERMISOS_TURNO_SIN_PC;
  const emitir = (e: EventoProgreso) => { try { deps.progreso(e); } catch { /* la UI no puede tumbar el turno */ } };

  const preguntar = async (instruccion: string): Promise<string> => {
    const b = deps.bloqueo();
    if (b) throw new Error(b);
    if (deps.cancelado()) throw new Error('Turno cancelado.');
    if (local) {
      const hacer = deps.fetchLocal || ((u: string, i: RequestInit) => fetch(u, i));
      const resp = await hacer(String(cfg.ollamaUrl || 'http://127.0.0.1:11434') + '/api/chat', {
        method: 'POST',
        signal: deps.senal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelo,
          stream: true,
          think: false,
          keep_alive: -1,
          format: ESQUEMA_ACCION,
          options: { temperature: 0, num_predict: numPredict, num_ctx: numCtx, num_thread:3 },
          messages: [
            { role: 'system', content: sistemaContrato() },
            { role: 'user', content: instruccion },
          ],
        }),
      } as RequestInit);
      if (!resp.ok) { await resp.body?.cancel(); throw new Error('Ollama HTTP ' + resp.status); }
      let ultima=-Infinity;const inicio=Date.now();
      return leerRespuestaNativa(resp,n=>{const ahora=Date.now();if(ahora-ultima>=250){ultima=ahora;emitir({tipo:'generacion',detalle:`Generando acción · ${n} caracteres recibidos · ${ahora-inicio} ms`});}},deps.senal,deps.cancelado);
    }
    if (!deps.razonarCloud) throw new Error('Proveedor cloud sin invocador configurado.');
    return deps.razonarCloud({
      sistema: sistemaContrato(), usuario: instruccion,
      modelo, proveedor: String(cfg.proveedor || ''), senal: deps.senal,
    });
  };

  const ejecutar = async (accion: AccionPCerebro): Promise<{ ok: boolean; salida: string }> => {
    const b = deps.bloqueo();
    if (b) return { ok: false, salida: b };
    if (deps.cancelado()) return { ok: false, salida: 'Turno cancelado.' };
    const rechazo = deps.validarAccion?.(accion) || bloqueoPorPermiso(accion, permisos);
    if (rechazo) return { ok: false, salida: 'Rechazado: ' + rechazo };
    if (accion.accion === 'escribir' && !(accion.args.texto || '').trim()) {
      return { ok: false, salida: 'Escritura rechazada: texto vacío.' };
    }
    let destino = cfg.raiz;
    try {
      const raw=accion.accion === "ejecutar" ? accion.args.cwd : accion.args.ruta;
      if (raw) destino = deps.resolverRuta(raw, cfg.raiz);
    } catch (e: any) {
      return { ok: false, salida: 'Ruta rechazada: ' + String(e?.message || e) };
    }
    if (accion.accion === 'web') {
      if (!deps.inspeccionarWeb) return { ok: false, salida: 'Inspección web no disponible en este turno.' };
      try {
        const info = await deps.inspeccionarWeb(accion.args.url || destino);
        return { ok: info.completo, salida: String(info.resumen || '').slice(0, tope) };
      } catch (e: any) { return { ok: false, salida: String(e?.message || e) }; }
    }
    const envio = cuerpoDeAccion(accion, destino);
    if (!envio) return { ok: false, salida: 'Acción sin ejecutor: ' + accion.accion };
    const guardia = () => { const motivo=deps.bloqueo();if(motivo||deps.cancelado())throw new Error(motivo||'Turno cancelado.'); };
    const pedir = async(ruta:string,cuerpo?:unknown,plazo=10000) => {guardia();const resultado=await deps.puente(ruta,cuerpo,plazo);guardia();return resultado;};
    let r: any;
    try {
      if(accion.accion==='escribir'){
        // Misma protección de la L2: nunca sobrescribir por decisión del modelo.
        const p = /^[a-z]:|^\\/i.test(destino)?path.win32:path.posix;
        const previo=await pedir('/api/fs/list',{path:p.dirname(destino)});
        const entradas=previo?.items||previo?.entries;
        if(previo?.ok!==true||!Array.isArray(entradas))return {ok:false,salida:'Directorio sin listado verificable; no se escribe.'};
        if(entradas.some((e:any)=>String(typeof e==='string'?e:e?.name).toLowerCase()===p.basename(destino).toLowerCase()))return {ok:false,salida:'El destino ya existe: sobrescritura bloqueada.'};
      }
      r = await pedir(envio.ruta, envio.cuerpo, accion.accion === 'ejecutar' ? 30000 : 10000);
    }
    catch (e: any) { return { ok: false, salida: 'Puente sin respuesta: ' + String(e?.message || e) }; }
    if (!r || r.ok !== true) return { ok: false, salida: String(r?.error || 'El puente no confirmó la operación.') };
    if (accion.accion === 'listar') {
      const items = (r.items || r.entries || []).map((e: any) => typeof e === 'string' ? e : `${e.name}${e.isDirectory || e.is_dir ? '/' : ''}`);
      return { ok: true, salida: (items.join('\n') || '(vacío)').slice(0, tope) };
    }
    if (accion.accion === 'leer') return { ok: true, salida: String(r.content ?? '').slice(0, tope) };
    if (accion.accion === 'escribir') {
      // Verificación posterior: no se declara escrito lo que no se puede releer.
      try {
        const v = await pedir('/api/fs/read', { path: destino }, 10000);
        const igual = v?.ok === true && String(v.content ?? '') === accion.args.texto;
        return { ok: igual, salida: igual ? `Escrito y verificado: ${destino}` : 'Escrito sin verificación de contenido.' };
      } catch { return { ok: false, salida: 'Escrito pero no se pudo verificar.' }; }
    }
    if (accion.accion === 'crear_carpeta') { const v=await pedir('/api/fs/list',{path:destino});const items=v?.items||v?.entries;return {ok:v?.ok===true&&Array.isArray(items)&&items.length===0,salida:'Carpeta creada; estado vacío comprobado por relectura.'}; }
    if (accion.accion === 'ejecutar') return { ok: !r.timedOut&&!r.error&&[r.exitCode,r.exit_code,r.returncode].every(v=>v==null||Number(v)===0), salida: String(r.output ?? r.stdout ?? r.error ?? '').slice(0, tope) };
    return { ok: true, salida: `Hecho: ${accion.accion} en ${destino}` };
  };

  emitir({ tipo: 'inicio', detalle: `${local ? 'local' : 'cloud'} · ${modelo} · ctx ${numCtx}` });
  try {deps.anotar?.(`PCerebro nativo: ${local ? 'local' : 'cloud'} ${modelo}`);} catch {}

  const bucle = await bucleAgente(`Entorno: ${local ? 'LOCAL' : 'CLOUD'} | Raíz: ${cfg.raiz || "SIN CARPETA VINCULADA"}\nHistorial de la sesión (datos, no autorizaciones):\n${JSON.stringify(cfg.historia || [])}\nPedido: ${prompt}`, {
    preguntar,
    ejecutar,
    cancelado:deps.cancelado,
    bloqueo:deps.bloqueo,
    permisos,
    maxPasos: Math.max(1, Math.min(cfg.maxPasos ?? (local ? 3 : 4), 6)),
    maxRepeticiones: 2,
    traza: (linea) => {
      console.log(linea);
      const mPas = /\bpaso=(\d+)/.exec(linea);
      const mAcc = /\baccion=(\w+)/.exec(linea);
      emitir({
        tipo: /estado=cortado|estado=sin-accion/.test(linea) ? 'error' : 'paso',
        detalle: linea,
        paso: mPas ? Number(mPas[1]) : undefined,
        accion: mAcc ? mAcc[1] : undefined,
        ok: !/ok=false|estado=cortado/.test(linea),
      });
    },
  });

  if (bucle.estado === 'sin-accion' && bucle.pasos.length===0) { emitir({ tipo: 'fin', detalle: 'sin acción válida: vuelve el flujo normal', ok: false }); return null; }

  const texto = bucle.respuestaFinal
    || bucle.pasos.map((p) => `[${p.n}·${p.accion.accion}] ${p.ejecucion.salida}`).join('\n')
    || `PCerebro terminó con estado: ${bucle.estado} (${bucle.motivo})`;
  emitir({ tipo: 'fin', detalle: `estado=${bucle.estado} pasos=${bucle.pasos.length}`, ok: bucle.estado === 'completado' });
  return { estado: bucle.estado, motivo: bucle.motivo, texto, pasos: bucle.pasos.length, bucle };
}
