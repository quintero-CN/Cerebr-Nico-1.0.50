import {prepararChatLocal} from '../server/perfilLocal';
import {opcionesRespuestaDirectaLocal} from '../server/inferenciaLocal';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Header} from '../src/components/Header';
import {SECCIONES_PANEL} from '../src/components/PanelSecundario';
import {buildContextCachePayload} from '../src/utils/contextCache';
let ok=0,mal=0;
async function caso(n:string,f:()=>any){try{await f();ok++;console.log('PASS '+n);}catch(e:any){mal++;console.log('FALLO '+n+': '+e.stack);}}
let cambios=0;
const props:any={currentModel:'huihui_ai/qwen3.5-abliterated:2B',telemetry:{medido:true,port11434:true},workspaceFileCount:0,isLeftOpen:false,isRightOpen:false,isSoundMuted:false,expertMode:'general',perfilLocal:'chat',isStreaming:false,onCambiarPerfilLocal:()=>cambios++,onOpenModelSelector:()=>{},onDownloadZip:()=>{},onToggleLeft:()=>{},onToggleRight:()=>{},onToggleSound:()=>{},onExpertModeChange:()=>{}};
function todos(x:any):any[]{if(!x||typeof x!=='object')return [];return [x,...React.Children.toArray(x.props?.children).flatMap(todos)];}
function boton(p:any){const x=(Header as any)(p);return todos(x).find(x=>x.props?.['data-cn']==='barra-modo-local');}
await caso('modo está inmediatamente después de Previsualizador',()=>{const html=renderToStaticMarkup(<Header {...props}/>);const a=html.indexOf('data-cn="barra-previsualizador"'),b=html.indexOf('data-cn="barra-modo-local"'),c=html.indexOf('cn-chat-acciones-derecha');assert(a>=0&&a<b&&b<c);assert(html.includes('Modo: Chat'));});
await caso('modo agente visible y accesible',()=>{const html=renderToStaticMarkup(<Header {...props} perfilLocal="agente"/>);assert(html.includes('Modo: Agente'));assert(html.includes('aria-pressed="true"'));assert(html.includes('Modo de ejecución Chat o Agente'));});
await caso('botón invoca el callback único, no permisos paralelos',()=>{boton(props).props.onClick();assert.equal(cambios,1);assert.equal(boton(props).props.disabled,false);});
await caso('cambio durante respuesta cancela; evita control concurrente',()=>{assert.equal(boton({...props,isStreaming:true}).props.disabled,false);assert(boton({...props,isStreaming:true}).props.title.includes('cancela'));assert.equal(boton({...props,controlPCerebroOcupado:true}).props.disabled,true);});
await caso('mismo estado que el ajuste existente y el envío',()=>{const app=fs.readFileSync('src/App.tsx','utf8');assert(app.includes('perfilLocal={perfilLocal}'));assert(app.includes('onCambiarPerfilLocal={() => void cambiarControlPCerebro(perfilLocal === "agente" ? "chat" : "agente", pcMode)}'));assert(app.includes('value={perfilLocal} onChange={e => void cambiarControlPCerebro(e.target.value === "agente" ? "agente" : "chat",pcMode)}')); assert(!app.includes('cambiarControlPCerebro(perfilLocal === "agente" ? "chat" : "agente", false)'));assert(app.includes('perfilEjecucion: chatLocalLigero ? "chat" : "agente"'));});
await caso('toggle no activa permisos PC ni altera el modelo',()=>{const app=fs.readFileSync('src/App.tsx','utf8');const line=app.split('\n').find(l=>l.includes('onCambiarPerfilLocal='))!;assert(!line.includes('setPcMode'));assert(!line.includes('setCurrentModel'));assert(app.includes('const [perfilLocal, setPerfilLocal] = useState<"chat" | "agente">("chat")'));});
await caso('sin sección ni componente ni motor de idiomas',()=>{assert(!SECCIONES_PANEL.some(x=>(x.id as string)==='idiomas'));assert(!fs.existsSync('src/components/IdiomaInterfaz.tsx'));assert(!fs.existsSync('src/engine/idiomaInterfaz.ts'));});
await caso('traductor y selectores se retiraron de la app',()=>{const app=fs.readFileSync('src/App.tsx','utf8');for(const t of ['setResponseLanguage','textoTraduccion','Traducir en el chat','idiomas={<','RESPONSE_LANGUAGES'])assert(!app.includes(t),t);});
await caso('idioma persistido no se lee en cabecera ni voz',()=>{const header=fs.readFileSync('src/components/Header.tsx','utf8'),voz=fs.readFileSync('src/components/ChatCenter.tsx','utf8');assert(!header.includes('onLanguageChange'));assert(!voz.includes('LS_KEYS.RESPONSE_LANGUAGE'));assert(voz.includes('const vozManual = ttsVoice'));});
await caso('idioma de export antiguo no impone respuestas ni elimina el historial',()=>{const messages:any=[{role:'user',content:'bonjour',id:'1'}];for(const legacy of ['en','es','ru','zh-CN']){const r=buildContextCachePayload(messages,[],null,'bonjour',legacy);assert.deepEqual(r.history,[{role:'user',content:'bonjour'}]);assert(r.systemInstruction.includes('idioma del mensaje del usuario'));assert(!r.systemInstruction.includes('RUSO'));assert.deepEqual(r.hiddenSystemFiles,[]);}});
await caso('versión y configuración de inferencia conservadas',async()=>{
 assert.equal(JSON.parse(fs.readFileSync('package.json','utf8')).version,'1.0.50');
 const previo=process.env.CN_OLLAMA_HILOS;
 try {
  for(const hilos of [undefined,'2','3','4']) {
   if(hilos===undefined)delete process.env.CN_OLLAMA_HILOS;else process.env.CN_OLLAMA_HILOS=hilos;
   const p=prepararChatLocal({model:'modelo-local:1b',prompt:'hola'});
   assert.equal(p.options.num_ctx,4096);assert.equal(p.options.num_predict,512);
   const request=await opcionesRespuestaDirectaLocal('http://127.0.0.1:11434/api/chat',{method:'POST',body:JSON.stringify(p)});
   assert.equal(JSON.parse(request.body as string).options.num_thread,Number(hilos||3));
  }
 } finally {if(previo===undefined)delete process.env.CN_OLLAMA_HILOS;else process.env.CN_OLLAMA_HILOS=previo;}
});
console.log(`RESULTADO FINAL cabeceraModoSinIdiomas1050: ${ok} correctas · ${mal} fallos`);process.exitCode=mal?1:0;
