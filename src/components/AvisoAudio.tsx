import React,{useEffect,useRef} from 'react';
/** R58: estado local cerrable, nunca un portal sobre otras vistas. */
export function AvisoAudio({texto,onCerrar,duracionMs=8000}:{texto:string;onCerrar:()=>void;duracionMs?:number}){
 const cerrar=useRef(onCerrar);cerrar.current=onCerrar;
 useEffect(()=>{if(duracionMs<=0)return;const t=setTimeout(()=>cerrar.current(),duracionMs);return()=>clearTimeout(t);},[texto,duracionMs]);
 return <span role="status" data-cn="audio-aviso" className="cn-audio-aviso"><span className="cn-audio-aviso-texto" title={texto}>{texto}</span><button type="button" aria-label="Cerrar aviso de audio" title="Cerrar aviso / cancelar solicitud de micrófono" onClick={onCerrar}>×</button></span>;
}
