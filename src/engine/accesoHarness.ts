/** Permisos del harness, independientes del nombre del modelo y del modo de conversación. */
export function accesoHarness(localVerificado:boolean, pcAutorizado:boolean, soloPropuesta=false) {
  return { interno:!soloPropuesta, externo:!soloPropuesta && pcAutorizado, local:localVerificado };
}
export function esDireccionLoopback(raw:string):boolean {
  try {const u=new URL(raw);return ['http:','https:'].includes(u.protocol)&&['localhost','127.0.0.1','[::1]'].includes(u.hostname.toLowerCase());}catch{return false;}
}
export function metadataEsLocal(metadata:any):boolean {
  return !!metadata && typeof metadata==='object' && !Array.isArray(metadata) && (typeof metadata.details?.family==='string' && !!metadata.details.family || typeof metadata.model_info?.['general.architecture']==='string') && !metadata.remote_host && !metadata.remote_model && !metadata.details?.remote_host && !metadata.details?.remote_model;
}
