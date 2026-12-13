import { AvisoAudio } from "./AvisoAudio";
import React,{useEffect,useRef,useState} from 'react';
import {Volume2,VolumeX} from 'lucide-react';
import {crearSegmentadorVoz} from '../utils/vozEnVivo';
import {crearColaVoz} from '../utils/colaVoz';
import {cargarConfigTts,esVozGemini} from '../utils/ttsConfig';
import {anunciarVozActiva} from '../utils/vozActiva';
/** Voz incremental del navegador: no hace peticiones Gemini ni cambia inferencia. */
export function VozEnVivo({texto,enCurso,silenciado=false}:{texto:string;enCurso:boolean;silenciado?:boolean}){
 const [on,setOn]=useState(()=>{try{return localStorage.getItem('cn.vozEnVivo.on')==='1';}catch{return false;}});
 const [aviso,setAviso]=useState('');const segmentador=useRef(crearSegmentadorVoz());
 const cola=useRef<string[]>([]),reproductor=useRef<ReturnType<typeof crearColaVoz>|null>(null);
 const turno=useRef(0),antes=useRef(false),pausado=useRef(false),ultimo=useRef('');
 const dictadoActivo=useRef(false);
 const activo=useRef(on&&!silenciado);activo.current=on&&!silenciado;
 const parar=()=>{turno.current++;cola.current=[];if(reproductor.current){reproductor.current.detener();reproductor.current=null;anunciarVozActiva(false);}};
 const avanzar=()=>{
  if(!activo.current||dictadoActivo.current||pausado.current||reproductor.current||!cola.current.length)return;
  const synth=window.speechSynthesis;if(!synth){setAviso('Voz no disponible en este navegador.');pausado.current=true;return;}
  const id=turno.current,parte=cola.current.shift()!,cfg=cargarConfigTts();
  anunciarVozActiva(true);
  reproductor.current=crearColaVoz({synth,trozos:[parte],crear:(t)=>{const u=new SpeechSynthesisUtterance(t);u.lang='es-UY';u.rate=cfg.rate;u.pitch=cfg.pitch;u.volume=1;
   const voces=synth.getVoices();u.voice=(!esVozGemini(cfg.voz)&&voces.find(v=>v.voiceURI===cfg.voz||v.name===cfg.voz))||voces.find(v=>/^es\b/i.test(v.lang))||null;return u;},
   terminado:()=>{if(id!==turno.current)return;reproductor.current=null;anunciarVozActiva(false);avanzar();},
   fallo:(m)=>{if(id!==turno.current)return;reproductor.current=null;anunciarVozActiva(false);cola.current.unshift(parte);pausado.current=true;setAviso(m+' Pulsa Voz para reactivar.');}});
 };
 const agregar=(final=false,forzar=false)=>{
  if(!activo.current||dictadoActivo.current||pausado.current)return;
  try{const partes=segmentador.current.extraer(ultimo.current,final,forzar);cola.current.push(...partes);// R58: la cola pendiente se drena hasta el final, nunca se borra por atraso.
avanzar();}
  catch(e){parar();pausado.current=true;setAviso(String((e as Error).message));}
 };
 useEffect(()=>{
  if(enCurso&&!antes.current){parar();segmentador.current.reiniciar();pausado.current=false;ultimo.current='';setAviso('');}
  if(enCurso||texto)ultimo.current=texto;
  if(!enCurso&&antes.current)agregar(true);
  antes.current=enCurso;
 },[texto,enCurso]);
 useEffect(()=>{if(!enCurso)return;const espera=setTimeout(()=>agregar(),300);return()=>clearTimeout(espera);},[texto,enCurso]);
 useEffect(()=>{const timer=setInterval(()=>{if(antes.current)agregar(false,true);},900);return()=>clearInterval(timer);},[]);
 useEffect(()=>{try{localStorage.setItem('cn.vozEnVivo.on',on?'1':'0');}catch{}if(!on||silenciado)parar();},[on,silenciado]);
 useEffect(()=>{
  const cancelar=()=>{parar();pausado.current=true;setAviso('');};const dictando=()=>{dictadoActivo.current=true;cancelar();};const finDictado=()=>{dictadoActivo.current=false;};window.addEventListener('cerebronico:cancelar-audio',cancelar);
  window.addEventListener('cerebronico:dictado-inicio',dictando);window.addEventListener('cerebronico:dictado-fin',finDictado);
  window.addEventListener('cerebronico:detener-voz-en-vivo',cancelar);
  return()=>{window.removeEventListener('cerebronico:cancelar-audio',cancelar);window.removeEventListener('cerebronico:dictado-inicio',dictando);window.removeEventListener('cerebronico:dictado-fin',finDictado);window.removeEventListener('cerebronico:detener-voz-en-vivo',cancelar);parar();};
 },[]);
 const alternar=()=>{
  if(on&&!pausado.current){setOn(false);parar();return;}
  window.dispatchEvent(new Event('cerebronico:detener-voz'));
  if(!pausado.current){parar();segmentador.current.reiniciar();segmentador.current.extraer(ultimo.current,true);}
  pausado.current=false;activo.current=!silenciado;setOn(true);setAviso('');
  // Gesto de usuario: despierta el motor sin leer una respuesta histórica.
  try{window.speechSynthesis?.resume();}catch{}
  agregar(!antes.current,true);avanzar();
 };
 return <span className="cn-audio-inline"><button type="button" data-cn="voz-en-vivo" aria-label="Voz del chat en vivo" aria-pressed={on&&!silenciado&&!pausado.current} onClick={alternar} disabled={silenciado}
 className="cn-audio-boton" title={aviso||'Voz en vivo del navegador: activar/apagar. Lee frases nuevas con una breve demora; lee también el código y termina la cola pendiente.'}>
 {on&&!silenciado?<Volume2 size={14}/>:<VolumeX size={14}/>}<span>Voz</span></button>{aviso&&<AvisoAudio texto={aviso} onCerrar={()=>setAviso('')} />}</span>;
}
