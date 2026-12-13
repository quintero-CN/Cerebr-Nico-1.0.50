import fs from 'node:fs';
import path from 'node:path';
import {normalizarRuta} from '../src/engine/rutasAtomicas';
/** Sólo el pedido actual o la selección explícita; nunca logs, historial o otra sesión. */
export function raizExplicitaR29(body:any,pc:boolean):string|null {
  if(!pc)return null;
  let candidata=typeof body?.raizProyecto==='string'?body.raizProyecto.trim():'';
  if(!candidata){
    const p=String(body?.prompt||'');
    if(/[\r\n]/.test(p)||p.includes('```'))return null;
    const m=/(?:nuestra\s+ra[ií]z|ra[ií]z\s+(?:del\s+proyecto|de\s+trabajo)|(?:usar|us[aá]|trabajar\s+en)\s+(?:esta\s+)?carpeta)\s*(?:es|:|=)?\s+(.+)$/iu.exec(p);
    if(!m)return null;candidata=m[1].trim();
    const q=/^(?:"([^"\r\n]+)"|'([^'\r\n]+)'|«([^»\r\n]+)»)[.!]?$/u.exec(candidata);
    if(q)candidata=q[1]||q[2]||q[3];
  }
  if(!path.isAbsolute(candidata))return null;
  try {const p=fs.realpathSync(candidata);return fs.statSync(p).isDirectory()?normalizarRuta(p):null;}catch{return null;}
}
export function lecturaPCCloudR29(turno:any):boolean {
 return !!turno && turno.localVerificado!==true && turno.proveedor!=='ollama';
}
export function argumentosLecturaR29(args:any,cloud:boolean):any {
 if(!cloud)return {path:String(args?.path||'')};
 const offset=Number(args?.offset??0),max=Number(args?.max_chars??12000);
 if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(max)||max<1||max>32000)throw new Error('Lectura por páginas: offset entero >=0 y max_chars entre 1 y 32000.');
 return {path:String(args?.path||''),offset,max_chars:max};
}
export function aliasWebR29(name:string,args:any):{name:string;args:any}|null {
 if(name!=='web_buscar_web')return null;
 const q=String(args?.query??args?.consulta??args?.q??'').trim();
 return {name:'abrir_red',args:{preguntas:[q],confirmar:args?.confirmar===true}};
}
