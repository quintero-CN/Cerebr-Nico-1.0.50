import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
/** Esta misma función corre en la IDE y en el servidor hijo. Sin tope artificial de archivos/bytes; errores reales fallan cerrado. */
export function calcularHuella(raiz: string, fs: any, p: any, crypto: any) {
 const archivos: any[]=[];
 const skip=new Set(['node_modules','.git','dist','dist_electron','build','out','coverage','__pycache__','venv','.vite','.next','.nuxt','.cerebro-db']);
 const rec=(dir:string,rel:string)=>{
  for(const e of fs.readdirSync(dir,{withFileTypes:true})) {
   if(e.name.startsWith('.')||skip.has(e.name)||/\.(bak|log|map)$/i.test(e.name)||e.name==='cn-preview.js'||e.name==='cn-preview.css')continue;
   const ruta=rel?rel+'/'+e.name:e.name, abs=p.join(dir,e.name);
   if(e.isSymbolicLink())throw new Error('No se verifica un enlace simbólico: '+ruta);
   if(e.isDirectory()) {rec(abs,ruta);continue;}
   if(!e.isFile())continue;
   const st=fs.statSync(abs), hash=crypto.createHash('sha256');
   const fd=fs.openSync(abs,'r'), bloque=Buffer.alloc(64*1024);let leidos=0;
   try {let n;while((n=fs.readSync(fd,bloque,0,bloque.length,null))>0){hash.update(bloque.subarray(0,n));leidos+=n;}}
   finally {fs.closeSync(fd);}
   const fin=fs.statSync(abs);
   if(st.size!==fin.size||st.mtimeMs!==fin.mtimeMs||leidos!==fin.size)throw new Error('El archivo cambió durante la lectura: '+ruta);
   archivos.push({ruta,sha256:hash.digest('hex'),bytes:leidos});
  }
 };
 rec(raiz,'');archivos.sort((a,b)=>a.ruta<b.ruta?-1:a.ruta>b.ruta?1:0);
 const sha256=crypto.createHash('sha256').update(archivos.map(a=>a.ruta+'\u0000'+a.sha256+'\n').join('')).digest('hex').slice(0,16);
 return {version:1 as const,raiz,archivos,total:archivos.length,sha256,resumen:archivos.length+' archivo(s) · '+sha256};
}
export const leerHuellaDisco=(raiz:string)=>calcularHuella(raiz,fs,path,crypto);
export const FUENTE_HUELLA_DISCO='('+calcularHuella.toString()+')';
