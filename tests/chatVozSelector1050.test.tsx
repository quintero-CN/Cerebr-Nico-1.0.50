import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { crearColaVoz } from '../src/utils/colaVoz';
import { trocearParaVoz } from '../src/utils/voz';
import { Header } from '../src/components/Header';
import { registrarGeminiTts } from '../server/routers/geminiTts';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (f:string) => readFileSync(path.join(root, f),'utf8');
let correctas=0;
function prueba(n:string,f:()=>void){f();correctas++;console.log('PASS '+n);}
// Reloj determinista, sintetizador que realmente recibe cada fragmento del controlador.
const original = { setTimeout, clearTimeout, setInterval, clearInterval };
let reloj=0, seq=0;
const timers = new Map<number,{at:number,fn:()=>void,interval:number}>();
(globalThis as any).setTimeout=(fn:()=>void,ms=0)=>{const id=++seq;timers.set(id,{at:reloj+ms,fn,interval:0});return id;};
(globalThis as any).clearTimeout=(id:number)=>timers.delete(id);
(globalThis as any).setInterval=(fn:()=>void,ms:number)=>{const id=++seq;timers.set(id,{at:reloj+ms,fn,interval:ms});return id;};
(globalThis as any).clearInterval=(id:number)=>timers.delete(id);
function avanzar(ms:number){const hasta=reloj+ms;let n=0;while(true){const next=[...timers].filter(([,t])=>t.at<=hasta).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;if(++n>10000)throw Error('bucle de temporizadores');reloj=next[1].at;timers.delete(next[0]);if(next[1].interval)timers.set(next[0],{...next[1],at:reloj+next[1].interval});next[1].fn();}reloj=hasta;}
const emitidos:any[]=[];let fin=0,fallos=0,avisos=0,cancelaciones=0;
const synth:any={speaking:true,paused:false,speak:(u:any)=>emitidos.push(u),cancel:()=>cancelaciones++,pause:()=>{},resume:()=>{}};
const crear=(text:string)=>({text,rate:1}) as SpeechSynthesisUtterance;
try{
 prueba('cola secuencial, no cientos de utterances en speak',()=>{const c=crearColaVoz({synth,crear,trozos:['uno','dos','tres'],terminado:()=>fin++,fallo:()=>fallos++});avanzar(0);assert.equal(emitidos.length,1);emitidos.at(-1).onend();avanzar(0);assert.equal(emitidos.length,2);emitidos.at(-1).onend();avanzar(0);emitidos.at(-1).onend();avanzar(0);assert.equal(fin,1);assert.equal(timers.size,0);c.detener();});
 prueba('onerror no cuenta un fragmento como leído',()=>{emitidos.length=0;const c=crearColaVoz({synth,crear,trozos:['a','b'],terminado:()=>fin++,fallo:()=>fallos++});avanzar(0);emitidos[0].onerror({error:'network'});avanzar(0);assert.equal(emitidos[1].text,'a');emitidos[1].onend();avanzar(0);assert.equal(emitidos[2].text,'b');c.detener();});
 prueba('motor mudo sin onend se recupera aunque !speaking',()=>{emitidos.length=0;synth.speaking=false;const c=crearColaVoz({synth,crear,trozos:['no saltar','final'],vigilanciaMs:10,terminado:()=>fin++,fallo:()=>fallos++,aviso:()=>avisos++});avanzar(0);avanzar(10);assert.equal(emitidos.length,2);assert.equal(emitidos[1].text,'no saltar');assert.equal(avisos,1);emitidos[1].onend();avanzar(0);assert.equal(emitidos[2].text,'final');c.detener();synth.speaking=true;});
 prueba('recuperación limitada: avisa y nunca simula final leído',()=>{emitidos.length=0;const antes=fin;const errores=fallos;crearColaVoz({synth,crear,trozos:['atascado','resto'],vigilanciaMs:10,terminado:()=>fin++,fallo:()=>fallos++});avanzar(20);assert.equal(emitidos.length,2);assert.equal(fallos,errores+1);assert.equal(fin,antes);assert.equal(timers.size,0);});
 prueba('cancelar bloquea eventos tardíos y vacía timers',()=>{emitidos.length=0;const c=crearColaVoz({synth,crear,trozos:['primero','segundo'],terminado:()=>fin++,fallo:()=>fallos++});avanzar(0);const viejo=emitidos[0];c.detener();viejo.onend();viejo.onerror({error:'interrupted'});avanzar(30000);assert.equal(emitidos.length,1);assert.equal(timers.size,0);});
 prueba('evidencia adjunta: todos los informes largos llegan al último trozo',()=>{const sesion=process.env.CN_TTS_EVIDENCIA ? JSON.parse(readFileSync(process.env.CN_TTS_EVIDENCIA,'utf8')) : {messages:[{role:'assistant',content:'Informe largo. Todas las frases deben leerse sin omitir el cierre. '.repeat(320)+'FIN DEL INFORME.'}]};for(const m of sesion.messages.filter((m:any)=>m.role==='assistant')){emitidos.length=0;const trozos=trocearParaVoz(m.content,180);const antes=fin;crearColaVoz({synth,crear,trozos,terminado:()=>fin++,fallo:()=>fallos++});avanzar(0);for(let i=0;i<trozos.length;i++){assert.equal(emitidos[i].text,trozos[i]);emitidos[i].onend();avanzar(0);}assert.equal(fin,antes+1);assert.equal(emitidos.at(-1).text,trozos.at(-1));assert.equal(timers.size,0);}});
}finally{Object.assign(globalThis, original);}
prueba('limpiar está junto a Mesa en la cabecera del Chat',()=>{const html=renderToStaticMarkup(<Header {...({telemetry:{},onLimpiarConversacion:()=>{},vistaActiva:'chat'} as any)} />);assert.match(html,/barra-limpiar-chat[\s\S]*barra-mesa/);assert.ok(!leer('src/components/ChatCenter.tsx').includes('title="Limpiar conversación"'));assert.match(leer('src/App.tsx'),/onLimpiarConversacion=\{handleClearSession\}/);});
prueba('limpiar no aparece en Previsualizador',()=>{const html=renderToStaticMarkup(<Header {...({telemetry:{},onLimpiarConversacion:()=>{},vistaActiva:'previsualizador'} as any)} />);assert.ok(!html.includes('barra-limpiar-chat'));});
prueba('selector integra los mismos callbacks de claves',()=>{assert.match(leer('src/App.tsx'),/apiKeyPanel=\{renderApiKeyPanel\(true\)\}/);assert.match(leer('src/components/ModelSelectorModal.tsx'),/mostrarClaves \? apiKeyPanel/);assert.match(leer('src/components/ApiKeyModal.tsx'),/cnkey-ollama-api/);});
prueba('Gemini segmenta y espera fin, cancela sin fallback tardío',()=>{const c=leer('src/components/ChatCenter.tsx');assert.match(c,/trocearParaVoz\(text, 1800\)/);assert.ok(!/cleanTextForSpeech\(fuente\)\.slice/.test(c));assert.match(c,/text: trozos\[indice\]/);assert.match(c,/audio\.onended =/);assert.match(c,/if \(!vigente\(\)\) return true/);assert.match(c,/trozos\.slice\(indice\)/);});
prueba('limpiar cancela voz, no borra archivos de workspace',()=>{const s=leer('src/App.tsx').split('const handleClearSession = () => {')[1].split('\n  };')[0];assert.match(s,/cerebronico:detener-voz/);assert.ok(!/setWorkspaceFiles|delete_file|rmSync/.test(s));});
// Endpoint real del router con respuestas SDK simuladas (sin credenciales reales).
const rutas:any={};registrarGeminiTts({get:()=>{},post:(url:string,fn:any)=>rutas[url]=fn} as any,()=>({models:{generateContent:async()=>({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{inlineData:{data:'AAAA'}}]}}]})}} as any));
let estado=200,cuerpo:any;const res:any={status:(n:number)=>{estado=n;return res},json:(v:any)=>{cuerpo=v;return res;}};
await rutas['/api/tts/gemini']({body:{text:'Texto',voice:'Kore'},headers:{}},res);
prueba('audio truncado MAX_TOKENS rechazado, no ok:true',()=>{assert.equal(estado,502);assert.equal(cuerpo.ok,false);});
console.log(`RESULTADO FINAL chatVozSelector1050: ${correctas} correctas · 0 fallos`);
