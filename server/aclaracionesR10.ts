import type {Express,Request} from 'express';
type Nota={id:string;texto:string};
type Activo={id:string;token:string;controlId:string;hilo:string;model:string;provider:string;signal:AbortSignal;emitir:(n:Nota)=>void;pendientes:Nota[];ids:Map<string,string>};
const activos=new Map<string,Activo>();
export function abrirAclaracionesR10(t:Omit<Activo,'pendientes'|'ids'>):()=>void {
 if(!t.token)return ()=>{};
 if(t.signal.aborted)throw new Error('El turno ya está cancelado.');
 if(activos.size>=256)throw new Error('Límite de turnos activos con aclaraciones.');
 if(activos.has(t.token))throw new Error('Identificador de turno duplicado.');
 const a={...t,pendientes:[],ids:new Map<string,string>()};activos.set(t.token,a);
 const cerrar=()=>{if(activos.get(t.token)===a)activos.delete(t.token);};
 t.signal.addEventListener('abort',cerrar,{once:true});
 return ()=>{cerrar();t.signal.removeEventListener('abort',cerrar);};
}
export function incorporarAclaracionesR10(id?:string):Array<{role:'user';content:string}> {
 if(!id)return [];
 const a=[...activos.values()].find(t=>t.id===id&&!t.signal.aborted);if(!a)return [];
 const ns=a.pendientes.splice(0);
 const mensajes=ns.map(n=>({role:'user' as const,content:'[ACLARACIÓN DEL USUARIO O PREGUNTA SOBRE EL PROCESO — MISMO TURNO]\n'+n.texto+'\n[FIN DE LA ACLARACIÓN]\nIncorporá esta información al trabajo actual o respondé la pregunta sobre el proceso. Conservá la selección de modelo, el trabajo realizado y los permisos existentes.'}));
 for(const n of ns)a.emitir(n);
 return mensajes;
}
export function registrarAclaracionesR10(app:Express,autorizado:(r:Request)=>boolean):void {
 app.post('/api/ai/aclaracion', (req,res)=>{
  if(!autorizado(req)){res.status(401).json({error:'No autorizado'});return;}
  const b=req.body;const a=activos.get(String(b?.turno||''));
  if(!a||a.signal.aborted){res.status(409).json({error:'No hay un turno agente activo que admita esta aclaración. No se inició otro modelo.'});return;}
  if(b.controlId!==a.controlId||b.hilo!==a.hilo||b.model!==a.model||b.provider!==a.provider){res.status(409).json({error:'La sesión o la selección no coincide con el turno activo. No se redirigió.'});return;}
  if(b.cancelar===true){
    const indice=a.pendientes.findIndex(n=>n.id===b.id);
    if(indice<0){res.status(409).json({error:'La aclaración no está pendiente: ya pudo incorporarse o no fue recibida.'});return;}
    a.pendientes.splice(indice,1);a.ids.delete(b.id);res.json({ok:true,estado:'retirada',id:b.id});return;
  }
  if(typeof b.id!=='string'||!b.id||b.id.length>200||typeof b.texto!=='string'||!b.texto.trim()){res.status(400).json({error:'Falta identificador o texto de aclaración.'});return;}
  if(a.ids.has(b.id)){if(a.ids.get(b.id)!==b.texto){res.status(409).json({error:'Identificador reutilizado con otro texto.'});return;}res.json({ok:true,id:b.id,estado:'recibida',model:a.model,provider:a.provider});return;}
  if(a.ids.size>=128){res.status(409).json({error:'Este turno alcanzó 128 aclaraciones; no se recortó ni envió la nueva.'});return;}
  a.ids.set(b.id,b.texto);a.pendientes.push({id:b.id,texto:b.texto});
  res.json({ok:true,id:b.id,estado:'recibida',model:a.model,provider:a.provider});
 });
}
