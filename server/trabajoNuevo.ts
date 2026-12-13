import fs from 'node:fs';
import path from 'node:path';
import { decidirApertura } from '../src/engine/rutasAtomicas';
import { abrirProyecto, type DepsRegistro, type ResultadoApertura } from './proyectoRegistro';
/** Reserva una carpeta distinta con mkdir exclusivo. Nunca adopta ni vacía una obra anterior. */
export function crearTrabajoNuevo(deps: DepsRegistro, nombre = 'trabajo-nuevo'): ResultadoApertura {
 const datos = typeof deps.raizDatos === 'function' ? deps.raizDatos() : deps.raizDatos;
 const instalacion = typeof deps.instalacion === 'function' ? deps.instalacion() : deps.instalacion;
 const creacion = deps.raizCreacion ? (typeof deps.raizCreacion === "function" ? deps.raizCreacion() : deps.raizCreacion) : datos;
 const d = decidirApertura({nombre}, {datos, instalacion, proyecto:null,creacion});
 if (!d.ok) return {ok:false,motivo:d.motivo,avisos:[]};
 try {
  fs.mkdirSync(creacion,{recursive:true});
  for(let i=0;i<1000;i++) {
   const slug = i ? d.slug + '-' + (i+1) : d.slug;
   const ruta = path.join(creacion,slug);
   try { fs.mkdirSync(ruta); } catch(e:any) { if(e.code==='EEXIST') continue; throw e; }
   const resultado = abrirProyecto(deps,slug,'abrir');
   if(resultado.ok && resultado.proyecto) resultado.proyecto.origen='creado';
   return resultado;
  }
  return {ok:false,motivo:'No se pudo reservar un nombre libre para el trabajo.',avisos:[]};
 } catch(e:any) { return {ok:false,motivo:e.message,avisos:[]}; }
}
