/** R49: datos observados, documentación exacta y desconocidos; nunca deducir capacidades del nombre. */
export type MetadatosModelo = { size?: number; context_length?: number; inputTokenLimit?: number; contextWindow?: string; max_output_tokens?: number; outputTokenLimit?: number; capabilities?: string[]; vision?: boolean; tools?: boolean; details?: {parameter_size?: string; quantization_level?: string}; origen?: string };
export type FichaModelo = { tamano: string; parametros: string; contexto: string; salida: string; vision: string; herramientas: string; razonamiento: string; fuente: string; alias?: string };
export const claveFicha = (provider: string, id: string) => `${provider}:${id.toLowerCase()}`;
export const DOC_DEEPSEEK = 'https://api-docs.deepseek.com/quick_start/pricing/';
export const DOC_GLM = 'https://docs.z.ai/guides/llm/glm-4.5';
export const DEEPSEEK_ACTUALES = [
 {id:'deepseek-flash',name:'DeepSeek Flash',provider:'deepseek',description:'DeepSeek-V4.1-Flash-1017. Texto, visión y herramientas. Documentación consultada 09/12/2026.',contextWindow:'1M'},
 {id:'deepseek-v4-pro',name:'DeepSeek V4 Pro',provider:'deepseek',description:'DeepSeek-V4-Pro-0813. Texto y herramientas; sin visión. Documentación consultada 09/12/2026.',contextWindow:'1M'},
];
export function extraerMetadatos(m: any, origen: string): MetadatosModelo {
 const out: MetadatosModelo={origen}; if(!m || typeof m!=='object') return out;
 for(const k of ['size','context_length','inputTokenLimit','max_output_tokens','outputTokenLimit'] as const) if(typeof m[k]==='number' && Number.isFinite(m[k]) && m[k]>0) out[k]=m[k];
 if(typeof m.contextWindow==='string') out.contextWindow=m.contextWindow;
 for(const k of ['vision','tools'] as const) if(typeof m[k]==='boolean') out[k]=m[k];
 if(Array.isArray(m.capabilities)) out.capabilities=m.capabilities.filter((c:any)=>typeof c==='string');
 if(m.details) out.details={parameter_size:typeof m.details.parameter_size==='string'?m.details.parameter_size:undefined,quantization_level:typeof m.details.quantization_level==='string'?m.details.quantization_level:undefined};
 if(m.architecture?.input_modalities?.includes('image')) out.vision=true;
 if(Array.isArray(m.supported_parameters)&&m.supported_parameters.includes('tools')) out.tools=true;
 return out;
}
const tokens=(n?:number)=>n ? `${n.toLocaleString('es-UY')} tokens` : 'No informado';
export function fichaModelo(model: {name:string; provider:string; size?:string; contextWindow?:string; category?:string}, meta?: MetadatosModelo): FichaModelo {
 const f: FichaModelo={tamano: model.provider==='ollama'?'No informado':'Nube · peso no publicado',parametros:'No publicados',contexto:'No confirmado',salida:'No informado',vision:'No confirmado',herramientas:'No confirmado',razonamiento:'No confirmado',fuente:'Sin ficha técnica confirmada'};
 if(model.provider==='ollama' && model.size && /\d.*(?:MB|GB|GiB|MiB)/i.test(model.size)) {f.tamano=`${model.size} · catálogo, aproximado`;f.fuente='Catálogo local, no verificado en esta instalación';}
 const id=model.name.toLowerCase();
 if(model.provider==='deepseek' && ['deepseek-flash','deepseek-v4-pro','deepseek-v4-flash','deepseek-v4-flash-vision-exp'].includes(id)) {
  Object.assign(f,{contexto:'1M tokens',salida:'384K tokens · máximo',vision:id==='deepseek-v4-pro'?'No':'Sí',herramientas:'Sí',razonamiento:'Sí · modo con/sin pensamiento',fuente:`Documentación oficial · 09/12/2026 · ${DOC_DEEPSEEK}`});
  if(id==='deepseek-v4-flash'||id==='deepseek-v4-flash-vision-exp') f.alias='Alias heredado → deepseek-flash';
 }
 if(model.provider==='zai' && ['glm-4.5','glm-4.5-air','glm-4.5-flash'].includes(id)) {
  Object.assign(f,{contexto:'128K tokens',salida:'96K tokens · máximo',vision:'No · entrada de texto',herramientas:'Sí',razonamiento:'Sí · modo híbrido',fuente:`Documentación oficial · 09/12/2026 · ${DOC_GLM}`});
  if(id==='glm-4.5-flash') f.vision='No confirmado · no confundir con GLM-4.5V';
  if(id==='glm-4.5')f.parametros='355B totales · 32B activos';
  if(id==='glm-4.5-air')f.parametros='106B totales · 12B activos';
 }
 if(meta) {
  const esApi=meta.origen==='API' || meta.origen==='Ollama';
  if(esApi) {
   f.fuente+=` · Datos recibidos de ${meta.origen}`;
   if(meta.size)f.tamano=`${(meta.size/1024**3).toFixed(2)} GiB · archivo`;
   if(meta.details?.parameter_size)f.parametros=meta.details.parameter_size+(meta.details.quantization_level?` · ${meta.details.quantization_level}`:'');
   if(meta.context_length||meta.inputTokenLimit)f.contexto=tokens(meta.context_length||meta.inputTokenLimit);
   if(meta.max_output_tokens||meta.outputTokenLimit)f.salida=tokens(meta.max_output_tokens||meta.outputTokenLimit);
   if(typeof meta.vision==='boolean')f.vision=meta.vision?'Sí · API':'No · API';
   if(typeof meta.tools==='boolean')f.herramientas=meta.tools?'Sí · API':'No · API';
   if(meta.capabilities) {
    f.vision=meta.capabilities.includes('vision')?'Sí · API':'No · API';
    f.herramientas=meta.capabilities.includes('tools')?'Sí · API':'No · API';
    f.razonamiento=meta.capabilities.includes('thinking')?'Sí · API':'No declarado por API';
   }
  } else f.fuente+=' · Catálogo de reserva; disponibilidad no comprobada';
 }
 if(model.category==='small' && /embed/i.test(id)) {f.herramientas='No aplica · embeddings';f.razonamiento='No aplica · embeddings';}
 return f;
}
