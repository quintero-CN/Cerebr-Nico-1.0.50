import type {Express, Request} from 'express';
import {activarIdentidad,leerIdentidad,type DepsIdentidad} from '../identidad';
export function registrarIdentidad(app:Express,d:DepsIdentidad,autorizado:(r:Request)=>boolean) {
 app.get('/api/identidad',(req,res)=>{
  if(!autorizado(req)) return res.status(403).json({ok:false,error:'Acceso no autorizado.'});
  try {res.json({ok:true,identidad:leerIdentidad(d)});} catch(e:any) {res.status(409).json({ok:false,error:e.message});}
 });
 app.post('/api/identidad/activar',(req,res)=>{
  if(!autorizado(req)) return res.status(403).json({ok:false,error:'Acceso no autorizado.'});
  if(req.body?.confirmar!==true || Object.keys(req.body||{}).some(k=>k!=='confirmar')) return res.status(400).json({ok:false,error:'Confirma el registro de la raíz existente; no se aceptan rutas enviadas por el cliente.'});
  try {res.json({ok:true,identidad:activarIdentidad(d)});} catch(e:any) {res.status(409).json({ok:false,error:e.message});}
 });
}
