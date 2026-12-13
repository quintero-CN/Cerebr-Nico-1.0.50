import {extraerLlamadasEnTexto,techoPasosConProgreso,esHerramientaDeObra,esHerramientaDeEjecucion} from '../src/engine/cicloHerramientasOpenAICompat';
import {firmaArgsOllama} from './firmaArgsOllama';
export function normalizarRespuestaOllama(msg:any,herramientas:any[]):{message:any;truncado:boolean} {
 const validos=new Set(herramientas.map(t=>String(t?.function?.name||t?.name||'')).filter(Boolean));
 if(Array.isArray(msg?.tool_calls)&&msg.tool_calls.length){const texto=normalizarRespuestaOllama({...msg,tool_calls:[]},herramientas);return {message:{...msg,content:texto.message.content},truncado:false};}
 const texto=String(msg?.content||'');const llamadas:any[]=[];let limpio=texto;let truncado=false;
 if(texto.includes('<|open|>call')) {
  const re=/<\|open\|>call tool="([\w-]+)" index="\d+"<\|sep\|>([\s\S]*?)<\|close\|>call/g;let m;
  while((m=re.exec(texto))) {if(!validos.has(m[1]))continue;const args:any={};const ar=/<\|open\|>argument key="([\w-]+)" type="(string|number|boolean|object|array)"<\|sep\|>([\s\S]*?)<\|close\|>argument<\|sep\|>/g;let a;let fin=0;let ok=true;
   while((a=ar.exec(m[2]))) {if(m[2].slice(fin,a.index).trim()){ok=false;break;}fin=ar.lastIndex;try{args[a[1]]=a[2]==='string'?a[3]:JSON.parse(a[3]);if(a[2]==='number'&&(typeof args[a[1]]!=='number'||!Number.isFinite(args[a[1]])))ok=false;}catch{ok=false;}}
   if(!ok||m[2].slice(fin).trim())continue;
   llamadas.push({function:{name:m[1],arguments:args}});limpio=limpio.replace(m[0],'');
  }
  truncado=limpio.includes('<|open|>call');limpio=limpio.split('<|open|>tools')[0].split('<|open|>call')[0].trim();
 } else {
  try{const j=JSON.parse(texto.trim());if(j?.type==='set_plan'&&validos.has('set_plan')&&Array.isArray(j.tasks)&&j.tasks.length){llamadas.push({function:{name:'set_plan',arguments:{tasks:j.tasks}}});limpio='';}}catch{}
  if(!llamadas.length) {const extra=extraerLlamadasEnTexto(texto,validos);for(const l of extra.llamadas){try{llamadas.push({function:{name:l.name,arguments:JSON.parse(l.arguments)}})}catch{}}if(llamadas.length)limpio=extra.textoLimpio;}
 }
 return {message:{...msg,content:limpio,tool_calls:llamadas},truncado};
}
export function herramientasConPlan(herramientas:any[],catalogo:any[]):any[]{const resultado=[...herramientas];if(!resultado.length)return resultado;for(const n of ['set_plan','update_task'])if(!resultado.some(t=>(t.function?.name||t.name)===n)){const t=catalogo.find(t=>(t.function?.name||t.name)===n);if(t)resultado.push(t);}return resultado;}
export class ProgresoOllama {
 private fallosEjecucion=0;private vistas=new Set<string>();private escritos=0;private lecturas=0;private ejecuciones=0;
 registrar(nombre:string,args:any,ok:boolean):void{const ejecucion=/^(run_command|run_tests|pc_exec|exec|terminal_enviar)$/.test(nombre);if(!ok&&ejecucion)this.fallosEjecucion++;if(ok&&(ejecucion||esHerramientaDeObra(nombre)))this.fallosEjecucion=0;const clave=nombre+':'+firmaArgsOllama(args);if(!ok||this.vistas.has(clave))return;this.vistas.add(clave);if(esHerramientaDeObra(nombre))this.escritos++;else if(/^(pc_read_file|pc_list_dir|read_file|read_file_range|list_files|fs_read|fs_list|search_files)$/.test(nombre))this.lecturas++;else if(esHerramientaDeEjecucion(nombre))this.ejecuciones++;}
 corte():string|null{return this.fallosEjecucion>=3?"3 ejecuciones fallidas sin corrección verificada; no se insiste ni se declara completado":null;}
 techo(base:number,tope:number):number{return techoPasosConProgreso(this.escritos,this.lecturas,this.ejecuciones,base,tope);}
}
export function requiereRamLocal(modelo:any):boolean{return !(modelo?.remote_model||modelo?.remote_host||modelo?.remoteModel||modelo?.remoteHost||/-cloud(?::|$)/i.test(String(modelo?.name||modelo?.model||'')));}
