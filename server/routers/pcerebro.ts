import type { Express, Request } from 'express';
import os from 'node:os';
import { CATALOGO_PCEREBRO, buscarRecetasPCerebro } from '../pcerebroCatalogo';
interface Embedder { embed:(t:string[],s?:AbortSignal)=>Promise<Array<number[]|null>>; }
export function registrarRutasPCerebro(app:Express,autorizado:(r:Request)=>boolean,embedder:Embedder,ollama:string):void {
  app.get('/api/pcerebro/catalogo',(req,res)=>{if(!autorizado(req)){res.status(401).json({error:'No autorizado'});return;}res.json({recetas:CATALOGO_PCEREBRO,ejecutor:'PCerebro'});});
  app.post('/api/pcerebro/recetas/buscar',async(req,res)=>{
    if(!autorizado(req)){res.status(401).json({error:'No autorizado'});return;}
    const consulta=String(req.body?.consulta||'');
    if(!consulta.trim()||consulta.length>400){res.status(400).json({error:'Consulta de intención requerida, máximo 400 caracteres; nunca pegues secretos.'});return;}
    try{const s=AbortSignal.timeout(15000);res.json({candidatas:await buscarRecetasPCerebro(consulta,textos=>embedder.embed(textos,s)),ejecutado:false,alcance:'catálogo estático; sin historial'});}catch(e:any){res.status(503).json({error:String(e.message||e),ejecutado:false});}
  });
  app.get('/api/pcerebro/residencia',async(req,res)=>{
    if(!autorizado(req)){res.status(401).json({error:'No autorizado'});return;}
    try{const r=await fetch(ollama.replace(/\/$/,'')+'/api/ps',{signal:AbortSignal.timeout(5000)});if(!r.ok)throw new Error('Ollama HTTP '+r.status);const d:any=await r.json();const modelos=Array.isArray(d.models)?d.models.map((m:any)=>({nombre:m.name||m.model,bytes:m.size,expires_at:m.expires_at})):[];
      res.json({modelos,coResidenciaObservada:modelos.length===2,identidadDeParejaVerificada:false,ramLibreBytes:os.freemem(),ramTotalBytes:os.totalmem(),objetivo:{maxLoaded:2,keepAlive:-1},aviso:modelos.length<2?'No hay dos modelos residentes medidos. El lanzador no reconfigura una instancia de Ollama ya abierta.':modelos.length>2?'Hay más de dos modelos; revisar la instancia de Ollama.':'Dos residentes observados; confirmar que son el lenguaje y el embedding elegidos.'});
    }catch(e:any){res.status(503).json({medido:false,error:String(e.message||e)});}
  });
}
