import http from 'node:http';
import https from 'node:https';
import { Readable } from 'node:stream';
/** Cliente HTTP de inferencia loopback, sin plazos de cabeceras/cuerpo implícitos.
 * No abre servicios. EOF/error/cancelación siguen terminando la petición.
 */
export async function fetchEsperaManual(input: any, init: RequestInit = {}): Promise<Response> {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname) || !['http:','https:'].includes(url.protocol) || !/^\/api\/(chat|generate)\/?$/.test(url.pathname)) throw new Error('El transporte sin plazo sólo admite inferencia loopback.');
  if (init.body != null && typeof init.body !== 'string') throw new Error('Inferencia local requiere cuerpo JSON de texto.');
  if (init.signal?.aborted) throw init.signal.reason || new Error('Turno cancelado.');
  return new Promise((resolve,reject) => {
    const headers = Object.fromEntries(new Headers(init.headers).entries());
    if (typeof init.body === 'string') headers['content-length'] = String(Buffer.byteLength(init.body));
    const request = (url.protocol === 'https:' ? https : http).request(url, {method:init.method || 'GET',headers,agent:false}, incoming => {
      const status = incoming.statusCode || 500;
      if (status >= 300 && status < 400) { incoming.resume(); reject(new Error('Redirección de inferencia local rechazada.')); return; }
      const responseHeaders = new Headers();
      for (const [key,value] of Object.entries(incoming.headers)) if (value !== undefined) responseHeaders.set(key,Array.isArray(value) ? value.join(', ') : value);
      incoming.once('close', () => init.signal?.removeEventListener('abort', cancelar));
      try { resolve(new Response(Readable.toWeb(incoming) as ReadableStream<Uint8Array>, {status,headers:responseHeaders})); }
      catch (error) { incoming.destroy(); reject(error); }
    });
    const cancelar = () => request.destroy(init.signal?.reason instanceof Error ? init.signal.reason : new Error('Turno cancelado.'));
    init.signal?.addEventListener('abort',cancelar,{once:true});
    request.once('error',error => { init.signal?.removeEventListener('abort',cancelar); reject(error); });
    request.setTimeout(0);
    request.end(init.body || undefined);
    if (init.signal?.aborted) cancelar();
  });
}

export function esInferenciaSinPlazo(input: any, init: RequestInit = {}): boolean {
  try {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname) || !/^\/api\/(chat|generate)\/?$/.test(url.pathname) || String(init.method || 'GET').toUpperCase() !== 'POST' || typeof init.body !== 'string') return false;
    const payload = JSON.parse(init.body);
    return typeof payload.model === 'string' && payload.model.trim().length > 0; // CLOUD-R5: incluye aliases remotos; misma cancelación y loopback.
  } catch { return false; }
}

const fetchNativo = globalThis.fetch;
export function elegirTransporteInferencia(input:any,init:RequestInit,impl:typeof fetch):typeof fetch {
  return impl === fetchNativo && esInferenciaSinPlazo(input,init) ? fetchEsperaManual as typeof fetch : impl;
}
