/**
 * puenteCliente.ts — R20-PUENTE · EL PUENTE QUE SE CAE UN INSTANTE NO ROMPE EL TURNO.
 * ==============================================================================
 * El pedido (19-dic-2026): «el puente 5000 se cae mucho, ¿qué podemos hacer para
 * robustecer la conexión, más persistente?». La sesión exportada lo muestra en
 * carne: «El puente falló un instante; reintento la parte 5» y dos líneas después
 * «El puente revivió». O sea: el puente volvía solo en cuestión de segundos, pero
 * el TURNO ya estaba roto y el modelo gastaba un turno entero pidiendo perdón.
 *
 * POR QUÉ SE CAÍA (medido, no supuesto)
 * --------------------------------------
 * 1. El puente hablaba HTTP/1.0 (`BaseHTTPRequestHandler` sin `protocol_version`):
 *    cada petición abría y cerraba su propio socket. Un turno de agente hace
 *    decenas de llamadas, y en Windows los sockets cerrados quedan en TIME_WAIT.
 *    El propio archivo documenta el WinError 10024 («demasiados sockets») como
 *    causa de muerte — es el mismo patrón: churn de sockets hasta agotarlos.
 * 2. Del lado Node, `bridgeFetch` hacía UN solo intento. Cualquier `ECONNRESET`
 *    o `ECONNREFUSED` de un instante se convertía en «Puente 5000 no disponible»
 *    y el turno se daba por perdido aunque el puente estuviera vivo 200 ms después.
 *
 * QUÉ HACE ESTE MÓDULO
 * --------------------
 * Reintenta SOLO lo que se puede repetir sin consecuencias y NUNCA repite una
 * acción con efectos (`/api/exec` puede borrar o mover: un reintento a ciegas es
 * ejecutar dos veces). La política vive acá, pura, para poder probarla sin red.
 */

export interface OpcionesPedido {
  url: string;
  path: string;
  token: string;
  body?: any;
  timeoutMs?: number;
  /** Señal del turno (Detener). Si aborta, NO se reintenta: el usuario cortó. */
  senal?: AbortSignal;
  fetchImpl?: typeof fetch;
  /** Se llama UNA vez antes del segundo intento: re-asegura el puente. */
  reparar?: () => Promise<void>;
  dormir?: (ms: number) => Promise<void>;
  log?: (linea: string) => void;
}

export interface ResultadoPedido {
  ok: boolean;
  datos?: any;
  error?: string;
  intentos: number;
  /** true = falló el transporte (no llegó respuesta), no un HTTP de error. */
  transporte: boolean;
}

/** Rutas que NO se pueden repetir: tienen efectos sobre la máquina del usuario. */
const NO_REPETIBLES = new Set(['/api/exec', '/api/fs/delete']);

/**
 * ¿Se puede mandar dos veces esta petición?
 * - GET/POST sin cuerpo de acción: sí (leer, listar, info, health).
 * - `/api/fs/write` y `write_b64`: sí, escribir el MISMO contenido dos veces deja
 *   el archivo igual (idempotente por contenido).
 * - `/api/exec`, `/api/fs/delete`: NO. Repetir es ejecutar dos veces.
 */
export function sePuedeRepetir(path: string): boolean {
  return !NO_REPETIBLES.has(path);
}

/** Espera entre intentos: corta (el puente que vuelve, vuelve en segundos). */
export function esperaEntreIntentos(intento: number): number {
  return [120, 350, 800][Math.min(intento, 2)];
}

/** ¿Este error es de transporte (no llegó respuesta) o de la aplicación? */
export function esFalloDeTransporte(err: any): boolean {
  const nombre = String(err?.name || '');
  const codigo = String(err?.code || err?.cause?.code || '');
  const mensaje = String(err?.message || err || '');
  if (nombre === 'AbortError') return false; // lo abortó el turno: no es caída
  if (['ECONNREFUSED', 'ECONNRESET', 'EPIPE', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH', 'EAI_AGAIN'].includes(codigo)) return true;
  return /fetch failed|socket hang up|other side closed|connection (?:refused|reset)|ECONNREFUSED|ECONNRESET|terminated/i.test(mensaje);
}

/**
 * Pide al puente con reintento acotado. Nunca lanza: devuelve el motivo.
 * `intentos` máximo 3; el segundo intento va precedido de `reparar()` UNA vez.
 */
export async function pedirAlPuente(o: OpcionesPedido): Promise<ResultadoPedido> {
  const f = o.fetchImpl ?? fetch;
  const dormir = o.dormir ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const log = o.log ?? ((l: string) => console.log(l));
  const repetible = sePuedeRepetir(o.path);
  const maximo = repetible ? 3 : 1;
  let reparado = false;
  let ultimo: any = null;

  for (let intento = 0; intento < maximo; intento++) {
    if (o.senal?.aborted) return { ok: false, error: 'Turno cancelado.', intentos: intento, transporte: false };
    const controller = new AbortController();
    const reloj = setTimeout(() => controller.abort(), o.timeoutMs ?? 12000);
    const senal = o.senal ? AbortSignal.any([controller.signal, o.senal]) : controller.signal;
    try {
      const res = await f(`${o.url}${o.path}`, {
        method: o.body !== undefined ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', 'X-Cerebro-Token': o.token },
        body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
        signal: senal,
      });
      const datos = await res.json().catch(() => null);
      if (res.ok) {
        if (o.path !== '/api/health') log(`[pc-rutas] puente rutaHttp=${o.path} HTTP=${res.status} ok=${datos?.ok === true || datos?.success === true} intentos=${intento + 1}`);
        return { ok: true, datos, intentos: intento + 1, transporte: false };
      }
      ultimo = { status: res.status, datos };
      // 5xx = el puente está vivo pero rengueando: se reintenta lo repetible.
      if (res.status >= 500 && repetible && intento + 1 < maximo) {
        log(`[pc-puente] ruta=${o.path} HTTP=${res.status} reintento=${intento + 1}`);
        await dormir(esperaEntreIntentos(intento));
        continue;
      }
      return { ok: false, datos, error: datos?.error || `HTTP ${res.status}`, intentos: intento + 1, transporte: false };
    } catch (err: any) {
      ultimo = err;
      if (!esFalloDeTransporte(err)) {
        log(`[pc-puente] ruta=${o.path} fallo=${err?.name || 'Error'} (no se reintenta)`);
        return { ok: false, error: `Puente 5000 no disponible (${err?.message || 'conexión fallida'})`, intentos: intento + 1, transporte: false };
      }
      if (intento + 1 >= maximo) break;
      log(`[pc-puente] ruta=${o.path} caida=${err?.code || err?.name || 'transporte'} reintento=${intento + 1}`);
      if (!reparado && o.reparar) {
        reparado = true;
        try { await o.reparar(); } catch (e: any) { log(`[pc-puente] reparacion fallo=${e?.message || e}`); }
      }
      await dormir(esperaEntreIntentos(intento));
    } finally {
      clearTimeout(reloj);
    }
  }

  const mensaje = ultimo?.message || ultimo?.code || 'conexión fallida';
  return { ok: false, error: `Puente 5000 no disponible (${mensaje})`, intentos: maximo, transporte: true };
}
