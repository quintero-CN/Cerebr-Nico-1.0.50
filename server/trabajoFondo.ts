import type { Express, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { crearFetchLocal, conTurnoLocal } from './inferenciaLocal';
import { crearFetchOllama } from './ollamaAutenticado';
import { fetchFondo } from './transporteFondo';

const endpoints: Record<string, string> = {
  zai:'https://api.z.ai/api/paas/v4/chat/completions', openai:'https://api.openai.com/v1/chat/completions',
  groq:'https://api.groq.com/openai/v1/chat/completions', openrouter:'https://openrouter.ai/api/v1/chat/completions',
  deepseek:'https://api.deepseek.com/v1/chat/completions', mistral:'https://api.mistral.ai/v1/chat/completions',
  together:'https://api.together.xyz/v1/chat/completions', cerebras:'https://api.cerebras.ai/v1/chat/completions',
  fireworks:'https://api.fireworks.ai/inference/v1/chat/completions',
};
const campos: Record<string,string> = {zai:'zaiApiKey',openai:'openaiApiKey',groq:'groqApiKey',openrouter:'openrouterApiKey',deepseek:'deepseekApiKey',mistral:'mistralApiKey',together:'togetherApiKey',cerebras:'cerebrasApiKey',fireworks:'fireworksApiKey'};
const SOLO_PROPUESTA = 'CANAL DE PREPARACIÓN INDEPENDIENTE. Sólo redactás una propuesta para la orden del usuario. No hay herramientas, ejecución, acceso a disco ni autorización para escribir. No afirmes haber ejecutado ni comprobado nada. La propuesta se revisará contra el proyecto actual después del turno principal. Respondé con pasos y cambios concretos.';
export function prepararFondo(b: any) {
  if (b?.perfilEjecucion !== 'chat' || b?.pcMode === true || b?.controlId) throw new Error('El canal de fondo no admite acciones ni control del turno principal.');
  if (b.attachments?.length) throw new Error('Fondo admite texto; los adjuntos se conservan en la cola principal.');
  const model = String(b.model || '').trim(), provider = String(b.provider || '');
  const prompt = String(b.prompt || '');
  if (!model || !prompt.trim()) throw new Error('Falta modelo explícito o mensaje.');
  if (!['ollama','gemini','custom',...Object.keys(endpoints)].includes(provider)) throw new Error('Proveedor de fondo no admitido.');
  if (/-cloud|:cloud|cloud\b/i.test(model) && provider === 'ollama') throw new Error('Seleccioná el proveedor cloud explícitamente; no se cambia el motor.');
  if (provider !== 'ollama' && provider !== 'custom' && /^[^/\s]+:[^/\s]+$/.test(model)) throw new Error('Modelo y proveedor incompatibles; no se cambió la selección.');
  const system = SOLO_PROPUESTA + '\n\nContexto de la sesión (no autoriza acciones en este canal):\n' + String(b.systemInstruction || '');
  const history = (Array.isArray(b.history) ? b.history : []).filter((m:any) => ['user','assistant'].includes(m?.role) && typeof m.content === 'string').map((m:any) => ({role:m.role,content:m.content}));
  // No mutilar la orden; la ventana efectiva la verifica el motor seleccionado.
  const options = b.ollamaOptions;
  if (options !== undefined && (!options || typeof options !== 'object' || Array.isArray(options))) throw new Error('Opciones locales inválidas.');
  if (options?.num_ctx !== undefined && (!Number.isInteger(options.num_ctx) || options.num_ctx < 512 || options.num_ctx > 1048576)) throw new Error('Contexto local inválido.');
  if (options?.num_thread !== undefined && (!Number.isInteger(options.num_thread) || options.num_thread < 1 || options.num_thread > 256)) throw new Error('Hilos locales inválidos.');
  return {model,provider,system,prompt,history,options: {num_ctx:4096,num_thread:3,num_predict:2048,temperature:typeof b.temperature === 'number' ? b.temperature : 0.5,...options},messages:[{role:'system',content:system},...history,{role:'user',content:prompt}]};
}
/** Ruta propia: no entra al plan, controlador PC, emisor global ni despachador de herramientas. */
export function registrarTrabajoFondo(app: Express, autorizado:(r:Request)=>boolean, base:string, genAI:(key?:string)=>any):void {
  app.post('/api/ai/fondo', async (req:Request,res:Response) => {
    if (!autorizado(req)) {res.status(401).json({error:'No autorizado'});return;}
    let p: ReturnType<typeof prepararFondo>;
    try {p=prepararFondo(req.body);} catch(e:any) {res.status(400).json({error:String(e.message)});return;}
    const c=new AbortController(); let reader:ReadableStreamDefaultReader<Uint8Array>|undefined;
    const cerrar=()=>c.abort(new Error('Trabajo de fondo cancelado por el cliente.'));
    res.once('close',cerrar);
    res.setHeader('Content-Type','text/event-stream; charset=utf-8');res.setHeader('Cache-Control','no-cache, no-transform');res.setHeader('X-Accel-Buffering','no');
    const enviar=(d:any)=>{if(!res.writableEnded&&!res.destroyed&&!c.signal.aborted)res.write(`data: ${JSON.stringify(d)}\n\n`);};
    let faseFondo = p.provider === 'ollama' ? 'esperando-motor' : 'inferiendo';
    enviar({heartbeat:true,fondoEstado:faseFondo,model:p.model});
    // Latidos también durante la espera de permiso local, sin plazo de caducidad.
    const latido=setInterval(()=>enviar({heartbeat:true,fondoEstado:faseFondo}),5000);
    let visible=false, terminado=false;
    const texto=(s:unknown)=>{if(typeof s==='string'&&s){visible=true;enviar({text:s});}};
    try {
      if (p.provider==='gemini') {
        const ai=genAI(req.body.geminiApiKey);if(!ai)throw new Error('Gemini requiere clave API.');
        const stream=await ai.models.generateContentStream({model:p.model,contents:[...p.history.map((m: {role:string;content:string})=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),{role:'user',parts:[{text:p.prompt}]}],config:{systemInstruction:p.system,temperature:req.body.temperature,abortSignal:c.signal}});
        for await (const d of stream) {if(c.signal.aborted)return;texto(d.text);if(d.candidates?.some((x:any)=>x.finishReason==='STOP'))terminado=true;}
      } else {
        let response:globalThis.Response;
        if (p.provider==='ollama') {
          const url=new URL(req.body.ollamaUrl || base);
          if (!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname.toLowerCase())) throw new Error('El proveedor local exige una dirección loopback explícita.');
          const origen=url.href.replace(/\/+$/,'');
          const impl:typeof fetch=fetchFondo as typeof fetch;
          const pedir=crearFetchLocal(crearFetchOllama(origen,req.body.ollamaApiKey || '',impl));
          // Sólo se serializa la inferencia: no se ocupa ni aborta el agente principal.
          response=await conTurnoLocal({hilo:randomUUID(),prioridad:'fondo',signal:c.signal,onInicioInferencia:()=>{faseFondo='inferiendo';enviar({heartbeat:true,fondoEstado:faseFondo});}},()=>pedir(origen+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:c.signal,body:JSON.stringify({model:p.model,messages:p.messages,options:p.options,stream:true,think:false,keep_alive:-1})}));
        } else {
          const endpoint=p.provider==='custom'?String(req.body.customServerUrl || '').replace(/\/$/,'')+'/chat/completions':endpoints[p.provider];
          const key=p.provider==='custom'?req.body.customApiKey:(req.body[campos[p.provider]] || process.env[p.provider.toUpperCase()+'_API_KEY']);
          if (p.provider!=='custom'&&!key)throw new Error('El proveedor seleccionado requiere clave API.');
          response=await fetchFondo(endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:`Bearer ${key}`}:{})},signal:c.signal,body:JSON.stringify({model:p.model,messages:p.messages,temperature:req.body.temperature,stream:true})});
        }
        if(!response.ok){await response.body?.cancel();throw new Error(p.provider+' rechazó la preparación (HTTP '+response.status+'); el mensaje se conserva y no se reintenta automáticamente.');}
        if(!response.body)throw new Error('El motor respondió sin cuerpo.');
        reader=response.body.getReader();const decoder=new TextDecoder();let buffer='';
        const linea=(l:string)=>{
          if(!l.trim())return;
          if(p.provider!=='ollama'){if(!l.startsWith('data:'))return;l=l.slice(5).trim();if(l==='[DONE]'){terminado=true;return;}}
          const d=JSON.parse(l);
          if(d.error)throw new Error('El motor rechazó la preparación; no se integra una respuesta parcial.');
          if(p.provider==='ollama'){texto(d.message?.content);if(d.done){if(d.done_reason==='length')throw new Error('Propuesta cortada por límite de salida.');terminado=true;}}
          else {const x=d.choices?.[0];texto(x?.delta?.content);if(x?.finish_reason&&x.finish_reason!=='stop')throw new Error('Propuesta incompleta ('+x.finish_reason+').');if(x?.finish_reason==='stop')terminado=true;}
        };
        while(!c.signal.aborted&&!terminado){const d=await reader.read();buffer+=decoder.decode(d.value,{stream:!d.done});const ls=buffer.split('\n');buffer=ls.pop()||'';for(const l of ls)linea(l);if(d.done){if(buffer)linea(buffer);break;}}
      }
      if(c.signal.aborted)return;
      if(!visible||!terminado)throw new Error('Preparación vacía o incompleta; no se integra.');
      enviar({done:true,model:p.model});
    } catch(e:any) {
      // No publicar cuerpos crudos del proveedor (pueden contener credenciales).
      if(!c.signal.aborted)enviar({error:String(e?.message||'Falló la preparación independiente.'),done:true});
    } finally {
      clearInterval(latido);await reader?.cancel().catch(()=>{});res.removeListener('close',cerrar);c.abort();if(!res.writableEnded&&!res.destroyed)res.end();
    }
  });
}
