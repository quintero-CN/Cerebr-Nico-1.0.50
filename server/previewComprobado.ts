import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {puedeContestar} from '../src/engine/fichaUnica';
import {compararHuellas,mismaRaizDeObra} from '../src/engine/huellaObra';
import {leerHuellaDisco} from './huellaDisco';
/** R44: una sola preparación en curso. Raíz, obra y recursos; nunca sólo puerto vivo. */
export function registrarPreviewComprobado(app:any,deps:{autorizado:(r:any)=>boolean;resolver:(r:string)=>string;puertoIde:number;puertoSandbox:number;plazoMs?:number; procesoPropio?:()=>{raiz:string;pid:number}|null}) {
 let preparando=false;
 app.post('/api/sandbox/preparar-preview',async(req:any,res:any)=>{
  const responder=(codigo:number,d:any)=>puedeContestar(res)?res.status(codigo).json(d):undefined;
  if(!deps.autorizado(req))return responder(401,{ok:false,error:'Acceso no autorizado.'});
  if(preparando)return responder(409,{ok:false,error:'Ya hay una preparación en curso. Espera y vuelve a comprobar.'});
  preparando=true;
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),deps.plazoMs ?? 110000);
  const desconectar=()=>{if(!res.writableEnded)abort.abort();};res.once("close",desconectar);
  try {
   const raizConfirmada=deps.resolver('.');
   if(req.body?.expectedRoot&&!mismaRaizDeObra(path.resolve(String(req.body.expectedRoot)),raizConfirmada))throw new Error('La raíz cambió antes de preparar el preview.');
   const index=String(req.body?.indexPath||'index.html');
   if(!/(^|[\\/])index\.html$/i.test(index))throw new Error('Selecciona un index.html del proyecto.');
   const archivo=deps.resolver(index),raiz=path.dirname(archivo);
   if(!mismaRaizDeObra(raiz,raizConfirmada))throw new Error('El index seleccionado no pertenece a la raíz abierta.');
   if(!fs.statSync(archivo).isFile())throw new Error('El index aún no está en disco. Sincroniza antes de mostrarlo.');
   const esperada=leerHuellaDisco(raiz),esperado=crypto.createHash('sha256').update(fs.readFileSync(archivo)).digest('hex').slice(0,8);
   const base=`http://127.0.0.1:${deps.puertoSandbox}`;
   const start=async(reiniciar=false)=>{
    if(!mismaRaizDeObra(deps.resolver('.'),raizConfirmada))throw new Error('La raíz cambió: no se reinicia otra obra.');
    const r=await fetch(`http://127.0.0.1:${deps.puertoIde}/api/sandbox/start`,{method:'POST',headers:{'Content-Type':'application/json',...(req.get('Authorization')?{'Authorization':req.get('Authorization')}:{})},body:JSON.stringify({destino:raiz,reiniciar,...(req.body?.confirmar === "recursion" ? {confirmar: "recursion"} : {})}),signal:abort.signal,redirect:'error'});
    const d:any=await r.json();if(d.requiereConfirmacion){const e:any=new Error(d.aviso||'Se necesita confirmación explícita de recursión.');e.requiereConfirmacion=true;throw e;}if(!r.ok||!d.ok)throw new Error(d.error||d.aviso||'El sandbox no pudo preparar esta raíz.');
   };
   const info=async()=>{try{const r=await fetch(base+'/__cn_info',{signal:AbortSignal.any([abort.signal,AbortSignal.timeout(4000)]),cache:'no-store',redirect:'error'});return r.ok?await r.json() as any:null;}catch{if(abort.signal.aborted)throw new Error("Comprobación cancelada.");return null;}};
   let identidad=await info(),reanclado=false;
   const propio=()=>{const p=deps.procesoPropio?.();return p&&mismaRaizDeObra(p.raiz,raiz)?p:null;};
   if(!identidad&&!propio()){await start();identidad=await info();}
   // R52: un servidor npm propio no está obligado a implementar __cn_info.
   // No fabricamos una huella del servidor: verificamos dueño, raíz y HTTP,
   // y declaramos por separado que la huella corresponde al disco.
   if(!identidad&&propio()) {
    const p=propio()!;
    const pagina=await fetch(base+'/?cn_verificar='+Date.now(),{signal:abort.signal,cache:'no-store',redirect:'error'});
    const html=await pagina.text();if(!pagina.ok)throw new Error('El servidor propio respondió HTTP '+pagina.status);
    const local=fs.readFileSync(archivo,'utf8');
    const refs=(h:string)=>[...h.matchAll(/(?:src|href)=["']([^"']+)["']/gi)].map(m=>m[1]).filter(u=>!u.startsWith('#')&&!/^(?:[a-z]+:|\/\/)/i.test(u));
    const declaradas=refs(local),servidas=new Set(refs(html).map(u=>new URL(u,base+'/').pathname));
    // HTML exacto o sus referencias originales presentes tras la transformación.
    // Un index sin referencias no admite inferir equivalencia por un HTTP 200.
    if(html!==local&&(!declaradas.length||declaradas.some(u=>!servidas.has(new URL(u,base+'/').pathname))))
      throw new Error('El index HTTP del servidor propio no corresponde a las referencias del index abierto.');
    const recursos=[...new Set([...declaradas,...refs(html)])];
    if(recursos.length>40)throw new Error('El index supera el límite de comprobación de 40 recursos; no se declara completo.');
    for(const ref of recursos){const url=new URL(ref,base+'/');if(url.origin!==base)continue;
      const rr=await fetch(url,{signal:abort.signal,cache:'no-store',redirect:'error'});await rr.arrayBuffer();if(!rr.ok)throw new Error('Recurso no servido: '+ref+' (HTTP '+rr.status+').');}
    const fin=propio();if(!fin||fin.pid!==p.pid||!mismaRaizDeObra(deps.resolver('.'),raizConfirmada)||leerHuellaDisco(raiz).sha256!==esperada.sha256)
      throw new Error('Cambió el proceso o la obra durante la comprobación; no se publica otra versión.');
    return responder(200,{ok:true,verificado:true,raiz:raizConfirmada,identidad:'raíz del proceso propio y recursos HTTP; huella calculada en disco',
      modo:'servidor-propio',huellaServidorVerificada:false,indexSha:esperado,huella:esperada.sha256,total:esperada.total,reanclado:false,url:base+'/?cn_preview='+Date.now()});
   }
   const comparar=(i:any)=>{
    if(!i?.ok||!i.huella)return 'El :3500 no dio una huella verificable; no se muestra una copia sin identidad.';
    if(!mismaRaizDeObra(i.raizEfectiva,raiz))return 'El :3500 sirve otra raíz: '+i.raizEfectiva;
    if(i.transformOnServe&&i.huellaCompilada!==esperada.sha256)return 'El bundle pertenece a una versión anterior de la obra; se debe recompilar.';
    const c=compararHuellas(esperada,i.huella);return c.coinciden?'':c.motivo;
   };
   let divergencia=comparar(identidad);
   if(divergencia){await start(true);reanclado=true;identidad=await info();divergencia=comparar(identidad);}
   if(divergencia)return responder(409,{ok:false,error:divergencia,reanclado,esperada,recibida:identidad?.huella});
   const pagina=await fetch(base+'/?cn_verificar='+Date.now(),{signal:abort.signal,cache:'no-store',redirect:'error'}),html=await pagina.text();
   if(!pagina.ok)throw new Error('El sandbox respondió HTTP '+pagina.status);
   if(identidad.indexSha!==esperado)throw new Error('El index servido cambió durante la preparación.');
   const referencias=[...html.matchAll(/(?:src|href)=["']([^"']+)["']/gi)].map(m=>m[1]).filter(u=>!u.startsWith('#')&&!/^(?:[a-z]+:|\/\/)/i.test(u));
   for(const ref of [...new Set(referencias)].slice(0,40)){
    const url=new URL(ref,base+'/');if(url.origin!==base)continue;
    const r=await fetch(url,{signal:abort.signal,cache:'no-store',redirect:'error'});await r.arrayBuffer();if(!r.ok)throw new Error(`Recurso no servido: ${ref} (HTTP ${r.status}).`);
   }
   if(!mismaRaizDeObra(deps.resolver('.'),raizConfirmada)||leerHuellaDisco(raiz).sha256!==esperada.sha256)throw new Error('La obra cambió durante la comprobación. No se publica una versión mezclada.');
   return responder(200,{ok:true,raiz:raizConfirmada,verificado:true,huellaServidorVerificada:true,modo:'estatico-identificado',identidad:'raíz y huella completa del disco',indexSha:esperado,huella:esperada.sha256,total:esperada.total,reanclado,url:base+'/?cn_preview='+Date.now()});
  }catch(e:any){return responder(409,{ok:false,error:abort.signal.aborted?'Comprobación cancelada o sin respuesta dentro del plazo.':e.message==='fetch failed'?'No se pudo contactar con el sandbox o el arranque interno. '+String(e.cause?.code||e.cause?.message||'Comprueba el servidor y vuelve a intentar.'):e.message||'No se pudo verificar el preview.',...(e.requiereConfirmacion?{requiereConfirmacion:true,aviso:e.message}:{})});}
  finally{clearTimeout(timer);res.removeListener("close",desconectar);preparando=false;}
 });
}
