import { AvisoAudio } from "./AvisoAudio";
import { anunciarVozActiva } from "../utils/vozActiva";
import React,{useEffect,useRef,useState} from 'react';import {Mic,MicOff} from 'lucide-react';
/** Dictado nativo opt-in: solo llena el borrador; no graba archivos ni envía el chat. */
export function DictadoChat({texto,onTexto}:{texto:string;onTexto:(t:string)=>void}){
 const [escucha,setEscucha]=useState(false),[aviso,setAviso]=useState('');
 const rec=useRef<any>(null),generacion=useRef(0),base=useRef(''),actual=useRef(texto),onTextoRef=useRef(onTexto),acepto=useRef(false),limite=useRef<ReturnType<typeof setTimeout>|null>(null),permiso=useRef<ReturnType<typeof setTimeout>|null>(null);
 actual.current=texto;onTextoRef.current=onTexto;
 const soportado=typeof window!=='undefined'&&!!((window as any).SpeechRecognition||(window as any).webkitSpeechRecognition);
 const limpiar=()=>{if(permiso.current)clearTimeout(permiso.current);permiso.current=null;if(limite.current)clearTimeout(limite.current);limite.current=null;};
 const detener=()=>{generacion.current++;limpiar();const r=rec.current;rec.current=null;try{r?.abort();}catch{}setEscucha(false);setAviso('');if(r)anunciarVozActiva(false);window.dispatchEvent(new Event('cerebronico:dictado-fin'));};
 useEffect(()=>{const parar=()=>detener();const fuera=()=>{if(rec.current)detener();};window.addEventListener('blur',fuera);window.addEventListener('cerebronico:dictado-detener',parar);return()=>{window.removeEventListener('cerebronico:dictado-detener',parar);window.removeEventListener('blur',fuera);detener();};},[]);
 const alternar=()=>{
  if(rec.current){detener();setAviso('Dictado detenido. Revisa el texto antes de enviarlo.');return;}
  if(!soportado){setAviso('Este navegador no ofrece dictado. Puedes escribir normalmente.');return;}
  if(!acepto.current){if(!window.confirm('Activar dictado del navegador: pedirá permiso de micrófono y puede enviar audio a su servicio de reconocimiento. No es una transcripción local garantizada. Solo se completa el borrador; no se envía el chat automáticamente. ¿Continuar?'))return;acepto.current=true;}
  const C=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;const r=new C(),id=++generacion.current;rec.current=r;base.current=actual.current.trimEnd();
  r.lang='es-UY';r.continuous=true;r.interimResults=true;r.maxAlternatives=1;
  const vigente=()=>id===generacion.current&&rec.current===r;
  r.onstart=()=>{if(!vigente())return;if(permiso.current)clearTimeout(permiso.current);permiso.current=null;r.__iniciadoR58=true;setEscucha(true);setAviso('Escuchando… el texto provisional se puede corregir al detener.');window.dispatchEvent(new Event('cerebronico:detener-voz'));window.dispatchEvent(new Event('cerebronico:dictado-inicio'));anunciarVozActiva(true);};
  r.onresult=(e:any)=>{if(!vigente())return;let t='';for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript+' ';const contenido=t.trim();if(contenido)onTextoRef.current(base.current+(base.current?' ':'')+contenido);};
  r.onerror=(e:any)=>{if(!vigente())return;const mapa:Record<string,string>={'not-allowed':'Permiso de micrófono denegado.','service-not-allowed':'Servicio de dictado no autorizado.','audio-capture':'No hay micrófono disponible.','network':'El servicio de dictado no respondió.','no-speech':'No se detectó voz.'};detener();setAviso((mapa[e.error]||'El dictado se detuvo: '+e.error)+ ' El borrador se conserva.');};
  r.onend=()=>{if(!vigente())return;detener();setAviso('Dictado terminado. Revisa y envía cuando quieras.');};
  try{setAviso('Solicitando micrófono…');r.start();permiso.current=setTimeout(()=>{if(vigente()&&!r.__iniciadoR58){detener();setAviso('El micrófono no comenzó en 12 segundos. Revisa el permiso y vuelve a intentar; el borrador se conserva.');}},12000);limite.current=setTimeout(()=>{if(vigente()){detener();setAviso('Dictado detenido a los 3 minutos; puedes iniciarlo otra vez.');}},180000);}
  catch{detener();setAviso('No se pudo iniciar el micrófono. El borrador se conserva.');}
 };
 return <span className="cn-audio-inline"><button type="button" data-cn="dictado-chat" aria-label={escucha?'Detener dictado':'Dictar pregunta'} aria-pressed={escucha} disabled={!soportado} onClick={alternar} className="cn-audio-boton" title={soportado?'Dictar al borrador, sin enviar automáticamente. Puede utilizar el servicio del navegador.':'Dictado no disponible en este navegador'}>{escucha?<MicOff size={14}/>:<Mic size={14}/>}<span>{escucha?'Parar':'Dictar'}</span></button>{aviso&&<AvisoAudio texto={aviso} duracionMs={rec.current?0:8000} onCerrar={()=>{detener();setAviso('');}} />}</span>;
}
