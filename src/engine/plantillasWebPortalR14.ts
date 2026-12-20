import { CSS_WEB_BASE_R14, JS_WEB_COMUN_R14, documentoR14, type ArchivoR14 } from './plantillasWebComunesR14';

const DATOS = `export const PROYECTOS = [
  { id: 'PR-18', nombre: 'Sitio corporativo', estado: 'En curso', avance: 68, proximo: 'Revisión de contenidos', fecha: '2026-12-22', responsable: 'Equipo de producto', hitos: ['Descubrimiento', 'Diseño', 'Contenidos', 'Publicación'] },
  { id: 'PR-19', nombre: 'Portal de clientes', estado: 'En revisión', avance: 84, proximo: 'Prueba de accesibilidad', fecha: '2026-12-19', responsable: 'Equipo de plataforma', hitos: ['Arquitectura', 'Desarrollo', 'QA', 'Salida'] },
  { id: 'PR-20', nombre: 'Campaña de verano', estado: 'Planificado', avance: 22, proximo: 'Aprobación de piezas', fecha: '2027-01-09', responsable: 'Estudio creativo', hitos: ['Brief', 'Piezas', 'Aprobación', 'Lanzamiento'] }
];
export const FACTURAS = [
  { id: 'F-2026-118', concepto: 'Sitio corporativo · hito 2', importe: 2400, vence: '2026-12-20', estado: 'Pendiente' },
  { id: 'F-2026-117', concepto: 'Portal de clientes · desarrollo', importe: 3600, vence: '2026-12-05', estado: 'Pagada' },
  { id: 'F-2026-116', concepto: 'Mantenimiento noviembre', importe: 480, vence: '2026-11-30', estado: 'Pagada' }
];
export const MENSAJES = [
  { de: 'Equipo CerebroNico', hora: '09:12', texto: 'Buen día. La revisión de contenidos quedó agendada para el jueves.' },
  { de: 'Vos', hora: '09:40', texto: 'Perfecto. ¿Necesitan que envíe las fotos en alta?' },
  { de: 'Equipo CerebroNico', hora: '10:05', texto: 'Sí, con nombre y crédito de cada una. Si falta alguna, la marcamos como pendiente.' }
];
`;

const APP = `import { PROYECTOS, FACTURAS, MENSAJES } from './datos.js';
import { qs, el, dinero, fecha, almacen, toast, conectarTema } from './comun.js';

conectarTema();
const CLAVE = 'cn-portal-r14';
const estado = Object.assign({ tab: 'resumen', facturas: FACTURAS, mensajes: MENSAJES }, almacen.leer(CLAVE, {}));
const raiz = qs('#raiz');
const guardar = () => almacen.guardar(CLAVE, estado);
const tabs = [['resumen', 'Resumen'], ['proyectos', 'Proyectos'], ['facturas', 'Facturas'], ['mensajes', 'Mensajes']];

function navegar(tab) { estado.tab = tab; guardar(); pintar(); }
function cabecera() {
  const c = el('section', { clase: 'portal-hero' }); c.append(el('div', {}, el('p', { clase: 'sobre', texto: 'ÁREA DE CLIENTES' }), el('h1', { texto: 'Todo lo que necesitás saber, en un solo lugar.' }), el('p', { clase: 'suave', texto: 'Proyectos, facturas y mensajes de demostración. La sesión y los datos son locales: no hay autenticación real.' })), el('div', { clase: 'portal-hero__perfil' }, el('span', { clase: 'avatar', texto: 'MG' }), el('div', {}, el('strong', { texto: 'Marina Gómez' }), el('span', { clase: 'suave chico', texto: 'Cuenta de demostración' }))));
  return c;
}
function tabsUI() { const nav = el('nav', { clase: 'tabs', 'aria-label': 'Secciones del portal' }); for (const [id, t] of tabs) { const b = el('button', { clase: 'tab' + (estado.tab === id ? ' activo' : ''), texto: t, 'aria-current': estado.tab === id ? 'page' : 'false' }); b.addEventListener('click', () => navegar(id)); nav.append(b); } return nav; }
function pintarResumen() {
  const box = el('section'); const grilla = el('div', { clase: 'grilla grilla--3' });
  for (const p of PROYECTOS) { const c = el('article', { clase: 'tarjeta' }); const b = el('div', { clase: 'tarjeta__cuerpo' }); b.append(el('div', { clase: 'fila fila--entre' }, el('span', { clase: 'etiqueta ' + (p.estado === 'En revisión' ? 'etiqueta--alerta' : p.estado === 'En curso' ? 'etiqueta--ok' : ''), texto: p.estado }), el('span', { clase: 'suave chico', texto: p.id })), el('h2', { texto: p.nombre }), el('p', { clase: 'suave chico', texto: 'Próximo: ' + p.proximo + ' · ' + fecha(p.fecha) })); const barra = el('div', { clase: 'progreso', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(p.avance) }, el('span', { clase: 'progreso__relleno' })); barra.querySelector('span').style.width = p.avance + '%'; b.append(barra, el('span', { clase: 'chico', texto: p.avance + '% completado' })); c.append(b); grilla.append(c); }
  box.append(el('div', { clase: 'fila fila--entre' }, el('h2', { texto: 'Tus proyectos' }), el('button', { clase: 'boton', texto: 'Ver todos', id: 'ver-proyectos' })), grilla);
  const actividad = el('section', { clase: 'tarjeta linea-tiempo-card' }); const ac = el('div', { clase: 'tarjeta__cuerpo' }); ac.append(el('h2', { texto: 'Últimos movimientos' }), el('ol', { clase: 'linea-tiempo' }, el('li', {}, el('time', { texto: '10:05' }), el('div', {}, el('strong', { texto: 'Mensaje nuevo del equipo' }), el('span', { clase: 'suave chico', texto: 'Sobre la revisión de contenidos' }))), el('li', {}, el('time', { texto: 'Ayer' }), el('div', {}, el('strong', { texto: 'Factura F-2026-118 emitida' }), el('span', { clase: 'suave chico', texto: 'Vence el 20 de diciembre' }))), el('li', {}, el('time', { texto: 'Lun' }), el('div', {}, el('strong', { texto: 'Portal de clientes pasó a revisión' }), el('span', { clase: 'suave chico', texto: 'Prueba de accesibilidad pendiente' }))))); actividad.append(ac); box.append(actividad);
  setTimeout(() => { const b = qs('#ver-proyectos'); if (b) b.addEventListener('click', () => navegar('proyectos')); }, 0);
  return box;
}
function pintarProyectos() {
  const box = el('section'); box.append(el('h2', { texto: 'Proyectos' }), el('p', { clase: 'suave', texto: 'Cada proyecto muestra su avance declarado y el próximo paso. No se inventan porcentajes: son datos de demostración.' }));
  const lista = el('div', { clase: 'grilla' }); for (const p of PROYECTOS) { const c = el('article', { clase: 'tarjeta' }); const b = el('div', { clase: 'tarjeta__cuerpo' }); b.append(el('div', { clase: 'fila fila--entre' }, el('div', {}, el('h3', { texto: p.nombre }), el('span', { clase: 'suave chico', texto: p.id + ' · ' + p.responsable })), el('span', { clase: 'etiqueta', texto: p.estado }))); const barra = el('div', { clase: 'progreso', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(p.avance) }, el('span', { clase: 'progreso__relleno' })); barra.querySelector('span').style.width = p.avance + '%'; b.append(barra, el('p', { clase: 'chico', texto: p.avance + '% · Próximo hito: ' + p.proximo + ' · ' + fecha(p.fecha) })); const hitos = el('ol', { clase: 'hitos' }); p.hitos.forEach((h, i) => hitos.append(el('li', { clase: i / p.hitos.length < p.avance / 100 ? 'hecho' : '', texto: h }))); b.append(hitos); c.append(b); lista.append(c); } box.append(lista); return box;
}
function pintarFacturas() {
  const box = el('section'); box.append(el('div', { clase: 'fila fila--entre' }, el('div', {}, el('h2', { texto: 'Facturas' }), el('p', { clase: 'suave', texto: 'El botón de pago es una simulación local; no cobra ni envía datos.' })), el('span', { clase: 'etiqueta', texto: estado.facturas.filter(f => f.estado === 'Pendiente').length + ' pendientes' })));
  const env = el('div', { clase: 'tabla-envoltura' }); const t = el('table'); t.append(el('thead', {}, el('tr', {}, el('th', { texto: 'Factura' }), el('th', { texto: 'Concepto' }), el('th', { texto: 'Vencimiento' }), el('th', { texto: 'Importe' }), el('th', { texto: 'Estado' }), el('th', { texto: '' })))); const tb = el('tbody');
  for (const f of estado.facturas) { const tr = el('tr'); tr.append(el('td', { texto: f.id }), el('td', { texto: f.concepto }), el('td', { texto: fecha(f.vence) }), el('td', { texto: dinero(f.importe) }), el('td', {}, el('span', { clase: 'etiqueta ' + (f.estado === 'Pagada' ? 'etiqueta--ok' : 'etiqueta--alerta'), texto: f.estado })), el('td', {}, el('button', { clase: 'boton boton--chico', texto: f.estado === 'Pagada' ? 'Ver recibo' : 'Pagar (demo)', 'data-factura': f.id }))); tb.append(tr); } t.append(tb); env.append(t); box.append(env);
  tb.querySelectorAll('[data-factura]').forEach(b => b.addEventListener('click', () => { const f = estado.facturas.find(x => x.id === b.dataset.factura); if (f.estado === 'Pagada') { toast('Recibo de ' + f.id + ' disponible en la demostración.'); return; } f.estado = 'Pagada'; guardar(); pintar(); toast(f.id + ' marcada como pagada (simulación).'); }));
  return box;
}
function pintarMensajes() {
  const box = el('section', { clase: 'portal-mensajes' }); box.append(el('h2', { texto: 'Mensajes' }), el('p', { clase: 'suave', texto: 'Hilo local de demostración. Los mensajes quedan en este navegador.' }));
  const hilo = el('div', { clase: 'hilo' }); for (const m of estado.mensajes) { const burbuja = el('div', { clase: 'burbuja' + (m.de === 'Vos' ? ' burbuja--propia' : '') }); burbuja.append(el('div', { clase: 'fila fila--entre' }, el('strong', { texto: m.de }), el('span', { clase: 'chico', texto: m.hora })), el('p', { texto: m.texto })); hilo.append(burbuja); } box.append(hilo);
  const form = el('form', { clase: 'mensaje-form' }); const area = el('textarea', { placeholder: 'Escribí un mensaje…', 'aria-label': 'Nuevo mensaje', maxlength: '600' }); const enviar = el('button', { clase: 'boton boton--principal', type: 'submit', texto: 'Enviar' }); form.append(el('div', { clase: 'campo' }, el('label', { texto: 'Mensaje' }), area), enviar); box.append(form);
  form.addEventListener('submit', e => { e.preventDefault(); const texto = area.value.trim(); if (!texto) { area.focus(); toast('Escribí un mensaje antes de enviar.', 'error'); return; } estado.mensajes.push({ de: 'Vos', hora: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }), texto }); guardar(); pintar(); toast('Mensaje agregado al hilo local.'); });
  return box;
}
function pintar() { raiz.innerHTML = ''; raiz.append(cabecera(), tabsUI()); const cont = el('div', { clase: 'portal-contenido' }); if (estado.tab === 'proyectos') cont.append(pintarProyectos()); else if (estado.tab === 'facturas') cont.append(pintarFacturas()); else if (estado.tab === 'mensajes') cont.append(pintarMensajes()); else cont.append(pintarResumen()); raiz.append(cont); }
pintar();
`;

const CSS = `
.portal-hero { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(220px, .5fr); gap: 24px; align-items: end; padding: 48px 0 28px; border-bottom: 1px solid var(--borde); }
.portal-hero h1 { font-size: clamp(34px, 5.5vw, 62px); line-height: .98; letter-spacing: -.05em; max-width: 820px; margin: 8px 0 14px; }
.portal-hero p { color: var(--suave); max-width: 640px; }
.portal-hero__perfil { justify-self: end; display: flex; gap: 12px; align-items: center; background: var(--superficie); border: 1px solid var(--borde); border-radius: 14px; padding: 12px 14px; }
.avatar { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: var(--acento); color: #fff; font-weight: 800; }
.tabs { display: flex; gap: 4px; padding: 18px 0 0; border-bottom: 1px solid var(--borde); flex-wrap: wrap; }
.tab { border: 0; background: transparent; color: var(--suave); padding: 10px 12px; border-bottom: 3px solid transparent; margin-bottom: -1px; }
.tab.activo { color: var(--texto); border-bottom-color: var(--acento); font-weight: 750; }
.portal-contenido { padding: 24px 0 56px; }
.portal-contenido h2 { margin: 0 0 4px; font-size: 24px; }
.progreso { height: 8px; border-radius: 99px; background: var(--superficie-2); overflow: hidden; margin: 12px 0 7px; }
.progreso__relleno { display: block; height: 100%; background: linear-gradient(90deg, var(--acento), #64d8c2); }
.linea-tiempo { list-style: none; padding: 0; margin: 12px 0 0; display: grid; gap: 12px; }
.linea-tiempo li { display: grid; grid-template-columns: 48px 1fr; gap: 10px; border-left: 2px solid var(--borde); padding-left: 12px; }
.linea-tiempo time { color: var(--suave); font-size: 12px; }
.linea-tiempo span { display: block; }
.linea-tiempo-card { margin-top: 18px; }
.hitos { list-style: none; padding: 0; margin: 12px 0 0; display: flex; flex-wrap: wrap; gap: 6px; }
.hitos li { font-size: 12px; padding: 4px 8px; border: 1px solid var(--borde); border-radius: 999px; color: var(--suave); }
.hitos li.hecho { background: var(--acento-2); color: var(--acento); border-color: transparent; }
.portal-mensajes { max-width: 780px; }
.hilo { display: grid; gap: 10px; margin: 18px 0; }
.burbuja { background: var(--superficie); border: 1px solid var(--borde); border-radius: 14px; padding: 12px 14px; max-width: 86%; }
.burbuja--propia { justify-self: end; background: var(--acento-2); border-color: transparent; }
.burbuja p { margin: 6px 0 0; }
.mensaje-form { display: grid; gap: 10px; align-items: end; background: var(--superficie); border: 1px solid var(--borde); border-radius: var(--radio); padding: 14px; }
.mensaje-form textarea { min-height: 90px; }
.portal-mensajes .mensaje-form { position: sticky; bottom: 12px; }
@media (max-width: 820px) { .portal-hero { grid-template-columns: 1fr; } .portal-hero__perfil { justify-self: start; } }
`;

const CUERPO = `<header class="barra"><div class="contenedor barra__fila"><a class="marca" href="#"><span class="marca__icono">P</span><span>Portal Norte</span></a><nav class="nav" aria-label="Principal"><a href="#contenido">Resumen</a><button data-tema-boton type="button">Tema oscuro</button></nav></div></header><main id="contenido" class="contenedor"><div id="raiz"></div></main><footer class="contenedor pie"><span>Plantilla R14 · Portal de demostración</span><span>Sin autenticación real</span></footer>`;

export function construirWebPortal(titulo = 'Portal Norte · Clientes'): ArchivoR14[] {
  return [
    { ruta: 'index.html', contenido: documentoR14({ titulo, cuerpo: CUERPO }) },
    { ruta: 'src/comun.js', contenido: JS_WEB_COMUN_R14 },
    { ruta: 'src/datos.js', contenido: DATOS },
    { ruta: 'src/app.js', contenido: APP },
    { ruta: 'src/estilos.css', contenido: CSS_WEB_BASE_R14 + CSS },
    { ruta: 'LEEME.md', contenido: '# Portal de clientes R14\n\nIncluye resumen, proyectos con avance, facturas con pago simulado y mensajes persistentes. No hay login ni backend: conectá autenticación y API antes de usar datos reales.\n' }
  ];
}
