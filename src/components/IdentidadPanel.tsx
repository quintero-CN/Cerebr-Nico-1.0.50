import React, {useEffect,useState} from 'react';
export interface VistaIdentidad {
 nombre:string; activa:boolean; raiz:string; creador:string; estadoExistente:string; puertoPCerebro:number;
 modelos:{ubicacionDeclarada:string|null;ubicacionReservada:string};
 ubicaciones:{relativo:string;ruta:string;existe:boolean}[];
}
export function IdentidadContenido({datos}:{datos:VistaIdentidad}) {
 return <div className="space-y-2 text-xs text-zinc-200">
  <p className="text-cyan-300">{datos.activa?'Raíz registrada':'Organización disponible · sin activar'}</p>
  <dl className="space-y-2 break-words">
   <div><dt className="text-zinc-400">Casa de PCerebro</dt><dd>{datos.raiz}</dd></div>
   <div><dt className="text-zinc-400">Creador · ubicación actual conservada</dt><dd>{datos.creador}</dd></div>
   <div><dt className="text-zinc-400">Modelos · ubicación declarada por el motor</dt><dd>{datos.modelos.ubicacionDeclarada||'Gestionada por el motor; ubicación no declarada a la IDE.'}</dd></div>
   <div><dt className="text-zinc-400">Modelos · espacio reservado, todavía sin redirección</dt><dd>{datos.modelos.ubicacionReservada}</dd></div>
   <div><dt className="text-zinc-400">Estado anterior · sin mover</dt><dd>{datos.estadoExistente}</dd></div>
   <div><dt className="text-zinc-400">Servicio PCerebro · puerto configurado, no prueba de conexión</dt><dd>:{datos.puertoPCerebro}</dd></div>
  </dl>
  <ul className="space-y-1">{datos.ubicaciones.map(u=><li key={u.relativo}><span className={u.existe?'text-emerald-300':'text-zinc-400'}>{u.existe?'✓':'○'} {u.relativo}</span></li>)}</ul>
  <p className="text-amber-200">Esta etapa no mueve archivos, no descarga ni expulsa modelos y no modifica permisos. Prepara el espacio de aprendizaje; todavía no aprende ni entrena automáticamente.</p>
 </div>;
}
export function IdentidadPanel({ocupado=false}:{ocupado?:boolean}) {
 const [abierto,setAbierto]=useState(false),[datos,setDatos]=useState<VistaIdentidad|null>(null);
 const [error,setError]=useState(''),[guardando,setGuardando]=useState(false);
 useEffect(()=>{
  if(!abierto)return;
  let vigente=true;const ctrl=new AbortController();
  const leer=async()=>{try{const r=await fetch('/api/identidad',{signal:ctrl.signal});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'No se pudo consultar IDEntidad.');if(vigente){setDatos(d.identidad);setError('');}}catch(e:any){if(vigente)setError(e.message);}};
  void leer();const refrescar=()=>{void leer();};window.addEventListener('cerebronico:identidad',refrescar);
  return ()=>{vigente=false;ctrl.abort();window.removeEventListener('cerebronico:identidad',refrescar);};
 },[abierto]);
 const activar=async()=>{
  if(ocupado||guardando)return;setGuardando(true);setError('');
  try{const r=await fetch('/api/identidad/activar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirmar:true})});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'No se pudo registrar IDEntidad.');setDatos(d.identidad);window.dispatchEvent(new Event('cerebronico:identidad'));}catch(e:any){setError(e.message);}finally{setGuardando(false);}
 };
 return <section className="p-3 border border-cyan-900 rounded-lg my-2" data-cn="identidad">
  <button type="button" aria-expanded={abierto} aria-controls="cn-identidad-contenido" className="text-cyan-300 font-bold" onClick={()=>setAbierto(v=>!v)}>IDEntidad · casa y organización {abierto?'−':'+'}</button>
  {abierto&&<div id="cn-identidad-contenido" className="mt-3">
   {error&&<p role="alert" className="text-red-300">{error}</p>}
   {!datos&&!error&&<p role="status">Consultando la raíz actual…</p>}
   {datos&&<><IdentidadContenido datos={datos}/><div className="flex gap-2 mt-3"><button type="button" className="px-3 py-2 border border-cyan-700 rounded text-cyan-200 disabled:opacity-50" disabled={ocupado||guardando} onClick={()=>void activar()}>{guardando?'Registrando…':datos.activa?'Comprobar y completar carpetas':'Registrar esta casa sin mover datos'}</button><button type="button" className="px-3 py-2 text-zinc-300" onClick={()=>window.dispatchEvent(new Event('cerebronico:identidad'))}>Actualizar</button></div>{ocupado&&<p className="text-amber-200 mt-2">Espera a que termine el turno para registrar la organización.</p>}</>}
  </div>}
 </section>;
}
