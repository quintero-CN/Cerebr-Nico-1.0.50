/** Fuentes reutilizables R46. ES modules de navegador, sin instalación adicional. */
export const EVENTOS = String.raw`export function crearEventos() {
  const canales = new Map();
  function on(nombre, fn) { const set = canales.get(nombre) || new Set(); set.add(fn); canales.set(nombre, set); return () => { set.delete(fn); if (!set.size) canales.delete(nombre); }; }
  function emit(nombre, dato) { for (const fn of [...(canales.get(nombre) || [])]) fn(dato); }
  return { on, emit, destruir: () => canales.clear() };
}
`;
export const ESTADOS = String.raw`export function crearEstados(inicial, transiciones, eventos) {
  let actual = inicial;
  function cambiar(siguiente) {
    if (siguiente === actual) return false;
    if (!(transiciones[actual] || []).includes(siguiente)) throw new Error('Transición no permitida: ' + actual + ' → ' + siguiente);
    const previo = actual; actual = siguiente; eventos?.emit('estado', { previo, actual }); return true;
  }
  return { get actual() { return actual; }, cambiar };
}
export const TRANSICIONES_PARTIDA = Object.freeze({ inicio: ['jugando'], jugando: ['pausa','resultado'], pausa: ['jugando','inicio','resultado'], resultado: ['inicio','jugando'] });
`;
export const GUARDADO = String.raw`export function crearGuardado({ clave, version = 1, storage = globalThis.localStorage, migrar, validar = d => d && typeof d === 'object' }) {
  if (!clave) throw new Error('El guardado necesita una clave propia del proyecto.');
  function cargar(defecto) {
    try {
      const texto = storage.getItem(clave); if (!texto) return { ok: true, datos: defecto, vacio: true };
      const registro = JSON.parse(texto);
      let datos = registro.datos;
      if (registro.version !== version) { if (!migrar) return { ok: false, datos: defecto, error: 'Versión de datos incompatible; no se sobrescribe.' }; datos = migrar(registro.datos, registro.version, version); }
      if (!validar(datos)) return { ok: false, datos: defecto, error: 'Datos inválidos; se conserva el original.' };
      return { ok: true, datos, vacio: false };
    } catch (e) { return { ok: false, datos: defecto, error: e.message }; }
  }
  function guardar(datos) {
    try { if (!validar(datos)) throw new Error('No se guardan datos inválidos.');
      const viejo = storage.getItem(clave); if (viejo) storage.setItem(clave + ':respaldo', viejo);
      storage.setItem(clave, JSON.stringify({ version, datos })); return { ok: true };
    } catch (e) { return { ok: false, error: e.message }; }
  }
  return { cargar, guardar };
}
`;
export const RECURSOS = String.raw`export function crearRecursos() {
  const limpiezas = []; let cerrado = false;
  function agregar(fn) { if (cerrado) { fn(); return fn; } limpiezas.push(fn); return fn; }
  function destruir() { if (cerrado) return; cerrado = true; const errores = []; for (const fn of limpiezas.reverse()) { try { fn(); } catch (e) { errores.push(e); } } limpiezas.length = 0; return errores; }
  return { agregar, destruir };
}
`;
export const UI = String.raw`export function elemento(tag, texto = '', clase = '') { const e = document.createElement(tag); e.textContent = texto; e.className = clase; return e; }
export function boton(texto, accion) { const b = elemento('button', texto); b.type = 'button'; b.addEventListener('click', accion); return b; }
export function anuncio(contenedor, texto, error = false) { const e = elemento('p', texto); e.setAttribute('role', error ? 'alert' : 'status'); contenedor.append(e); return e; }
export function crearDialogo({ titulo, construir, documento = document }) {
  const previo = documento.activeElement; const d = documento.createElement('dialog');
  const h = elemento('h2', titulo); d.append(h); construir(d); d.append(boton('Cerrar', () => d.close()));
  documento.body.append(d); d.addEventListener('close', () => { d.remove(); previo?.focus?.(); }, { once: true }); d.showModal(); return d;
}
`;
export const API = String.raw`export function crearApi({ base = '', fetcher = globalThis.fetch, timeout = 15000 } = {}) {
  const pendientes = new Set();
  async function pedir(ruta, { method = 'GET', datos, signal } = {}) {
    const url = new URL(ruta, base || globalThis.location.href);
    if (url.origin !== new URL(base || globalThis.location.href).origin) throw new Error('La API no permite cambiar de origen.');
    const control = new AbortController(); pendientes.add(control);
    const cancelar = () => control.abort(); if (signal?.aborted) cancelar(); else signal?.addEventListener('abort', cancelar, { once: true });
    const reloj = setTimeout(cancelar, timeout);
    try { const r = await fetcher(url, { method, headers: datos === undefined ? {} : { 'Content-Type': 'application/json' }, body: datos === undefined ? undefined : JSON.stringify(datos), signal: control.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      if (r.status === 204) return null; return await r.json();
    } finally { clearTimeout(reloj); pendientes.delete(control); signal?.removeEventListener('abort', cancelar); }
  }
  return { pedir, destruir: () => { for (const c of pendientes) c.abort(); pendientes.clear(); } };
}
`;
export const TABLA = String.raw`export function consultarTabla(filas, { buscar = '', campo, direccion = 1, pagina = 1, tamano = 10 } = {}) {
  const q = buscar.toLocaleLowerCase();
  const filtradas = filas.filter(f => Object.values(f).some(v => String(v ?? '').toLocaleLowerCase().includes(q)));
  if (campo) filtradas.sort((a,b) => typeof a[campo] === 'number' && typeof b[campo] === 'number' ? (a[campo]-b[campo])*direccion : String(a[campo] ?? '').localeCompare(String(b[campo] ?? ''))*direccion);
  tamano = Math.max(1, Math.min(100, Math.floor(tamano) || 10));
  const paginas = Math.max(1, Math.ceil(filtradas.length / tamano)); pagina = Math.max(1, Math.min(paginas, Math.floor(pagina) || 1));
  return { filas: filtradas.slice((pagina-1)*tamano,pagina*tamano), total: filtradas.length, paginas, pagina };
}
`;
export const SONIDO = String.raw`export function crearSonido({ volumen = 0.3, entorno = globalThis } = {}) {
  let ctx = null;
  async function activar() { const Constructor = entorno.AudioContext || entorno.webkitAudioContext; if (!Constructor) return false; ctx ||= new Constructor(); await ctx.resume(); return ctx.state === 'running'; }
  function tono(frecuencia = 440, duracion = 0.08) { if (!ctx || ctx.state !== 'running') return false;
    const osc = ctx.createOscillator(), gain = ctx.createGain(); osc.frequency.value = frecuencia;
    gain.gain.setValueAtTime(Math.max(0,Math.min(1,volumen)),ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+duracion);
    osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime+duracion); osc.onended=()=>{osc.disconnect();gain.disconnect();}; return true;
  }
  return { activar, tono, volumen: v => { volumen=Math.max(0,Math.min(1,v)); }, destruir: async () => { if(ctx){await ctx.close();ctx=null;} } };
}
`;
export const GEOMETRIA = String.raw`export function solapan(a,b) { return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }
export function limitar(v,min,max) { return Math.max(min,Math.min(max,v)); }
export function crearCamara({ ancho, alto, mundoAncho, mundoAlto }) { const p={x:0,y:0}; return { p, seguir(obj,dt) { const k=1-Math.exp(-8*Math.max(0,dt)); p.x+=(limitar(obj.x-ancho/2,0,Math.max(0,mundoAncho-ancho))-p.x)*k; p.y+=(limitar(obj.y-alto/2,0,Math.max(0,mundoAlto-alto))-p.y)*k; } }; }
export function crearAzar(semilla=1) { let s=semilla>>>0; return () => {s=(1664525*s+1013904223)>>>0;return s/4294967296;}; }
`;
export const ESTILOS = `:root{color-scheme:dark;font-family:system-ui,sans-serif;background:#101722;color:#e6edf6}*{box-sizing:border-box}body{margin:0}main,.motor-app,.motor-juego{max-width:1120px;margin:auto;padding:20px}button,input,select{font:inherit;padding:9px;border:1px solid #66788d;border-radius:6px}button{cursor:pointer;background:#213b59;color:#fff}button:disabled{opacity:.5;cursor:default}:focus-visible{outline:3px solid #6be1e8;outline-offset:3px}header,nav,.acciones{display:flex;gap:10px;align-items:center;flex-wrap:wrap}table{border-collapse:collapse;width:100%;margin:14px 0}td,th{border-bottom:1px solid #526171;padding:10px;text-align:left}label{display:grid;gap:6px;margin:10px 0}canvas{display:block;max-width:100%;height:auto;background:#14273b}dialog{max-width:92vw;background:#172337;color:#fff;border:1px solid #7388a4}dialog::backdrop{background:#0009}[role=alert]{color:#ffc5bd}.metricas{display:flex;gap:20px;flex-wrap:wrap}@media(max-width:640px){main,.motor-app,.motor-juego{padding:10px}table{font-size:.85rem}}`;
