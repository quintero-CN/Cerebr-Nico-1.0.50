import React, {useEffect,useRef,useState} from 'react';
import {EspinaActividad} from './EspinaActividad';
/** Mostrar comprueba el disco. Sincronizar es una acción explícita separada. */
export const Previsualizador:React.FC<{terminalLogs:string[];onSync?:()=>Promise<number>|undefined;indexPath?:string;indices?:string[];solicitud?:number;errorPreparacion?:string}> = ({terminalLogs,onSync,indexPath,indices=[],solicitud=0,errorPreparacion=""}) => {
 const [seleccion,setSeleccion]=useState('');
 const [url,setUrl]=useState(''),[estado,setEstado]=useState('Pulsa Comprobar y mostrar para verificar el disco, o Sincronizar y mostrar para guardar primero el editor.'),[registro,setRegistro]=useState(false),[ocupado,setOcupado]=useState(false);
 const abortRef=useRef<AbortController|null>(null),montado=useRef(false),enCurso=useRef(false),revision=useRef(0),ultimaSolicitud=useRef(0);
 const acciones=useRef({onSync,indexPath});acciones.current={onSync,indexPath};
 const sincronizando=useRef(false);
 const invalidar=(mensaje:string)=>{
  revision.current++;abortRef.current?.abort();abortRef.current=null;enCurso.current=false;sincronizando.current=false;
  if(montado.current){setOcupado(false);setUrl('');setEstado(mensaje);}
 };
 const comprobar=async(guardar=false)=>{
  if(enCurso.current || !montado.current)return;
  enCurso.current=true;setOcupado(true);setUrl('');setEstado(guardar?'Sincronizando el editor antes de comprobar…':'Comprobando la raíz del trabajo…');
  const turno=++revision.current,abort=new AbortController();abortRef.current=abort;
  let fase='la raíz del trabajo';const timer=setTimeout(()=>abort.abort(),120000);
  const vigente=()=>montado.current && turno===revision.current && !abort.signal.aborted;
  try {
   if(guardar){
    if(!acciones.current.onSync)throw new Error('La sincronización del editor no está disponible en esta vista.');
    fase='la sincronización del editor';sincronizando.current=true;
    await new Promise<void>((resolve,reject)=>{
     const cancelar=()=>reject(new Error('Sincronización cancelada; una escritura ya iniciada puede terminar en disco.'));
     abort.signal.addEventListener('abort',cancelar,{once:true});
     Promise.resolve().then(()=>acciones.current.onSync!()).then(()=>resolve(),reject).finally(()=>abort.signal.removeEventListener('abort',cancelar));
    });
    sincronizando.current=false;if(!vigente())return;
   }
   fase='la raíz del trabajo';setEstado('Comprobando la raíz del trabajo…');
   const actualRes=await fetch('/api/proyecto/actual',{signal:abort.signal,cache:'no-store'}),actual=await actualRes.json();
   if(!actualRes.ok || !actual.ok || !actual.hayObra || !actual.ruta) throw new Error('No hay trabajo abierto confirmado. Abre o crea su carpeta antes de mostrarlo.');
   // Mostrar el disco no escribe buffers del editor ni arrastra una raíz anterior.
   if (!seleccion && !acciones.current.indexPath && indices.length > 1) throw new Error('Hay varios index.html: selecciona el que pertenece a la raíz abierta.');
   const candidato=seleccion || acciones.current.indexPath || (indices.length===1?indices[0]:'index.html');
   fase='el arranque, la huella y los recursos de :3500';setEstado('Verificando disco, arranque y recursos de :3500…');
   let confirmado=false;const pedir=()=>fetch('/api/sandbox/preparar-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({indexPath:candidato,expectedRoot:actual.ruta,...(confirmado?{confirmar:'recursion'}:{})}),signal:abort.signal});
   let r=await pedir(),d=await r.json();if(d.requiereConfirmacion){if(!window.confirm(d.aviso||'¿Permitir sandbox recursivo?'))throw new Error('Arranque recursivo cancelado.');confirmado=true;r=await pedir();d=await r.json();}
   if(!r.ok||!d.ok||!d.verificado)throw new Error(d.error||'El proyecto no pudo verificarse.');
   const u=new URL(d.url);if(u.hostname!=='127.0.0.1'&&u.hostname!=='localhost')throw new Error('Dirección del sandbox no local.');
   fase='la confirmación final de la raíz';setEstado('Confirmando que la raíz no cambió…');
   const finalRes=await fetch('/api/proyecto/actual',{signal:abort.signal,cache:'no-store'}),final=await finalRes.json();
   if(!vigente())return;
   if(!finalRes.ok || !final.ok || !final.hayObra || final.ruta!==actual.ruta)throw new Error('La raíz cambió durante la comprobación; vuelve a comprobar el trabajo actual.');
   setUrl(u.href);setEstado('Raíz: '+actual.ruta+' · '+d.identidad+' · obra '+d.huella+' · '+d.total+' archivos'+(d.reanclado?' · :3500 reanclado':''));
  }catch(e:any){if(montado.current && turno===revision.current)setEstado(abort.signal.aborted?'Sin respuesta en 120 s durante '+fase+'. Puedes reintentar.':e.message||'No se pudo comprobar el proyecto; no se muestra una copia vieja.');}
  finally{clearTimeout(timer);if(abortRef.current===abort){abortRef.current=null;enCurso.current=false;sincronizando.current=false;if(montado.current)setOcupado(false);}}
 };
 // Montaje antes de la petición: StrictMode cancela su primer montaje, no la petición útil.
 useEffect(()=>{
  montado.current=true;
  const actualizar=(evento:Event)=>{
   if(sincronizando.current && (evento.type==='sandbox-auto-synced'||evento.type==='cerebronico:autosync-done'))return;
   if((evento as CustomEvent).detail?.raiz)setSeleccion('');
   invalidar('Hay cambios en la obra. Pulsa Comprobar y mostrar, o sincroniza el editor para verificar sus cambios.');
  };
  for(const e of ['cerebronico:editor-modificado','sandbox-auto-synced','cerebronico:autosync-done'])window.addEventListener(e,actualizar);
  return()=>{montado.current=false;invalidar('Vista cerrada.');for(const e of ['cerebronico:editor-modificado','sandbox-auto-synced','cerebronico:autosync-done'])window.removeEventListener(e,actualizar);};
 },[]);
 useEffect(()=>{if(errorPreparacion)invalidar(errorPreparacion);},[errorPreparacion]);
 useEffect(()=>{if(solicitud>0)queueMicrotask(()=>{if(montado.current && solicitud>ultimaSolicitud.current){ultimaSolicitud.current=solicitud;void comprobar();}});},[solicitud]);
 return <section className="flex-1 min-h-0 flex flex-col" aria-label="Previsualizador del proyecto"><div className="flex flex-wrap items-center gap-3 px-3 py-2 text-xs text-zinc-300 border-b border-zinc-800"><span role="status">{estado}</span>{indices.length>0&&<label>Proyecto <select aria-label="Index del previsualizador" value={seleccion || (indices.length===1?indices[0]:'')} onChange={e=>{invalidar('Cambió el index seleccionado. Pulsa Comprobar y mostrar para verificarlo.');setSeleccion(e.target.value);}} className="bg-zinc-900 border border-zinc-600 p-1 rounded"><option value="">Selecciona index.html…</option>{indices.map(p=><option key={p} value={p}>{p}</option>)}</select></label>}<button type="button" disabled={ocupado} onClick={()=>void comprobar()}>{ocupado?'Comprobando…':'Comprobar y mostrar'}</button>{onSync&&<button type="button" disabled={ocupado} onClick={()=>void comprobar(true)}>Sincronizar y mostrar</button>}{ocupado&&<button type="button" onClick={()=>invalidar('Comprobación cancelada. Puedes reintentar; una sincronización ya iniciada puede terminar en disco.')}>Cancelar</button>}<button type="button" onClick={()=>setRegistro(v=>!v)} aria-expanded={registro}>Registro creación</button></div>{url?<iframe key={url} src={url} title="Previsualizador del sandbox" className="flex-1 w-full min-h-0 bg-white" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"/>:<p className="cn-preview-vacio">{estado}</p>}<EspinaActividad/>{registro&&<div className="max-h-52 overflow-auto p-3 bg-black text-zinc-300 text-xs font-mono" aria-label="Registro creación">{terminalLogs.slice(-80).map((l,i)=><div key={i} className="whitespace-pre-wrap break-words">{l}</div>)}</div>}</section>;
};
