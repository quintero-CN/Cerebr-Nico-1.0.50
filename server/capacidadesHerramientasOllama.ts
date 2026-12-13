import { capacidadesDeModelo } from '../src/engine/preflightLocal';
/** Capacidad de protocolo, NO calidad de ejecución. Consulta el modelo exacto del motor del turno. */
export interface CapacidadHerramientasOllama {
  estado: 'declarada' | 'sin-verificar';
  herramientas: boolean | null;
  vision: boolean | null;
  capacidades: string[] | null;
}
export function interpretarCapacidades(capacidades: string[] | null): CapacidadHerramientasOllama {
  if (!Array.isArray(capacidades)) return { estado:'sin-verificar', herramientas:null, vision:null, capacidades:null };
  const caps = [...new Set(capacidades.map(c => c.trim().toLowerCase()))];
  return { estado:'declarada', herramientas:caps.includes('tools'), vision:caps.includes('vision'), capacidades:caps };
}
export function perfilConCapacidades<T extends { toolCapable: boolean }>(perfil:T, capacidad:CapacidadHerramientasOllama):T {
  return { ...perfil, toolCapable: capacidad.estado === 'declarada' && capacidad.herramientas === true };
}
/** Instancia inyectable: caché sólo de respuestas declaradas, por URL/modelo; no guarda fallos ni mezcla motores. */
export function crearLectorCapacidades(consultar = capacidadesDeModelo, reloj = Date.now) {
  const cache = new Map<string,{hasta:number;valor:CapacidadHerramientasOllama}>();
  const pendientes = new Map<string,Promise<CapacidadHerramientasOllama>>();
  return async (url:string, modelo:string, fetchImpl:typeof fetch = fetch, signal?:AbortSignal):Promise<CapacidadHerramientasOllama> => {
    if (signal?.aborted) throw signal.reason || new Error('Turno cancelado');
    const clave = JSON.stringify([url.replace(/\/$/,''),modelo]);
    const previo=cache.get(clave);
    if (previo && previo.hasta > reloj()) return previo.valor;
    let p=pendientes.get(clave);
    if (!p) {
      p=(async()=>{
        const valor=interpretarCapacidades(await consultar(url,modelo,fetchImpl));
        if (valor.estado === 'declarada') {
          if (cache.size >= 32) cache.delete(cache.keys().next().value!);
          cache.set(clave,{hasta:reloj()+60000,valor});
        }
        return valor;
      })().finally(()=>pendientes.delete(clave));
      pendientes.set(clave,p);
    }
    const valor=await p;
    if (signal?.aborted) throw signal.reason || new Error('Turno cancelado');
    return valor;
  };
}
export const leerCapacidadHerramientasOllama=crearLectorCapacidades();
