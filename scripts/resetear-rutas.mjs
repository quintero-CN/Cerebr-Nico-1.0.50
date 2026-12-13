/** Reset selectivo offline: nunca borra .cerebro-db completa ni una obra. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export function resetearRutas(raiz,{confirmar=false,ahora=Date.now()}={}) {
 if(!raiz || !path.isAbsolute(raiz)) throw new Error('Indicá la raíz de datos absoluta, no la carpeta de instalación.');
 const base=path.resolve(raiz),db=path.join(base,'.cerebro-db');
 if(!fs.existsSync(db)) return {ok:true,archivos:[],nota:'No existe .cerebro-db en esta raíz; no se hizo nada.'};
 if(!fs.statSync(db).isDirectory()) throw new Error('.cerebro-db no es un directorio.');
 const realBase=fs.realpathSync(base),realDb=fs.realpathSync(db);
 const rel=path.relative(realBase,realDb);
 if(rel.startsWith('..')||path.isAbsolute(rel)) throw new Error('La base de registros sale de la raíz indicada (enlace); no se toca.');
 const nombres=['proyecto-abierto.json','carpeta-vinculada.json'];
 const archivos=nombres.filter(n=>fs.existsSync(path.join(db,n)));
 if(!confirmar || archivos.length===0) return {ok:true,simulacion:!confirmar,archivos};
 const respaldo=path.join(db,'respaldo-rutas-'+String(ahora));fs.mkdirSync(respaldo,{recursive:false});
 // Respaldar TODO antes de retirar NADA. Un fallo de copia conserva los originales.
 for(const n of archivos) {
  const f=path.join(db,n);if(!fs.lstatSync(f).isFile()) throw new Error(n+' no es un archivo normal; no se toca.');
  fs.copyFileSync(f,path.join(respaldo,n),fs.constants.COPYFILE_EXCL);
  if(!fs.readFileSync(f).equals(fs.readFileSync(path.join(respaldo,n)))) throw new Error('Respaldo no verificado; no se borra.');
 }
 for(const n of archivos) fs.unlinkSync(path.join(db,n));
 return {ok:true,archivos,respaldo,nota:'Sólo se retiraron los dos registros de rutas, con respaldo. Reiniciá el servidor.'};
}
if(process.argv[1] && path.resolve(process.argv[1])===path.resolve(fileURLToPath(import.meta.url))) {
 try {const args=process.argv.slice(2);const raiz=args.find(a=>!a.startsWith('--'));console.log(JSON.stringify(resetearRutas(raiz,{confirmar:args.includes('--confirmar')}),null,2));}
 catch(e){console.error(e.message);process.exitCode=1;}
}
