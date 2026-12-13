import fs from 'node:fs';import {transformSync} from 'esbuild';
export const app=fs.readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
export function arnes(ocupado=true){
 const i=app.indexOf('  const handleLaunchQueuedMessage = '),f=app.indexOf('\n  const handleSendMessageWithRAG = ',i);const code=transformSync(app.slice(i,f),{loader:'tsx'}).code;
 const c:any={bloqueoPCerebroRef:{current:false},messageQueueRef:{current:[{id:'a',text:'primero',attachments:[]},{id:'b',text:'elegido',attachments:[]},{id:'c',text:'tercero',attachments:[]}]},fondosRef:{current:new Map()},colaPausadaRef:{current:true},isStreamingRef:{current:ocupado},preparingSendRef:{current:false},despachoColaRef:{current:false},currentModelRef:{current:'deepseek-r1:1.5b'},providerRef:{current:'ollama'},messagesRef:{current:[{id:'hilo-a',role:'user',content:'Trabajo'}]},aclaracionActivaRef:{current:{turno:'turno-a',controlId:'control-a',hilo:'hilo-a',model:'deepseek-r1:1.5b',provider:'ollama'}},aclaracionesPendientesRef:{current:new Set()},requests:[],logs:[],dispatch:0,responder:async()=>({ok:true,json:async()=>({ok:true})})};
 const vars={...c,setMessageQueue:(fn:any)=>{c.messageQueueRef.current=fn(c.messageQueueRef.current);},setTerminalLogs:(fn:any)=>{c.logs=fn(c.logs);},desencolarSiguiente:()=>{c.dispatch++;},textoSeguro:String,fetch:async(url:string,opts:any)=>{c.requests.push([url,JSON.parse(opts.body)]);return c.responder();}};
 c.launch=new Function(...Object.keys(vars),code+';return handleLaunchQueuedMessage;')(...Object.values(vars));return c;
}
export function confirmacion(c:any){
 const i=app.indexOf("          if(event.type==='aclaracion-incorporada')"),f=app.indexOf('          // v1.48.0',i);const code=transformSync('const recibir=(event:any)=>{'+app.slice(i,f)+'};',{loader:'tsx'}).code;
 c.aclaracionesIncorporadasRef={current:[]};const vars={...c,setMessages:(m:any)=>{c.visible=m;},setMessageQueue:(fn:any)=>{c.messageQueueRef.current=fn(c.messageQueueRef.current);},setTerminalLogs:(fn:any)=>{c.logs=fn(c.logs);}};
 return new Function(...Object.keys(vars),code+';return recibir;')(...Object.values(vars));
}
