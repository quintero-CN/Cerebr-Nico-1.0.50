import http from 'node:http';
import https from 'node:https';
import {Readable} from 'node:stream';
/** Transporte de generación cloud: sin reloj de cabeceras o cuerpo impuesto por la IDE.
 * Conserva TLS, error HTTP, rechazo de redirección y cancelación del usuario.
 */
export async function fetchCloudSinPlazo(input:string, init:RequestInit = {}):Promise<Response> {
  const url=new URL(input);
  if(!['http:','https:'].includes(url.protocol)) throw new Error('API cloud requiere HTTP o HTTPS.');
  if(init.body != null && typeof init.body !== 'string') throw new Error('API cloud requiere cuerpo JSON de texto.');
  if(init.signal?.aborted) throw init.signal.reason || new Error('Turno cancelado.');
  return new Promise((resolve,reject)=>{
    const headers=Object.fromEntries(new Headers(init.headers).entries());
    if(typeof init.body==='string') headers['content-length']=String(Buffer.byteLength(init.body));
    const request=(url.protocol==='https:'?https:http).request(url,{method:init.method||'GET',headers,agent:false},incoming=>{
      const status=incoming.statusCode||500;
      if(status>=300&&status<400){incoming.resume();init.signal?.removeEventListener('abort',cancelar);reject(new Error('Redirección de API cloud rechazada.'));return;}
      const out=new Headers();
      for(const [key,value] of Object.entries(incoming.headers)) if(value!==undefined) out.set(key,Array.isArray(value)?value.join(', '):value);
      incoming.once('close',()=>init.signal?.removeEventListener('abort',cancelar));
      try {resolve(new Response(Readable.toWeb(incoming) as ReadableStream<Uint8Array>,{status,headers:out}));}
      catch(error){incoming.destroy();reject(error);}
    });
    const cancelar=()=>request.destroy(init.signal?.reason instanceof Error?init.signal.reason:new Error('Turno cancelado.'));
    init.signal?.addEventListener('abort',cancelar,{once:true});
    request.once('error',error=>{init.signal?.removeEventListener('abort',cancelar);reject(error);});
    request.setTimeout(0);request.end(init.body||undefined);if(init.signal?.aborted)cancelar();
  });
}
const fetchNativo=globalThis.fetch;
export function transporteCloudSinPlazo(impl:typeof fetch):typeof fetch {
  return impl===fetchNativo ? fetchCloudSinPlazo as typeof fetch : impl;
}
