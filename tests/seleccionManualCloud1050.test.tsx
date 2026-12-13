import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { ModelSelectorModal } from '../src/components/ModelSelectorModal';
import { resolverOllama } from '../src/engine/direccionOllama';
import { crearFetchOllama } from '../server/ollamaAutenticado';
import { intentarPivotLocal } from '../server/pivotEnVivo';
import { normalizarParametrosCloud, fetchCloud } from '../server/fetchCloud';
import { diagnosticoGemini } from '../src/engine/fusibleGemini';
import { runInNewContext } from 'node:vm';
import { AdvancedFeatures } from '../src/engine/advancedFeatures';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let correctas=0,fallos=0;
const comprobar=(n:string,c:boolean)=>{console.log(`${c?'PASS':'FAIL'} ${n}`);c?correctas++:fallos++;};
const src=(n:string)=>readFileSync(path.join(root,n),'utf8');
function render(installed:string[]) { return renderToStaticMarkup(<ModelSelectorModal isOpen currentModel="qwen2.5-coder:7b" installedOllamaModels={installed} onClose={()=>{}} onSelectModel={()=>{}} />); }
// ENTRADA HOSTIL: tags 1.5b/7b, sufijo .ollama, URL /api y permiso antiguo si.
// SSR exercises the real merge, not a copied implementation.
const a=render(['qwen2.5-coder:7b']);
comprobar('7b conserva ficha 4.7 GB', /qwen2\.5-coder:7b[\s\S]{0,2200}4\.7 GB/.test(a));
comprobar('1.5b conserva 986 MB', /qwen2\.5-coder:1\.5b[\s\S]{0,2200}986 MB/.test(a));
render(['qwen2.5-coder:1.5b.ollama']);
const b=render(['qwen2.5-coder:7b','qwen2.5-coder:1.5b']);
comprobar('abrir varias veces no muta catálogo compartido', /qwen2\.5-coder:7b[\s\S]{0,2200}4\.7 GB/.test(b)&&/qwen2\.5-coder:1\.5b[\s\S]{0,2200}986 MB/.test(b));
for(const raw of ['https://ollama.com','https://ollama.com/','https://ollama.com/api','https://ollama.com/api/']) comprobar(`cloud normaliza ${raw}`, resolverOllama({OLLAMA_URL:raw}).base==='https://ollama.com');
comprobar('local conserva puerto 11434',resolverOllama({OLLAMA_URL:'localhost'}).base==='http://127.0.0.1:11434');
comprobar('puerto HTTPS explícito se conserva',resolverOllama({OLLAMA_URL:'https://ejemplo.test:8443/api'}).base==='https://ejemplo.test:8443');
let capturado:any;
const simular=(async(input:any,init:any)=>{capturado={url:String(input),headers:new Headers(init.headers),redirect:init.redirect};return new Response('{}');}) as typeof fetch;
const f=crearFetchOllama('https://ollama.com','  clave-de-prueba  ',simular);
await f(`${resolverOllama({OLLAMA_URL:'https://ollama.com/api'}).base}/api/chat`);
comprobar('ruta cloud chat sin api duplicado',capturado.url==='https://ollama.com/api/chat');
comprobar('Bearer limpio',capturado.headers.get('Authorization')==='Bearer clave-de-prueba');
comprobar('no sigue redirect con clave',capturado.redirect==='error');
await f('https://otro.test/api/chat');comprobar('no filtra clave a otro origen',!capturado.headers.has('Authorization'));
for(const consentimiento of ['si','preguntar','no'] as const){const d=intentarPivotLocal({modeloEnVuelo:'qwen2.5-coder:7b',inventarioLocal:{modelos:['qwen2.5-coder:7b','qwen2.5-coder:1.5b'],cargados:['qwen2.5-coder:1.5b']},textoEntregado:0,pivotesUsados:0,consentimiento,relojLocalMs:600000,relojLocalEtiqueta:'prueba'});comprobar(`silencio no cambia modelo ni con permiso antiguo ${consentimiento}`,!d.continuar&&!d.modelo);}
const features=new AdvancedFeatures(path.join(root,'temp','seleccion-manual-prueba'));
comprobar('capacidad no se enciende con auto_relay=true',features.setOn('auto_relay',true)===false);
comprobar('auto_relay siempre apagado',features.isOn('auto_relay')===false);
comprobar('catálogo no anuncia relevo activo',features.catalog().find(f=>f.id==='auto_relay')?.activada===false);
const app=src('src/App.tsx');
// No usa la API JS clásica de TypeScript (no disponible en todos los runtimes 7.x).
const appJS=transformSync(app,{loader:'tsx',target:'es2022',format:'esm'}).code;
/** Lector de delimitadores sobre JS ya validado por esbuild: ignora literales y comentarios. */
function cierreJS(texto:string,inicio:number):number {
 const stack:string[]=[]; const pares:Record<string,string>={'(':')','[':']','{':'}'};
 let anterior='';
 for(let i=inicio;i<texto.length;i++){
  const c=texto[i];
  if(c==='"'||c==="'"||c==='`') {const q=c; for(i++;i<texto.length;i++){if(texto[i]==='\\'){i++;continue;}if(texto[i]===q)break;} anterior='literal';continue;}
  if(c==='/'&&texto[i+1]==='/'){while(i<texto.length&&texto[i]!=='\n')i++;continue;}
  if(c==='/'&&texto[i+1]==='*'){const fin=texto.indexOf('*/',i+2);if(fin<0)throw new Error('comentario sin cierre');i=fin+1;continue;}
  if(c==='/'&&(!anterior||/[=(,:!&|?;{\[]/.test(anterior)||/\b(?:return|throw|case|yield|await)\s*$/.test(texto.slice(0,i)))){let clase=false;for(i++;i<texto.length;i++){if(texto[i]==='\\'){i++;continue;}if(texto[i]==='[')clase=true;else if(texto[i]===']')clase=false;else if(texto[i]==='/'&&!clase)break;}anterior='literal';continue;}
  if(pares[c])stack.push(pares[c]);
  else if(c===')'||c===']'||c==='}') {if(stack.pop()!==c)throw new Error('delimitador incompatible');if(!stack.length)return i;}
  if(!/\s/.test(c))anterior=c;
 }
 throw new Error('expresión sin cierre');
}
function contarSettersEnSondas(js:string):number {
 let cantidad=0;
 const re=/\b(?:const|let|var)\s+(fetch(?:GeminiFree|OpenRouterFree|OpenaiAvailable|ZaiFree|GroqFree|Custom|Installed|Cerebras|Mistral|Together|Deepseek|Fireworks)\w*)\s*=\s*useCallback\s*\(/g;
 for(const m of js.matchAll(re)){const inicio=m.index!+m[0].lastIndexOf('(');const cuerpo=js.slice(inicio,cierreJS(js,inicio)+1);if(/setCurrentModel\(|setProvider\(/.test(cuerpo))cantidad++;}
 return cantidad;
}
const autoSetters=contarSettersEnSondas(appJS);
const sondasEncontradas=(appJS.match(/\b(?:const|let|var)\s+fetch(?:GeminiFree|OpenRouterFree|OpenaiAvailable|ZaiFree|GroqFree|Custom|Installed|Cerebras|Mistral|Together|Deepseek|Fireworks)\w*\s*=\s*useCallback\s*\(/g)||[]).length;
comprobar('lector audita las sondas reales y no un conjunto vacío',sondasEncontradas>=10);
comprobar('sondas de catálogo no modifican selección',autoSetters===0);
comprobar('relevo bloqueado aunque preferencia antigua sea 1',/const relevoPrefido = \(\): boolean => false/.test(app));
comprobar('primera apertura no elige cerebro/auto',/loadString\(LS_KEYS.CURRENT_MODEL, ""\)/.test(app));
const server=src('server.ts');comprobar('sin rotación proveedores en stream',!server.includes('const dec = resolverFailoverNube(') && !server.includes('provider === "gemini" || model.startsWith("gemini")'));
comprobar('Gemini solo intenta modelo pedido',/filtrarModelosChatGemini\(modeloPedidoEsReal \? \[String\(model\)\] : \[\]\)/.test(server));
comprobar('CSS un solo scroll en Opciones',/\.cn-panel-contenido \[data-cn="explorador"\]\{height:auto/.test(src('src/index.css')));
// DEFECTO SEMBRADO: una sonda que altera la selección debe ponerse roja.
comprobar('sonda mutada con setter se detecta',contarSettersEnSondas('const fetchGeminiFreeModels = useCallback(async () => { setCurrentModel("otro"); }, []);')===1);
comprobar('setter fuera de sonda no es falso positivo',contarSettersEnSondas('const fetchGeminiFreeModels = useCallback(async () => { return /[(]/.test("("); }, []); setCurrentModel("manual");')===0);
comprobar('suite no depende de ScriptTarget.Latest',!src('tests/seleccionManualCloud1050.test.tsx').includes('ts'+'.ScriptTarget'));

// Respuesta real aportada por Mario: error 1210 de Z.ai para temperature.
for(const [valor,esperado] of [[2,1],[1.5,1],[-1,0],[0,0],[0.7,0.7],[1,1],[null,0.5],['2',0.5]] as const){
  const init={method:'POST',body:JSON.stringify({model:'glm-4.5-flash',temperature:valor,messages:[{role:'user',content:'hola'}]})};
  const salida=normalizarParametrosCloud('https://api.z.ai/api/paas/v4/chat/completions',init);
  const payload=JSON.parse(String(salida.body));
  comprobar(`Z.ai temperature ${JSON.stringify(valor)} -> ${esperado}`,payload.temperature===esperado&&payload.model==='glm-4.5-flash'&&JSON.parse(init.body).temperature===valor);
}
const sinTemperatura={body:JSON.stringify({model:'glm-4.5-flash'})};
comprobar('sin temperature no agrega parametro',normalizarParametrosCloud('https://api.z.ai/api/paas/v4/chat/completions',sinTemperatura)===sinTemperatura);
for(const url of ['https://openrouter.ai/api/v1/chat/completions','http://127.0.0.1:11434/api/chat','https://api.z.ai.otro.test/chat']){
 const init={body:JSON.stringify({temperature:1.8})};
 comprobar(`no aplica rango Z.ai a ${url}`,normalizarParametrosCloud(url,init)===init);
}
const fetchAnterior=globalThis.fetch;
let bodyEnRed:any;
try {
 globalThis.fetch=(async(_u:any,i:any)=>{bodyEnRed=JSON.parse(i.body);return new Response('{}',{status:200});}) as typeof fetch;
 await fetchCloud('https://api.z.ai/api/paas/v4/chat/completions',{method:'POST',body:JSON.stringify({model:'glm-4.5-flash',temperature:1.8,messages:[{role:'user',content:'hola'}]})});
 comprobar('cable real fetchCloud envia rango valido al transporte',bodyEnRed.temperature===1&&bodyEnRed.model==='glm-4.5-flash');
}finally{globalThis.fetch=fetchAnterior;}
const baja='404 NOT_FOUND: This model models/gemini-2.5-flash-lite is no longer available to new users';
comprobar('Gemini retirado no se anuncia temporal ni se promete otra nube',/ya no está disponible/.test(diagnosticoGemini(baja))&&!/temporal|LISTA SEGURA/.test(diagnosticoGemini(baja)));
comprobar('Gemini 400 no se atribuye automaticamente a clave',/parámetro/.test(diagnosticoGemini('400 INVALID_ARGUMENT: unsupported setting')));
comprobar('Gemini cuota respeta espera sin inventar limite diario',/tiempo de espera/.test(diagnosticoGemini('429 RESOURCE_EXHAUSTED')));
comprobar('cable diagnostico del stream usa causa real',server.includes('const diagnosis = diagnosticoGemini(geminiMsg)'));
const inicioConsejo=appJS.indexOf('function consejoDeError(');
if(inicioConsejo<0) throw new Error('no se encontró consejoDeError real');
const inicioCuerpo=appJS.indexOf('{',inicioConsejo);
const consejoJS=appJS.slice(inicioConsejo,cierreJS(appJS,inicioCuerpo)+1);
const ejecutarConsejo=(mensaje:string):string=>runInNewContext(consejoJS+';consejoDeError(entrada)',{entrada:mensaje,PATRON_FALLO_DE_RED:/Failed to fetch|fetch failed/i,consejoFalloDeRed:()=> 'red local'}, {timeout:1000});
const errorZai='❌ Z.ai no pudo responder para el modelo "glm-4.5-flash": The temperature parameter is illegal.: 限制数值范围[0,1]';
comprobar('consejo real de Z.ai reconoce respuesta y parametro',/recibió la petición/.test(ejecutarConsejo(errorZai))&&!/no llegó/.test(ejecutarConsejo(errorZai)));
comprobar('consejo real no suma revisar clave tras modelo retirado',ejecutarConsejo('❌ Gemini no pudo responder: '+baja)==='');
comprobar('red local sigue separada de error proveedor',ejecutarConsejo('Error de comunicación con gemini: Failed to fetch')==='red local');
console.log(`RESULTADO FINAL seleccionManualCloud1050: ${correctas} correctas · ${fallos} fallos`);if(fallos)process.exit(1);
