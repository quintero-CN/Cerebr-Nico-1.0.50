/** Estado de rutas del proceso: nunca carga registros de otra ejecución. */
import path from 'node:path';
export const rutasSinPersistencia = () => process.env.CN_PERSISTIR_RUTAS !== '1';
const estados = new Map<string, unknown>();
const clave = (raiz:string) => path.resolve(raiz);
export function leerRutaEfimera<T>(raiz:string):T|null { return (estados.get(clave(raiz)) as T) ?? null; }
export function guardarRutaEfimera(raiz:string,valor:unknown):void { if(valor===null) estados.delete(clave(raiz)); else estados.set(clave(raiz),valor); }
export function limpiarRutasEfimeras():void { estados.clear(); }
