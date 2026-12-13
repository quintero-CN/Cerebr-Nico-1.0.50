import http from 'node:http';
import https from 'node:https';
import { Readable } from 'node:stream';
/** Cliente saliente, sin reloj de inactividad. Sólo EOF, error o cancelación terminan la inferencia. */
export async function fetchFondo(input: any, init: RequestInit = {}): Promise<Response> {
  const u=new URL(String(input));
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw new Error('Dirección de inferencia no admitida.');
  if(init.body!==undefined&&typeof init.body!=='string')throw new Error('La inferencia requiere JSON de texto.');
  if(init.signal?.aborted)throw new Error('Preparación cancelada.');
  return new Promise((resolve,reject)=>{
    const headers=Object.fromEntries(new Headers(init.headers).entries());
    if(typeof init.body==='string')headers['content-length']=String(Buffer.byteLength(init.body));
    const limpiar=()=>init.signal?.removeEventListener('abort',cancelar);
    const r=(u.protocol==='https:'?https:http).request(u,{method:init.method||'GET',headers,agent:false},entrada=>{
      const status=entrada.statusCode||500;
      if(status>=300&&status<400){limpiar();entrada.destroy();reject(new Error('Redirección de inferencia rechazada; no se reenvía la clave.'));return;}
      const h=new Headers();for(const [k,v] of Object.entries(entrada.headers))if(v!==undefined)h.set(k,Array.isArray(v)?v.join(', '):v);
      entrada.once('close',limpiar);
      try {resolve(new Response(Readable.toWeb(entrada) as ReadableStream<Uint8Array>,{status,headers:h}));}
      catch {entrada.destroy();limpiar();reject(new Error('Respuesta de inferencia inválida.'));}
    });
    const cancelar=()=>r.destroy(new Error('Preparación cancelada.'));
    init.signal?.addEventListener('abort',cancelar,{once:true});
    r.once('error',()=>{limpiar();reject(new Error(init.signal?.aborted?'Preparación cancelada.':'Falló el transporte de inferencia; no se cambió el modelo.'));});
    r.setTimeout(0);r.end(init.body||undefined);if(init.signal?.aborted)cancelar();
  });
}
