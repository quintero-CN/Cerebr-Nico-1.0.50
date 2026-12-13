import http from 'node:http';
/** Cliente de PRUEBA: un socket por petición, sin pool ni reenvíos de POST. */
export async function pedirHttpLocal(url:string,body?:unknown,autorizado=true,plazoMs=120000):Promise<Response>{
 const u=new URL(url);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1')throw Error('Prueba HTTP limitada a loopback IPv4.');
 const metodo=body===undefined?'GET':'POST',payload=body===undefined?undefined:JSON.stringify(body);
 return new Promise((resolve,reject)=>{
  let terminado=false;let etapa='conexión';
  const fallo=(error:any)=>{if(terminado)return;terminado=true;const codigo=error?.code||'SIN_CODIGO';reject(new Error(`PRUEBA HTTP ${metodo} ${u.pathname}${u.search}: ${codigo} durante ${etapa}; no se reintentó ni se repitió la escritura.`,{cause:error}));};
  const req=http.request(u,{method:metodo,agent:false,headers:{'Content-Type':'application/json','Connection':'close',...(autorizado?{'x-prueba':'autorizado'}:{}),...(payload?{'Content-Length':Buffer.byteLength(payload)}:{})}},res=>{
   etapa='lectura del cuerpo';const partes:Buffer[]=[];
   res.on('data',d=>partes.push(Buffer.from(d)));res.on('error',fallo);res.on('aborted',()=>fallo(Object.assign(new Error('Cuerpo incompleto'),{code:'ECONNRESET'})));
   res.on('end',()=>{if(terminado)return;terminado=true;const headers=new Headers();for(const[n,v]of Object.entries(res.headers)){if(v!==undefined)headers.set(n,Array.isArray(v)?v.join(', '):v);}const status=res.statusCode||500;resolve(new Response([204,205,304].includes(status)?null:Buffer.concat(partes),{status,headers}));});
  });
  req.setTimeout(plazoMs,()=>req.destroy(Object.assign(new Error('Plazo de prueba agotado'),{code:'ETIMEDOUT'})));req.on('error',fallo);req.end(payload);
 });
}
