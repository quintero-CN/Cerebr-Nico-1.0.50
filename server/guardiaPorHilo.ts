/** PC 1.0.50: the provider loops share only the guard belonging to their request. */
import { AsyncLocalStorage } from 'node:async_hooks';
import type { EstadoContextoBucle } from '../src/engine/contextoBucle';
import { crearContextoBucleSesion } from '../src/engine/contextoBucleSesion';

type Entrada = { estado: EstadoContextoBucle; ultimoUso: number; activa: boolean };
const contexto = new AsyncLocalStorage<Entrada>();
const entradas = new Map<string, Entrada>();
const MAX_HILOS = 256;
const TTL_MS = 24 * 60 * 60 * 1000;

function depurar(ahora: number): void {
  for (const [clave, e] of entradas) {
    if (!e.activa && ahora - e.ultimoUso > TTL_MS) entradas.delete(clave);
  }
  while (entradas.size >= MAX_HILOS) {
    let vieja: string | undefined;
    let fecha = Infinity;
    for (const [clave, e] of entradas) {
      if (!e.activa && e.ultimoUso < fecha) { vieja = clave; fecha = e.ultimoUso; }
    }
    if (vieja === undefined) throw new Error('Capacidad de guardias activas agotada; no se comparte estado con otro hilo');
    entradas.delete(vieja);
  }
}

/** key is the same stable thread/project identity used by the persisted plan. */
export function conGuardiaHilo<T>(clave: string, fn: () => T): T {
  if (!clave) throw new Error('Falta identidad de hilo/proyecto para la guardia');
  let entrada = entradas.get(clave);
  if (entrada?.activa) throw new Error('El hilo/proyecto ya tiene una guardia activa');
  if (entrada && Date.now() - entrada.ultimoUso > TTL_MS) { entradas.delete(clave); entrada = undefined; }
  if (!entrada) {
    depurar(Date.now());
    entrada = { estado: crearContextoBucleSesion(), ultimoUso: Date.now(), activa: false };
    entradas.set(clave, entrada);
  }
  const e = entrada;
  e.activa = true;
  const liberar = () => { e.activa = false; e.ultimoUso = Date.now(); };
  try {
    const resultado = contexto.run(e, fn);
    if (resultado && typeof (resultado as any).then === 'function') {
      return Promise.resolve(resultado).finally(liberar) as T;
    }
    liberar();
    return resultado;
  } catch (error) { liberar(); throw error; }
}

/** No request identity means a fresh guard, NEVER a process-wide fallback. */
export function guardiaDelHilo(): EstadoContextoBucle {
  return contexto.getStore()?.estado ?? crearContextoBucleSesion();
}
