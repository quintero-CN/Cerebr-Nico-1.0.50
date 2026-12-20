import { CSS_WEB_BASE_R14, JS_WEB_COMUN_R14, documentoR14, type ArchivoR14 } from './plantillasWebComunesR14';

const DATOS = `export const CUENTAS = [
  { id: 'AC-1042', nombre: 'Estudio Norte', plan: 'Scale', estado: 'Activo', mrr: 2400, usuarios: 18, salud: 92, ultima: '2026-12-17', contacto: 'Lucía Ferrer' },
  { id: 'AC-1043', nombre: 'Taller Horizonte', plan: 'Team', estado: 'Activo', mrr: 890, usuarios: 7, salud: 74, ultima: '2026-12-16', contacto: 'Mateo Ruiz' },
  { id: 'AC-1044', nombre: 'Clínica del Sur', plan: 'Scale', estado: 'Riesgo', mrr: 3100, usuarios: 24, salud: 48, ultima: '2026-12-12', contacto: 'Sofía Paz' },
  { id: 'AC-1045', nombre: 'Bodega 21', plan: 'Starter', estado: 'Activo', mrr: 290, usuarios: 3, salud: 81, ultima: '2026-12-15', contacto: 'Iván Costa' },
  { id: 'AC-1046', nombre: 'Cooperativa Viva', plan: 'Team', estado: 'Activo', mrr: 1150, usuarios: 11, salud: 88, ultima: '2026-12-18', contacto: 'Ana Gómez' },
  { id: 'AC-1047', nombre: 'Estudio Límite', plan: 'Starter', estado: 'Pausado', mrr: 290, usuarios: 2, salud: 35, ultima: '2026-11-28', contacto: 'Leo Vidal' },
  { id: 'AC-1048', nombre: 'Red Andina', plan: 'Scale', estado: 'Activo', mrr: 2700, usuarios: 19, salud: 79, ultima: '2026-12-17', contacto: 'Valeria Soto' },
  { id: 'AC-1049', nombre: 'Oficio Digital', plan: 'Team', estado: 'Riesgo', mrr: 990, usuarios: 8, salud: 52, ultima: '2026-12-10', contacto: 'Nicolás Vera' },
  { id: 'AC-1050', nombre: 'Mercado Barrio', plan: 'Starter', estado: 'Activo', mrr: 290, usuarios: 4, salud: 84, ultima: '2026-12-14', contacto: 'Carla Méndez' },
  { id: 'AC-1051', nombre: 'Aula Abierta', plan: 'Team', estado: 'Activo', mrr: 1200, usuarios: 12, salud: 90, ultima: '2026-12-18', contacto: 'Diego Alonso' }
];
export const SERIE = [
  { mes: 'Jul', mrr: 18200, churn: 2.8 }, { mes: 'Ago', mrr: 19100, churn: 2.6 }, { mes: 'Sep', mrr: 20400, churn: 2.4 },
  { mes: 'Oct', mrr: 21800, churn: 2.5 }, { mes: 'Nov', mrr: 22900, churn: 2.1 }, { mes: 'Dic', mrr: 24100, churn: 1.9 }
];
export const ACTIVIDAD = [
  { hora: '09:12', texto: 'Estudio Norte amplió 3 asientos', tipo: 'Cuenta' },
  { hora: '10:04', texto: 'Clínica del Sur abrió un ticket de facturación', tipo: 'Soporte' },
  { hora: '11:38', texto: 'Cooperativa Viva completó la incorporación', tipo: 'Onboarding' },
  { hora: '12:20', texto: 'Oficio Digital pidió una demo de reportes', tipo: 'Ventas' },
  { hora: '15:02', texto: 'Red Andina renovó el plan anual', tipo: 'Facturación' }
];
`;

const APP = `import { CUENTAS, SERIE, ACTIVIDAD } from './datos.js';
import { qs, el, dinero, numero, fecha, almacen, toast, trampaFoco, conectarTema, descargar, csv, graficoLinea } from './comun.js';

conectarTema();
const CLAVE = 'cn-saas-r14';
const estado = Object.assign({ busqueda: '', estado: 'todos', orden: 'mrr', pagina: 1, porPagina: 5 }, almacen.leer(CLAVE, {}));
const raiz = qs('#raiz');
const cuenta = () => CUENTAS;
const filtradas = () => {
  const t = estado.busqueda.trim().toLowerCase();
  return cuenta().filter(c => (!t || (c.nombre + ' ' + c.id + ' ' + c.contacto).toLowerCase().includes(t)) && (estado.estado === 'todos' || c.estado === estado.estado)).sort((a, b) => estado.orden === 'nombre' ? a.nombre.localeCompare(b.nombre) : estado.orden === 'salud' ? b.salud - a.salud : b.mrr - a.mrr);
};
const guardar = () => almacen.guardar(CLAVE, estado);

raiz.innerHTML = '';
const layout = el('div', { clase: 'panel' });
const lateral = el('aside', { clase: 'panel__lateral', 'aria-label': 'Secciones del panel' });
lateral.append(el('a', { href: '#resumen', clase: 'panel__enlace activo', texto: 'Resumen' }), el('a', { href: '#cuentas', clase: 'panel__enlace', texto: 'Cuentas' }), el('a', { href: '#actividad', clase: 'panel__enlace', texto: 'Actividad' }), el('div', { clase: 'panel__nota', texto: 'Datos de demostración. No representan clientes reales.' }));
const principal = el('div', { clase: 'panel__principal' });
const cabecera = el('div', { clase: 'panel__cabecera' });
const titulo = el('div');
titulo.append(el('p', { clase: 'sobre', texto: 'OPERACIONES' }), el('h1', { texto: 'Panel de cuentas' }), el('p', { clase: 'suave', texto: 'MRR, salud y actividad del período. Los indicadores se calculan con los datos cargados.' }));
cabecera.append(titulo, el('div', { clase: 'fila' }, el('button', { clase: 'boton', id: 'exportar', texto: 'Exportar CSV' }), el('button', { clase: 'boton boton--principal', id: 'paleta-abrir', texto: 'Buscar acción  Ctrl K' })));
const kpis = el('section', { id: 'resumen', clase: 'grilla grilla--4', 'aria-label': 'Indicadores' });
const graficoCard = el('section', { clase: 'tarjeta' });
const graficoCuerpo = el('div', { clase: 'tarjeta__cuerpo' });
graficoCuerpo.append(el('div', { clase: 'fila fila--entre' }, el('div', {}, el('h2', { texto: 'Evolución de MRR' }), el('p', { clase: 'suave', texto: 'Serie mensual de demostración; no es una proyección.' })), el('span', { clase: 'etiqueta etiqueta--ok', texto: '+32,4% en 6 meses' })));
const lienzo = el('canvas', { id: 'grafico', height: '250', role: 'img', 'aria-label': 'Gráfico de evolución mensual del MRR' });
graficoCuerpo.append(lienzo); graficoCard.append(graficoCuerpo);
const cuentasCard = el('section', { id: 'cuentas', clase: 'tarjeta' });
const cuentasCuerpo = el('div', { clase: 'tarjeta__cuerpo' });
const filtros = el('div', { clase: 'filtros' });
const buscar = el('input', { type: 'search', id: 'buscar', placeholder: 'Buscar por cuenta, ID o contacto', 'aria-label': 'Buscar cuentas' });
const selEstado = el('select', { id: 'filtro-estado', 'aria-label': 'Filtrar por estado' }, el('option', { value: 'todos', texto: 'Todos los estados' }), el('option', { value: 'Activo', texto: 'Activos' }), el('option', { value: 'Riesgo', texto: 'En riesgo' }), el('option', { value: 'Pausado', texto: 'Pausados' }));
const selOrden = el('select', { id: 'orden', 'aria-label': 'Ordenar cuentas' }, el('option', { value: 'mrr', texto: 'Mayor MRR' }), el('option', { value: 'salud', texto: 'Menor salud' }), el('option', { value: 'nombre', texto: 'Nombre A-Z' }));
filtros.append(el('div', { clase: 'campo' }, el('label', { for: 'buscar', texto: 'Buscar' }), buscar), el('div', { clase: 'campo' }, el('label', { for: 'filtro-estado', texto: 'Estado' }), selEstado), el('div', { clase: 'campo' }, el('label', { for: 'orden', texto: 'Orden' }), selOrden));
const tablaEnvoltura = el('div', { clase: 'tabla-envoltura' });
const tabla = el('table');
tabla.append(el('thead', {}, el('tr', {}, el('th', {}, el('button', { id: 'th-cuenta', texto: 'Cuenta' })), el('th', { texto: 'Plan' }), el('th', {}, el('button', { id: 'th-salud', texto: 'Salud' })), el('th', { texto: 'MRR' }), el('th', { texto: 'Usuarios' }), el('th', { texto: 'Última actividad' }), el('th', { texto: '' }))));
const tbody = el('tbody', { id: 'tabla-cuerpo' }); tabla.append(tbody); tablaEnvoltura.append(tabla);
const pie = el('div', { clase: 'fila fila--entre paginacion' });
const resumenPag = el('span', { clase: 'suave' }); const botonesPag = el('div', { clase: 'fila' });
pie.append(resumenPag, botonesPag);
cuentasCuerpo.append(el('div', { clase: 'fila fila--entre' }, el('div', {}, el('h2', { texto: 'Cuentas' }), el('p', { clase: 'suave', texto: 'Ordená, filtrá y abrí el detalle sin salir del panel.' }))), filtros, tablaEnvoltura, pie);
cuentasCard.append(cuentasCuerpo);
const actividadCard = el('section', { id: 'actividad', clase: 'tarjeta' });
const actividadCuerpo = el('div', { clase: 'tarjeta__cuerpo' }); actividadCuerpo.append(el('h2', { texto: 'Actividad reciente' }), el('p', { clase: 'suave', texto: 'Eventos de demostración del día.' }), el('ol', { clase: 'linea-tiempo', id: 'actividad-lista' })); actividadCard.append(actividadCuerpo);
principal.append(cabecera, kpis, el('div', { clase: 'grilla grilla--panel' }, graficoCard, actividadCard), cuentasCard);
layout.append(lateral, principal); raiz.append(layout);

function pintarKpis() {
  const activas = cuenta().filter(c => c.estado === 'Activo');
  const mrr = activas.reduce((n, c) => n + c.mrr, 0);
  const usuarios = activas.reduce((n, c) => n + c.usuarios, 0);
  const salud = Math.round(cuenta().reduce((n, c) => n + c.salud, 0) / cuenta().length);
  const churn = SERIE[SERIE.length - 1].churn;
  const datos = [['MRR activo', dinero(mrr), activas.length + ' cuentas activas', 'ok'], ['Usuarios', numero(usuarios), 'en cuentas activas', ''], ['Salud promedio', salud + '%', salud < 60 ? 'requiere atención' : 'dentro del rango', salud < 60 ? 'alerta' : 'ok'], ['Churn mensual', churn + '%', 'último mes de la serie', churn > 2.5 ? 'alerta' : 'ok']];
  kpis.innerHTML = '';
  for (const [rotulo, valor, nota, tipo] of datos) { const c = el('article', { clase: 'tarjeta kpi' }); const b = el('div', { clase: 'tarjeta__cuerpo' }); b.append(el('p', { clase: 'kpi__rotulo', texto: rotulo }), el('p', { clase: 'kpi__valor', texto: valor }), el('span', { clase: 'etiqueta ' + (tipo === 'ok' ? 'etiqueta--ok' : tipo === 'alerta' ? 'etiqueta--alerta' : ''), texto: nota })); c.append(b); kpis.append(c); }
}
function pintarTabla() {
  const lista = filtradas(); const paginas = Math.max(1, Math.ceil(lista.length / estado.porPagina)); estado.pagina = Math.min(estado.pagina, paginas);
  const inicio = (estado.pagina - 1) * estado.porPagina; const pagina = lista.slice(inicio, inicio + estado.porPagina);
  tbody.innerHTML = '';
  if (!pagina.length) { tbody.append(el('tr', {}, el('td', { colspan: '7' }, el('div', { clase: 'vacio', texto: 'No hay cuentas que coincidan con el filtro.' })))); }
  for (const c of pagina) {
    const tr = el('tr'); tr.append(el('td', {}, el('strong', { texto: c.nombre }), el('div', { clase: 'suave chico', texto: c.id + ' · ' + c.contacto })), el('td', { texto: c.plan }), el('td', {}, el('span', { clase: 'etiqueta ' + (c.estado === 'Activo' ? 'etiqueta--ok' : c.estado === 'Riesgo' ? 'etiqueta--alerta' : ''), texto: c.estado }), (() => { const barra = el('div', { clase: 'barra-salud', 'aria-label': 'Salud ' + c.salud + '%' }); const relleno = el('span', { clase: 'barra-salud__relleno' }); relleno.style.width = c.salud + '%'; barra.append(relleno); return barra; })()), el('td', { texto: dinero(c.mrr) }), el('td', { texto: String(c.usuarios) }), el('td', { texto: fecha(c.ultima) }), el('td', {}, el('button', { clase: 'boton boton--chico', texto: 'Ver', 'data-cuenta': c.id }))); tbody.append(tr);
  }
  resumenPag.textContent = lista.length ? 'Mostrando ' + (inicio + 1) + '-' + Math.min(inicio + estado.porPagina, lista.length) + ' de ' + lista.length : '0 resultados';
  botonesPag.innerHTML = ''; botonesPag.append(el('button', { clase: 'boton boton--chico', id: 'pagina-anterior', texto: 'Anterior', disabled: estado.pagina <= 1 }), el('span', { clase: 'suave', texto: 'Página ' + estado.pagina + ' de ' + paginas }), el('button', { clase: 'boton boton--chico', id: 'pagina-siguiente', texto: 'Siguiente', disabled: estado.pagina >= paginas }));
  qsaBotonesCuenta();
}
function qsaBotonesCuenta() { document.querySelectorAll('[data-cuenta]').forEach(b => b.addEventListener('click', () => abrirCuenta(b.dataset.cuenta))); }
function pintarActividad() { const lista = qs('#actividad-lista'); lista.innerHTML = ''; for (const a of ACTIVIDAD) lista.append(el('li', {}, el('time', { texto: a.hora }), el('div', {}, el('strong', { texto: a.texto }), el('span', { clase: 'etiqueta', texto: a.tipo })))); }
function pintarGrafico() { graficoLinea(lienzo, [{ nombre: 'MRR', datos: SERIE.map(s => s.mrr) }], SERIE.map(s => s.mes)); }
function abrirCuenta(id) {
  const c = CUENTAS.find(x => x.id === id); if (!c) return;
  let limpiar = null; const fondo = el('div', { clase: 'dialogo-fondo' }); const d = el('div', { clase: 'dialogo', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'detalle-titulo' });
  d.append(el('div', { clase: 'fila fila--entre' }, el('div', {}, el('p', { clase: 'sobre', texto: c.id }), el('h2', { id: 'detalle-titulo', texto: c.nombre })), el('button', { clase: 'boton icono', 'aria-label': 'Cerrar detalle', texto: '×', id: 'cerrar-detalle' })));
  d.append(el('p', { clase: 'suave', texto: 'Contacto: ' + c.contacto + '. Plan ' + c.plan + ', estado ' + c.estado.toLowerCase() + '.' }));
  const dl = el('dl', { clase: 'detalle' }); for (const [k, v] of [['MRR', dinero(c.mrr)], ['Usuarios', String(c.usuarios)], ['Salud', c.salud + '%'], ['Última actividad', fecha(c.ultima)]]) { dl.append(el('dt', { texto: k }), el('dd', { texto: v })); } d.append(dl);
  const acciones = el('div', { clase: 'fila' }, el('button', { clase: 'boton boton--principal', texto: 'Registrar seguimiento', id: 'seguimiento' }), el('button', { clase: 'boton', texto: 'Cerrar', id: 'cerrar-detalle-2' })); d.append(acciones); fondo.append(d); document.body.append(fondo); limpiar = trampaFoco(d);
  const cerrar = () => { if (limpiar) limpiar(); fondo.remove(); };
  qs('#cerrar-detalle', d).addEventListener('click', cerrar); qs('#cerrar-detalle-2', d).addEventListener('click', cerrar); qs('#seguimiento', d).addEventListener('click', () => { toast('Seguimiento registrado para ' + c.nombre + ' (demostración local).'); cerrar(); });
  fondo.addEventListener('click', e => { if (e.target === fondo) cerrar(); }); d.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
}
function abrirPaleta() {
  const fondo = el('div', { clase: 'dialogo-fondo' }); const d = el('div', { clase: 'dialogo', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'paleta-titulo' });
  const input = el('input', { type: 'search', placeholder: 'Escribí una acción…', 'aria-label': 'Buscar acción' }); const lista = el('div', { clase: 'paleta__lista', role: 'listbox' });
  const acciones = [{ t: 'Ir a cuentas', f: () => qs('#cuentas').scrollIntoView() }, { t: 'Ir a actividad', f: () => qs('#actividad').scrollIntoView() }, { t: 'Exportar CSV', f: () => exportar() }, { t: 'Cambiar tema', f: () => qs('[data-tema-boton]').click() }, { t: 'Filtrar cuentas activas', f: () => { estado.estado = 'Activo'; selEstado.value = 'Activo'; guardar(); pintarTabla(); } }, { t: 'Limpiar filtros', f: () => { estado.busqueda = ''; estado.estado = 'todos'; buscar.value = ''; selEstado.value = 'todos'; guardar(); pintarTabla(); } }];
  d.append(el('h2', { id: 'paleta-titulo', texto: 'Acciones' }), el('p', { clase: 'suave', texto: 'Enter para ejecutar. Esc para cerrar.' }), input, lista); fondo.append(d); document.body.append(fondo); const limpiar = trampaFoco(d);
  let filtradasAcciones = acciones; const pintar = () => { lista.innerHTML = ''; filtradasAcciones = acciones.filter(a => a.t.toLowerCase().includes(input.value.toLowerCase())); filtradasAcciones.forEach((a, i) => { const b = el('button', { clase: 'paleta__item', texto: a.t, role: 'option', 'data-i': String(i) }); b.addEventListener('click', () => { a.f(); cerrar(); }); lista.append(b); }); };
  const cerrar = () => { limpiar(); fondo.remove(); }; input.addEventListener('input', pintar); input.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); if (e.key === 'Enter' && filtradasAcciones[0]) { filtradasAcciones[0].f(); cerrar(); } }); fondo.addEventListener('click', e => { if (e.target === fondo) cerrar(); }); pintar(); input.focus();
}
function exportar() { descargar('cuentas-r14.csv', csv(filtradas(), [{ titulo: 'ID', clave: 'id' }, { titulo: 'Cuenta', clave: 'nombre' }, { titulo: 'Plan', clave: 'plan' }, { titulo: 'Estado', clave: 'estado' }, { titulo: 'MRR', clave: 'mrr' }, { titulo: 'Usuarios', clave: 'usuarios' }, { titulo: 'Salud', clave: 'salud' }, { titulo: 'Última actividad', clave: 'ultima' }]), 'text/csv;charset=utf-8'); toast('CSV exportado con ' + filtradas().length + ' filas.'); }

buscar.value = estado.busqueda; selEstado.value = estado.estado; selOrden.value = estado.orden;
buscar.addEventListener('input', () => { estado.busqueda = buscar.value; estado.pagina = 1; guardar(); pintarTabla(); });
selEstado.addEventListener('change', () => { estado.estado = selEstado.value; estado.pagina = 1; guardar(); pintarTabla(); });
selOrden.addEventListener('change', () => { estado.orden = selOrden.value; guardar(); pintarTabla(); });
qs('#th-cuenta').addEventListener('click', () => { estado.orden = 'nombre'; selOrden.value = 'nombre'; guardar(); pintarTabla(); });
qs('#th-salud').addEventListener('click', () => { estado.orden = 'salud'; selOrden.value = 'salud'; guardar(); pintarTabla(); });
qs('#exportar').addEventListener('click', exportar); qs('#paleta-abrir').addEventListener('click', abrirPaleta);
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrirPaleta(); } });
document.addEventListener('click', e => { const b = e.target.closest('#pagina-anterior, #pagina-siguiente'); if (!b) return; estado.pagina += b.id === 'pagina-siguiente' ? 1 : -1; guardar(); pintarTabla(); });
addEventListener('resize', pintarGrafico);
pintarKpis(); pintarTabla(); pintarActividad(); pintarGrafico();
`;

const CSS = `
.panel { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 22px; padding: 26px 0 50px; }
.panel__lateral { position: sticky; top: 88px; align-self: start; display: grid; gap: 5px; }
.panel__enlace { padding: 9px 12px; border-radius: 9px; color: var(--suave); text-decoration: none; font-weight: 650; }
.panel__enlace.activo, .panel__enlace:hover { background: var(--superficie); color: var(--texto); box-shadow: var(--sombra); }
.panel__nota { margin-top: 14px; color: var(--suave); font-size: 12px; padding: 12px; border: 1px dashed var(--borde); border-radius: 10px; }
.panel__principal { display: grid; gap: 18px; min-width: 0; }
.panel__cabecera { display: flex; justify-content: space-between; gap: 18px; align-items: flex-start; flex-wrap: wrap; }
.panel__cabecera h1 { margin: 2px 0 4px; font-size: clamp(28px, 4vw, 40px); letter-spacing: -.03em; }
.sobre { margin: 0; text-transform: uppercase; letter-spacing: .16em; font-size: 11px; font-weight: 800; color: var(--acento); }
.suave { color: var(--suave); margin: 0; }
.chico { font-size: 12px; }
.kpi__rotulo { margin: 0 0 6px; color: var(--suave); font-size: 13px; }
.kpi__valor { margin: 0 0 8px; font-size: clamp(25px, 3vw, 33px); font-weight: 850; letter-spacing: -.03em; }
.grilla--panel { grid-template-columns: minmax(0, 1.45fr) minmax(260px, .55fr); }
#grafico { width: 100%; height: 250px; margin-top: 12px; }
.filtros { display: grid; grid-template-columns: minmax(180px, 1fr) 170px 160px; gap: 12px; margin: 16px 0; }
.barra-salud { width: 84px; height: 6px; background: var(--superficie-2); border-radius: 99px; margin-top: 6px; overflow: hidden; }
.barra-salud__relleno { display: block; height: 100%; width: calc(var(--v, 50) * 1%); background: var(--acento); }
.barra-salud__relleno[data-valor] { width: 50%; }
.linea-tiempo { list-style: none; padding: 0; margin: 14px 0 0; display: grid; gap: 13px; }
.linea-tiempo li { display: grid; grid-template-columns: 48px 1fr; gap: 10px; border-left: 2px solid var(--borde); padding-left: 12px; }
.linea-tiempo time { color: var(--suave); font-variant-numeric: tabular-nums; font-size: 12px; }
.linea-tiempo strong { display: block; font-size: 14px; }
.linea-tiempo .etiqueta { margin-top: 4px; }
.paginacion { margin-top: 12px; }
.detalle { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; margin: 18px 0; }
.detalle dt { color: var(--suave); font-size: 12px; }
.detalle dd { margin: 0; font-weight: 700; }
.paleta__lista { display: grid; gap: 4px; margin-top: 12px; }
.paleta__item { text-align: left; border: 1px solid transparent; background: transparent; color: var(--texto); padding: 9px 10px; border-radius: 8px; }
.paleta__item:hover, .paleta__item:focus { background: var(--superficie-2); border-color: var(--borde); }
@media (max-width: 900px) { .panel { grid-template-columns: 1fr; } .panel__lateral { position: static; display: flex; flex-wrap: wrap; } .panel__nota { display: none; } .grilla--panel { grid-template-columns: 1fr; } }
@media (max-width: 640px) { .filtros { grid-template-columns: 1fr; } }
`;

const CUERPO = `<header class="barra"><div class="contenedor barra__fila"><a class="marca" href="#"><span class="marca__icono">C</span><span>Cuadro</span></a><nav class="nav" aria-label="Principal"><a href="#resumen">Resumen</a><a href="#cuentas">Cuentas</a><a href="#actividad">Actividad</a><button data-tema-boton type="button">Tema oscuro</button></nav></div></header><main id="contenido" class="contenedor"><div id="raiz"></div></main><footer class="contenedor pie"><span>Plantilla R14 · Datos de demostración</span><span>Hecha para CerebroNico</span></footer>`;

export function construirWebSaas(titulo = 'Cuadro · Panel de cuentas'): ArchivoR14[] {
  return [
    { ruta: 'index.html', contenido: documentoR14({ titulo, cuerpo: CUERPO }) },
    { ruta: 'src/comun.js', contenido: JS_WEB_COMUN_R14 },
    { ruta: 'src/datos.js', contenido: DATOS },
    { ruta: 'src/app.js', contenido: APP },
    { ruta: 'src/estilos.css', contenido: CSS_WEB_BASE_R14 + CSS },
    { ruta: 'LEEME.md', contenido: '# Panel SaaS R14\n\nIncluye KPIs calculados, gráfico en canvas, tabla con búsqueda/orden/paginación, detalle en diálogo, paleta de acciones (Ctrl+K), exportación CSV y tema persistente.\n\nLos datos son de demostración y están en `src/datos.js`. No hay backend ni autenticación: conectá una API real antes de usar datos de producción.\n' }
  ];
}
