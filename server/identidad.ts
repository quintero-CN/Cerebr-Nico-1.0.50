import fs from 'node:fs';
import path from 'node:path';
import { escribirAtomico } from './proyectoRegistro';

export interface DepsIdentidad {
 raiz: () => string;
 creador: () => string;
 modelos: () => string | null;
 puerto: () => number;
}
const carpetas = ['Modelos/Lenguaje','Modelos/Embeddings','Biblioteca','Estado/Aprendizaje/Lecciones','Estado/Aprendizaje/Estadisticas','Estado/Aprendizaje/Recorridos','Estado/Aprendizaje/Evaluaciones','Indices','Temporales'];
function contexto(d: DepsIdentidad) {
 const raw = d.raiz();
 if (!raw || !path.isAbsolute(raw)) throw Error('IDEntidad requiere la raíz validada del sistema.');
 const raiz = path.resolve(raw);
 if (!fs.statSync(raiz).isDirectory() || fs.lstatSync(raiz).isSymbolicLink()) throw Error('Raíz de IDEntidad no es un directorio normal.');
 const creador = d.creador();
 if (!creador || !path.isAbsolute(creador)) throw Error('Creador requiere una ubicación absoluta confirmada.');
 return {raiz, creador:path.resolve(creador)};
}
function destino(raiz:string, relativo:string) {
 let actual = raiz;
 for (const parte of relativo.split('/')) {
  actual = path.join(actual, parte);
  if (fs.existsSync(actual) || (()=>{try {fs.lstatSync(actual);return true;} catch {return false;}})()) {
   const st = fs.lstatSync(actual);
   if (st.isSymbolicLink()) throw Error('IDEntidad no escribe a través de enlaces: '+relativo);
   if (actual !== path.join(raiz,'Estado','identidad.json') && !st.isDirectory()) throw Error('Una carpeta de IDEntidad está ocupada por un archivo: '+relativo);
  }
 }
 return actual;
}
export function leerIdentidad(d: DepsIdentidad) {
 const {raiz,creador} = contexto(d);
 const archivo = destino(raiz,'Estado/identidad.json');
 let registro:any = null;
 if (fs.existsSync(archivo)) {
  registro=JSON.parse(fs.readFileSync(archivo,'utf8'));
  if(registro?.version!==1 || registro?.nombre!=='IDEntidad' || registro?.raiz!==raiz || registro?.creador!==creador || !Number.isFinite(registro?.creadaEn)) throw Error('Registro IDEntidad incompatible; no se reemplaza ni migra en silencio.');
 }
 const modelos=d.modelos();
 if(modelos!==null && (!modelos || !path.isAbsolute(modelos))) throw Error('La ubicación de modelos declarada no es absoluta.');
 const puerto=d.puerto();
 if(!Number.isInteger(puerto)||puerto<1||puerto>65535) throw Error('Puerto PCerebro inválido.');
 return {
  version:1, nombre:'IDEntidad', fase:'registro-sin-migracion', activa:!!registro, raiz, creador,
  puertoPCerebro:puerto,
  modelos:{ubicacionDeclarada:modelos, ubicacionReservada:path.join(raiz,'Modelos'), motorRedirigido:false, residenciaModificada:false},
  ubicaciones:carpetas.map(relativo=>({relativo,ruta:path.join(raiz,...relativo.split('/')),existe:fs.existsSync(path.join(raiz,...relativo.split('/')))})),
  estadoExistente:path.join(raiz,'.cerebro-db'),
  aprendizaje:{ubicacion:path.join(raiz,'Estado','Aprendizaje'),autoGuardado:false,indexacionSemantica:false,entrenamientoPesos:false},
  creadaEn:registro?.creadaEn??null,
 };
}
/** Registra la casa sin mover datos, cambiar destinos del motor ni tocar permisos. */
export function activarIdentidad(d: DepsIdentidad) {
 const antes=leerIdentidad(d);
 // Preflight completo antes de crear siquiera la primera carpeta.
 for(const rel of carpetas) destino(antes.raiz,rel);
 const archivo=destino(antes.raiz,'Estado/identidad.json');
 for(const rel of carpetas) fs.mkdirSync(destino(antes.raiz,rel),{recursive:true});
 if(!antes.activa) escribirAtomico(archivo,JSON.stringify({version:1,nombre:'IDEntidad',raiz:antes.raiz,creador:antes.creador,creadaEn:Date.now()},null,2));
 return leerIdentidad(d);
}
