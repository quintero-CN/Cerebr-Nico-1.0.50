import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
import {mismaRaizObra} from '../src/utils/espejoEditorObra';
import {esMateriaDelMotor} from '../src/engine/materiaEditor';
import {huella} from '../src/engine/espejoSync';
/** R52: borrar exige una petición explícita, raíz fija y copia reversible. */
export function registrarBorradoObra(app:any,deps:{autorizado:(r:any)=>boolean;resolver:(p:string)=>string}) {
 app.post('/api/fs/borrar-archivo',(req:any,res:any)=>{
  if(!deps.autorizado(req))return res.status(401).json({ok:false,error:'Acceso no autorizado.'});
  try {
   const raiz=deps.resolver('.'),rel=String(req.body?.path||'');
   if(!req.body?.expectedRoot||!mismaRaizObra(String(req.body.expectedRoot),raiz))return res.status(409).json({ok:false,error:'La raíz cambió; no se borra otra obra.'});
   if(!rel||esMateriaDelMotor(rel)||req.body?.confirmar!==rel||rel.split(/[\\/]/).some((p:string)=>p==='..'||p==='.cn-sync')||path.isAbsolute(rel))return res.status(400).json({ok:false,error:'Falta confirmar el archivo relativo.'});
   const abs=deps.resolver(rel),st=fs.lstatSync(abs);if(st.isSymbolicLink()||!st.isFile())throw new Error('Solo se borra un archivo normal de la obra.');
   const original=fs.readFileSync(abs);
   if(typeof req.body?.baseHash==='string'&&huella(original.toString('utf8'))!==req.body.baseHash)return res.status(409).json({ok:false,error:'El disco cambió; se conserva el archivo.'});
   const token=crypto.randomUUID(),carpeta=deps.resolver('.cn-sync/respaldo-borrados/'+token);
   fs.mkdirSync(carpeta,{recursive:true});fs.writeFileSync(path.join(carpeta,'contenido'),original);
   fs.writeFileSync(path.join(carpeta,'registro.json'),JSON.stringify({path:rel,sha256:crypto.createHash('sha256').update(original).digest('hex')}));
   if(!fs.readFileSync(path.join(carpeta,'contenido')).equals(original))throw new Error('No se verificó el respaldo; no se borra.');
   if(!fs.readFileSync(abs).equals(original))throw new Error('El archivo cambió antes del borrado; se conserva.');
   fs.unlinkSync(abs);return res.json({ok:true,path:rel,respaldo:token});
  }catch(e:any){return res.status(409).json({ok:false,error:e.message});}
 });
 app.post('/api/fs/restaurar-borrado',(req:any,res:any)=>{
  if(!deps.autorizado(req))return res.status(401).json({ok:false,error:'Acceso no autorizado.'});
  try {
   const raiz=deps.resolver('.');if(!mismaRaizObra(String(req.body?.expectedRoot||''),raiz))throw new Error('La raíz cambió; no se restaura otra obra.');
   const token=String(req.body?.respaldo||'');if(!/^[a-f0-9-]{36}$/.test(token))throw new Error('Respaldo inválido.');
   const carpeta=deps.resolver('.cn-sync/respaldo-borrados/'+token),registro=JSON.parse(fs.readFileSync(path.join(carpeta,'registro.json'),'utf8'));
   const abs=deps.resolver(registro.path),original=fs.readFileSync(path.join(carpeta,'contenido'));
   if(crypto.createHash('sha256').update(original).digest('hex')!==registro.sha256)throw new Error('El respaldo no coincide; no se restaura.');
   fs.mkdirSync(path.dirname(abs),{recursive:true});fs.writeFileSync(abs,original,{flag:'wx'});return res.json({ok:true,path:registro.path});
  }catch(e:any){return res.status(409).json({ok:false,error:e.message});}
 });
}
