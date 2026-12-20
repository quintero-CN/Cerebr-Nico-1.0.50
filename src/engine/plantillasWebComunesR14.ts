// R14 · Base compartida de las plantillas web complejas. Sin CDN, sin fuentes remotas, sin HTML dinámico.
export type ArchivoR14 = { ruta: string; contenido: string };

export const CSS_WEB_BASE_R14 = `:root {
  color-scheme: light; --fondo: #f6f7f9; --superficie: #ffffff; --superficie-2: #eef1f4; --texto: #172027; --suave: #5d6b75;
  --borde: #d9e0e5; --acento: #0b6b62; --acento-2: #d8f3ee; --peligro: #a33131; --alerta: #8a5a00; --sombra: 0 12px 30px rgba(23,32,39,.08);
  --radio: 14px; --radio-chico: 9px; --ancho: 1180px;
}
:root[data-tema="oscuro"] {
  color-scheme: dark; --fondo: #0f1519; --superficie: #161f25; --superficie-2: #1d2930; --texto: #e9f1f3; --suave: #a4b6bd;
  --borde: #2b3a42; --acento: #63e6cf; --acento-2: #173b38; --peligro: #ff8a8a; --alerta: #ffcc66; --sombra: 0 14px 34px rgba(0,0,0,.32);
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; background: var(--fondo); color: var(--texto); font: 15px/1.6 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
img, svg, canvas { max-width: 100%; }
a { color: var(--acento); }
button, input, select, textarea { font: inherit; }
button { cursor: pointer; }
:focus-visible { outline: 3px solid var(--acento); outline-offset: 2px; }
.saltar { position: fixed; left: 14px; top: -80px; z-index: 100; background: var(--acento); color: #fff; padding: 10px 16px; border-radius: 8px; }
.saltar:focus { top: 14px; }
.contenedor { width: min(var(--ancho), calc(100% - 32px)); margin-inline: auto; }
.barra { position: sticky; top: 0; z-index: 20; background: color-mix(in srgb, var(--superficie) 92%, transparent); border-bottom: 1px solid var(--borde); backdrop-filter: blur(12px); }
.barra__fila { min-height: 66px; display: flex; align-items: center; gap: 18px; }
.marca { display: inline-flex; align-items: center; gap: 10px; font-weight: 850; letter-spacing: -.02em; color: var(--texto); text-decoration: none; }
.marca__icono { width: 30px; height: 30px; border-radius: 9px; background: linear-gradient(135deg, var(--acento), #64d8c2); display: grid; place-items: center; color: #fff; font-size: 15px; }
.nav { display: flex; gap: 6px; flex-wrap: wrap; margin-left: auto; align-items: center; }
.nav a, .nav button { border: 0; background: transparent; color: var(--suave); text-decoration: none; padding: 8px 10px; border-radius: 8px; }
.nav a:hover, .nav button:hover { color: var(--texto); background: var(--superficie-2); }
.boton { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 1px solid var(--borde); border-radius: 9px; background: var(--superficie); color: var(--texto); padding: 9px 14px; font-weight: 650; text-decoration: none; }
.boton:hover { border-color: var(--acento); }
.boton--principal { background: var(--acento); border-color: var(--acento); color: #fff; }
.boton--peligro { color: var(--peligro); border-color: color-mix(in srgb, var(--peligro) 40%, var(--borde)); }
.boton--chico { padding: 5px 9px; font-size: 13px; }
.icono { width: 34px; height: 34px; display: inline-grid; place-items: center; padding: 0; }
.tarjeta { background: var(--superficie); border: 1px solid var(--borde); border-radius: var(--radio); box-shadow: var(--sombra); }
.tarjeta__cuerpo { padding: 20px; }
.etiqueta { display: inline-flex; align-items: center; gap: 5px; border-radius: 999px; padding: 3px 9px; background: var(--superficie-2); color: var(--suave); font-size: 12px; font-weight: 650; }
.etiqueta--ok { background: color-mix(in srgb, var(--acento) 14%, transparent); color: var(--acento); }
.etiqueta--alerta { background: color-mix(in srgb, var(--alerta) 16%, transparent); color: var(--alerta); }
.etiqueta--peligro { background: color-mix(in srgb, var(--peligro) 14%, transparent); color: var(--peligro); }
.campo { display: grid; gap: 6px; }
.campo label { font-size: 13px; font-weight: 650; color: var(--suave); }
.campo input, .campo select, .campo textarea { width: 100%; border: 1px solid var(--borde); border-radius: var(--radio-chico); background: var(--superficie); color: var(--texto); padding: 9px 11px; }
.campo textarea { min-height: 120px; resize: vertical; }
.campo input:focus, .campo select:focus, .campo textarea:focus { border-color: var(--acento); outline: 2px solid color-mix(in srgb, var(--acento) 18%, transparent); }
.campo .error { min-height: 18px; color: var(--peligro); font-size: 12px; }
.fila { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.fila--entre { justify-content: space-between; }
.grilla { display: grid; gap: 16px; }
.grilla--2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.grilla--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.grilla--4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.tabla-envoltura { overflow-x: auto; border: 1px solid var(--borde); border-radius: var(--radio); background: var(--superficie); }
table { width: 100%; border-collapse: collapse; min-width: 680px; }
th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid var(--borde); vertical-align: middle; }
th { font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: var(--suave); background: var(--superficie-2); }
th button { border: 0; background: transparent; color: inherit; font: inherit; letter-spacing: inherit; text-transform: inherit; padding: 0; }
tbody tr:last-child td { border-bottom: 0; }
tbody tr:hover { background: color-mix(in srgb, var(--acento) 5%, transparent); }
.vacio { text-align: center; padding: 38px 18px; color: var(--suave); }
.dialogo-fondo { position: fixed; inset: 0; background: rgba(3, 10, 14, .58); display: grid; place-items: center; padding: 18px; z-index: 60; }
.dialogo-fondo[hidden] { display: none; }
.dialogo { width: min(560px, 100%); max-height: 88vh; overflow: auto; background: var(--superficie); color: var(--texto); border: 1px solid var(--borde); border-radius: 18px; box-shadow: 0 28px 80px rgba(0,0,0,.3); padding: 22px; }
.dialogo h2 { margin: 0 0 6px; font-size: 22px; }
.dialogo p { color: var(--suave); }
.avisos { position: fixed; right: 16px; bottom: 16px; display: grid; gap: 8px; z-index: 80; max-width: min(380px, calc(100% - 32px)); }
.toast { background: var(--texto); color: var(--fondo); padding: 10px 14px; border-radius: 10px; box-shadow: var(--sombra); animation: entrar .18s ease-out; }
.toast--error { background: var(--peligro); color: #fff; }
@keyframes entrar { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; } }
@media (max-width: 900px) { .grilla--4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } .grilla--3 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .grilla--2, .grilla--3, .grilla--4 { grid-template-columns: 1fr; } .barra__fila { min-height: 58px; } .nav { gap: 2px; } .nav a, .nav button { padding: 6px; font-size: 13px; } }
`;

export const JS_WEB_COMUN_R14 = `export const qs = (s, raiz = document) => raiz.querySelector(s);
export const qsa = (s, raiz = document) => Array.from(raiz.querySelectorAll(s));
export function el(tag, props = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'clase') n.className = v;
    else if (k === 'texto') n.textContent = v;
    else if (k === 'html') throw new Error('No se permite html dinámico');
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const h of hijos) { if (h === null || h === undefined) continue; n.append(h.nodeType ? h : document.createTextNode(String(h))); }
  return n;
}
export const dinero = (n, moneda = 'USD') => new Intl.NumberFormat('es-AR', { style: 'currency', currency: moneda, maximumFractionDigits: 2 }).format(Number(n) || 0);
export const numero = (n) => new Intl.NumberFormat('es-AR').format(Number(n) || 0);
export const fecha = (iso) => new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium' }).format(new Date(iso + 'T12:00:00'));
export const almacen = {
  leer(clave, defecto) { try { const v = localStorage.getItem(clave); return v ? JSON.parse(v) : defecto; } catch { return defecto; } },
  guardar(clave, valor) { try { localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch { return false; } },
  borrar(clave) { try { localStorage.removeItem(clave); } catch {} }
};
export function toast(mensaje, tipo = 'info') {
  let region = qs('#avisos');
  if (!region) { region = el('div', { id: 'avisos', clase: 'avisos', role: 'status', 'aria-live': 'polite' }); document.body.append(region); }
  const t = el('div', { clase: 'toast' + (tipo === 'error' ? ' toast--error' : ''), texto: mensaje });
  region.append(t); setTimeout(() => t.remove(), 3600);
}
export function trampaFoco(dialogo) {
  const antes = document.activeElement;
  const foco = qsa('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', dialogo).filter(n => !n.disabled);
  if (foco[0]) foco[0].focus();
  const key = (e) => { if (e.key !== 'Tab' || !foco.length) return; const i = foco.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); foco[foco.length - 1].focus(); } else if (!e.shiftKey && i === foco.length - 1) { e.preventDefault(); foco[0].focus(); } };
  dialogo.addEventListener('keydown', key);
  return () => { dialogo.removeEventListener('keydown', key); if (antes && antes.focus) antes.focus(); };
}
export function temaInicial() { const t = almacen.leer('cn-tema', null); if (t === 'oscuro' || t === 'claro') return t; return matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro'; }
export function aplicarTema(t) { document.documentElement.dataset.tema = t; almacen.guardar('cn-tema', t); const b = qs('[data-tema-boton]'); if (b) { b.textContent = t === 'oscuro' ? 'Tema claro' : 'Tema oscuro'; b.setAttribute('aria-pressed', String(t === 'oscuro')); } }
export function conectarTema() { let t = temaInicial(); aplicarTema(t); const b = qs('[data-tema-boton]'); if (b) b.addEventListener('click', () => { t = t === 'oscuro' ? 'claro' : 'oscuro'; aplicarTema(t); }); }
export function descargar(nombre, texto, tipo = 'text/plain;charset=utf-8') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
export function csv(filas, columnas) { const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"'; return [columnas.map(c => esc(c.titulo)).join(','), ...filas.map(f => columnas.map(c => esc(typeof c.valor === 'function' ? c.valor(f) : f[c.clave])).join(','))].join(String.fromCharCode(10)); }
export function graficoLinea(canvas, series, etiquetas) {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const dpr = Math.min(devicePixelRatio || 1, 2); const w = canvas.clientWidth || 640, h = canvas.clientHeight || 240;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  const pad = { l: 44, r: 16, t: 20, b: 30 }; const todos = series.flatMap(s => s.datos);
  const min = Math.min(0, ...todos), max = Math.max(1, ...todos); const x = (i) => pad.l + (i / Math.max(1, etiquetas.length - 1)) * (w - pad.l - pad.r); const y = (v) => h - pad.b - ((v - min) / (max - min)) * (h - pad.t - pad.b);
  ctx.strokeStyle = '#8fa1aa'; ctx.fillStyle = '#8fa1aa'; ctx.font = '11px system-ui'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const yy = pad.t + (i / 4) * (h - pad.t - pad.b); ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(w - pad.r, yy); ctx.strokeStyle = 'rgba(140,160,170,.22)'; ctx.stroke(); }
  etiquetas.forEach((e, i) => { if (i % Math.ceil(etiquetas.length / 6) && i !== etiquetas.length - 1) return; ctx.fillText(e, x(i) - 9, h - 8); });
  const colores = ['#0b6b62', '#c57b18', '#4d6fb3'];
  series.forEach((s, si) => { ctx.beginPath(); ctx.strokeStyle = colores[si % colores.length]; ctx.lineWidth = 2; s.datos.forEach((v, i) => { const xx = x(i), yy = y(v); if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); }); ctx.stroke(); ctx.fillStyle = colores[si % colores.length]; s.datos.forEach((v, i) => { ctx.beginPath(); ctx.arc(x(i), y(v), 2.5, 0, 6.283); ctx.fill(); }); });
}
`;

export function documentoR14(opciones: { titulo: string; cuerpo: string; extraCss?: string }): string {
  return '<!doctype html>\n<html lang="es" data-tema="claro">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; img-src \'self\' data:; style-src \'self\'; script-src \'self\'; connect-src \'self\'; form-action \'self\'; base-uri \'none\'; object-src \'none\'">\n<meta name="description" content="Plantilla web compleja R14 de CerebroNico">\n<title>' + opciones.titulo + '</title>\n<link rel="stylesheet" href="./src/estilos.css">\n</head>\n<body>\n<a class="saltar" href="#contenido">Saltar al contenido</a>\n' + opciones.cuerpo + '\n<div id="avisos" class="avisos" role="status" aria-live="polite"></div>\n<script type="module" src="./src/app.js"></script>\n</body>\n</html>\n';
}

export function leerArchivo(nombre: string, contenido: string) {
  return { ruta: nombre, contenido };
}
