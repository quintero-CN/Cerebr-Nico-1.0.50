import { elegirTransporteInferencia } from "./fetchEsperaManual";
import { AsyncLocalStorage } from 'node:async_hooks';
import { colaInferenciaLocal, type PrioridadLocal } from './colaLocal';
export type TurnoLocal = { hilo: string; prioridad: PrioridadLocal; signal?: AbortSignal; onInicioInferencia?: () => void };
const contexto = new AsyncLocalStorage<TurnoLocal>();
export const conTurnoLocal = <T>(turno: TurnoLocal, fn: () => T): T => contexto.run(turno, fn);
export function signalTurnoLocal(): AbortSignal | undefined { return contexto.getStore()?.signal; }
export function destinoInferenciaLocal(input: any): boolean {
  try { const u = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    return ['localhost','127.0.0.1','[::1]'].includes(u.hostname.toLowerCase()) && /^\/api\/(chat|generate|embed|embeddings)\/?$/.test(u.pathname);
  } catch { return false; }
}
/** R15: configuración explícita y reversible; el valor histórico sigue siendo 3. */
export function hilosLocalesConfigurados():number {
  const v=process.env.CN_OLLAMA_HILOS;
  if(v===undefined || v==='') return 3;
  if(!/^(?:[1-9]|[1-5][0-9]|6[0-4])$/.test(v)) throw new Error('CN_OLLAMA_HILOS inválido: entero entre 1 y 64. No se infiere.');
  return Number(v);
}
/** PC 1.0.50: pedir respuesta directa NO acredita capacidad de herramientas.
 * Sólo JSON POST de chat/generate en loopback; cloud, embeddings y otros cuerpos intactos.
 * CN_OLLAMA_RESPUESTA_DIRECTA=0 recupera la política anterior al reiniciar.
 */
export async function opcionesRespuestaDirectaLocal(input: any, init: RequestInit): Promise<RequestInit> {
  if (process.env.CN_OLLAMA_RESPUESTA_DIRECTA === '0' || !destinoInferenciaLocal(input)) return init;
  const u = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  if (!/^\/api\/(chat|generate)\/?$/.test(u.pathname)) return init;
  const request = typeof Request !== 'undefined' && input instanceof Request ? input : null;
  if (String(init.method || request?.method || 'GET').toUpperCase() !== 'POST') return init;
  let body = init.body;
  if (body === undefined && request) {
    try { body = await request.clone().text(); } catch { return init; }
  }
  if (typeof body !== 'string') return init;
  const hilos=hilosLocalesConfigurados();
  try {
    const payload = JSON.parse(body);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return init;
    if (typeof payload.model === 'string' && /(?:^|[:\-])cloud(?:$|[:\-])/i.test(payload.model)) return init;
    // Dos residentes: no heredar escalones keep_alive=0 de modelos pequeños.
    // Se respeta una expulsión explícita (generate vacío + keep_alive=0).
    const expulsar = u.pathname === '/api/generate' && payload.keep_alive === 0 && !payload.prompt;
    if (expulsar) return init;
    // HILOS3-R1: barrera final para chat/generate locales, incluso si el cliente
    // conserva un bundle viejo. Embeddings, cloud y expulsiones no cambian.
    // Idempotencia real: no recrear RequestInit ni reserializar un cuerpo ya
    // normalizado. Request nativo sin init.body sí necesita materializar el JSON.
    const hiloExplicito = process.env.CN_OLLAMA_HILOS !== undefined && process.env.CN_OLLAMA_HILOS !== '';
    const hiloEfectivo = hiloExplicito ? hilos : (payload.options?.num_thread ?? hilos);
    const normalizado = payload.think !== undefined && (expulsar ||
      (payload.keep_alive !== undefined && payload.options?.num_thread === hiloEfectivo));
    if (normalizado && typeof init.body === 'string') return init;
    if (!expulsar) {
      const opciones = payload.options;
      if (opciones !== undefined && (!opciones || typeof opciones !== 'object' || Array.isArray(opciones))) return init;
      payload.options = { ...(opciones || {}), num_thread: hiloEfectivo };
    }

    if (!expulsar && payload.keep_alive === undefined) payload.keep_alive = -1;
    // Compatibilidad: respuesta directa sólo si el turno no eligió thinking.
    if (payload.think === undefined) payload.think = false;
    return { ...init, body: JSON.stringify(payload) };
  } catch { return init; }
}
/** Mantener permiso hasta EOF/cancelación del CUERPO, no sólo las cabeceras. */
export async function fetchInferenciaLocal(input: any, init: RequestInit = {}, impl: typeof fetch = globalThis.fetch): Promise<Response> {
  if (!destinoInferenciaLocal(input)) return impl(input, init);
  init = await opcionesRespuestaDirectaLocal(input, init);
  const entradaMs = Date.now();
  const rutaLatencia = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url).pathname;
  const turno = contexto.getStore() || { hilo: 'fondo', prioridad: 'fondo' as const };
  const signal = init.signal && turno.signal ? AbortSignal.any([init.signal, turno.signal]) : init.signal || turno.signal;
  let entregar!: (r: Response) => void, fallar!: (e: unknown) => void;
  const cabeceras = new Promise<Response>((resolve,reject) => { entregar=resolve; fallar=reject; });
  void colaInferenciaLocal.ejecutar(turno.prioridad, turno.hilo, signal || undefined, async () => {
    if (signal?.aborted) throw signal.reason;
    turno.onInicioInferencia?.();
    const inicioMs = Date.now();
    console.log(`[pc-latencia] fase=cola-inferencia prioridad=${turno.prioridad} ruta=${rutaLatencia} esperaMs=${inicioMs-entradaMs}`);
    let res: Response;
    try { res = await elegirTransporteInferencia(input,init,impl)(input, { ...init, signal }); }
    catch (e) { console.warn(`[pc-latencia] fase=conexion ruta=${rutaLatencia} transcurridoMs=${Date.now()-inicioMs} estado=error`); throw e; }
    console.log(`[pc-latencia] fase=cabeceras ruta=${rutaLatencia} transcurridoMs=${Date.now()-inicioMs} http=${res.status}`);
    let primerDato = true;
    if (!res.body) { entregar(res); return; }
    const reader = res.body.getReader();
    let terminar!: () => void; const fin = new Promise<void>(resolve => { terminar=resolve; });
    let cerrado = false;
    const cerrar = () => { if (!cerrado) { cerrado=true; signal?.removeEventListener('abort', abortar); terminar(); } };
    let salida: ReadableStreamDefaultController<Uint8Array>;
    const abortar = () => { void reader.cancel(signal?.reason).catch(() => {}).finally(() => { try { salida.error(signal?.reason || new Error('Inferencia cancelada')); } catch {} cerrar(); }); };
    const body = new ReadableStream<Uint8Array>({
      start(c) { salida=c; },
      async pull(c) { try { const d = await reader.read(); if (d.done) { c.close(); cerrar(); } else { if (primerDato) { primerDato=false; console.log(`[pc-latencia] fase=primer-dato ruta=${rutaLatencia} transcurridoMs=${Date.now()-inicioMs}`); } c.enqueue(d.value); } } catch (e) { c.error(e); cerrar(); } },
      async cancel(reason) { try { await reader.cancel(reason); } finally { cerrar(); } }
    }, { highWaterMark: 0 });
    signal?.addEventListener('abort', abortar, { once: true });
    const copia = new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
    entregar(copia); if (signal?.aborted) abortar();
    await fin;
  }).catch(fallar);
  return cabeceras;
}
const adaptados = new WeakSet<Function>();
export function crearFetchLocal(impl: typeof fetch): typeof fetch {
  if (adaptados.has(impl)) return impl;
  const adaptado = ((input: any, init?: RequestInit) => fetchInferenciaLocal(input, init, impl)) as typeof fetch;
  adaptados.add(adaptado); return adaptado;
}
/** Barrera cooperativa ANTES del próximo paso/herramienta del agente. */
export async function puntoSeguroLocal(isAborted: () => boolean): Promise<boolean> {
  const cancelado = () => isAborted() || contexto.getStore()?.signal?.aborted === true;
  if (!contexto.getStore()) return !cancelado();
  while (!cancelado()) {
    const e = colaInferenciaLocal.estado();
    if (e.activa?.prioridad !== 'chat' && !e.pendientes.some(p => p.prioridad === 'chat')) return true;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  return false;
}
