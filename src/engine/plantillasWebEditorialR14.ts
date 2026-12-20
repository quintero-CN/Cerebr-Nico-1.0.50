import { CSS_WEB_BASE_R14, JS_WEB_COMUN_R14, documentoR14, type ArchivoR14 } from './plantillasWebComunesR14';

const DATOS = `export const ARTICULOS = [
  { id: 'ciudad-cercana', titulo: 'La ciudad que se puede caminar', resumen: 'Una guía para leer veredas, sombras y tiempos en los barrios que ya existen.', autor: 'Marta Iriarte', fecha: '2026-12-14', minutos: 7, etiqueta: 'Ciudad', destacado: true, cuerpo: ['Caminar no es solo desplazarse. Es una forma de medir la distancia entre lo que una ciudad promete y lo que ofrece.', 'Las veredas anchas, la sombra y los cruces cortos cambian la experiencia más que un gran monumento. La cercanía se diseña con detalles pequeños y repetidos.', 'Este artículo propone tres recorridos de prueba: uno de sombra, uno de cruces y uno de servicios cotidianos. No reemplazan un estudio urbano, pero ayudan a mirar con más atención.'] },
  { id: 'oficio-lento', titulo: 'El oficio de hacer pocas cosas bien', resumen: 'Tres talleres cuentan cómo organizan el tiempo cuando el resultado no se mide en cantidad.', autor: 'Julián Prado', fecha: '2026-12-11', minutos: 6, etiqueta: 'Oficios', destacado: false, cuerpo: ['En un taller pequeño, la producción no se acelera sin consecuencias. Cada pieza pide una pausa distinta.', 'La planificación aparece en cuadernos, no en tableros sofisticados. Lo importante es registrar qué se hizo, con qué material y cuánto tardó.', 'La calidad no es un adjetivo: es una serie de decisiones repetibles que se pueden explicar a otra persona.'] },
  { id: 'mapa-agua', titulo: 'Un mapa para el agua que falta', resumen: 'Cómo se documentan pozos, reservas y consumos sin inventar cifras.', autor: 'Elena Ríos', fecha: '2026-12-08', minutos: 9, etiqueta: 'Territorio', destacado: false, cuerpo: ['Un mapa de agua útil distingue una fuente verificada de una estimación. La diferencia parece obvia, pero se pierde en la urgencia.', 'El registro debe incluir fecha, método de medición y responsable. Sin esos datos, el mapa se vuelve una ilustración.', 'La transparencia no resuelve la escasez, pero evita decisiones basadas en números que nadie puede rastrear.'] },
  { id: 'pantalla-comun', titulo: 'La pantalla como plaza', resumen: 'Notas sobre comunidades digitales pequeñas, moderación y cuidado.', autor: 'Nicolás Vera', fecha: '2026-12-05', minutos: 5, etiqueta: 'Tecnología', destacado: false, cuerpo: ['Una comunidad pequeña no es automáticamente sana. La escala ayuda, pero las reglas y el cuidado hacen el trabajo.', 'Moderar es una tarea visible y agotadora. Un buen diseño deja registro de las decisiones y permite apelar.', 'La plaza digital no necesita más funciones. Necesita menos ruido y mejores bordes.'] },
  { id: 'cocina-barra', titulo: 'Cocina de barra: el menú que cambia', resumen: 'La carta corta como método de trabajo, no como moda.', autor: 'Sofía Paz', fecha: '2026-12-02', minutos: 4, etiqueta: 'Cocina', destacado: false, cuerpo: ['Una carta corta obliga a elegir. También reduce el desperdicio y permite explicar cada plato.', 'El menú cambia cuando cambia el insumo, no cuando cambia la tendencia. Esa diferencia se nota en el sabor y en el precio.', 'La cocina de barra es una conversación: el comensal ve el trabajo y el cocinero recibe la respuesta en el momento.'] },
  { id: 'archivo-vivo', titulo: 'El archivo como práctica viva', resumen: 'Guardar no alcanza: un archivo se cuida cuando se consulta y se describe.', autor: 'Diego Alonso', fecha: '2026-11-29', minutos: 8, etiqueta: 'Cultura', destacado: false, cuerpo: ['Un archivo sin descripción es una caja cerrada. La metadata es el mapa que permite volver.', 'Digitalizar no es preservar por sí solo. Los formatos cambian y los soportes fallan; la migración es parte del trabajo.', 'La mejor señal de un archivo vivo es que alguien lo usa para hacer una pregunta nueva.'] }
];
`;

const APP = `import { ARTICULOS } from './datos.js';
import { qs, el, fecha, almacen, toast, conectarTema } from './comun.js';

conectarTema();
const CLAVE = 'cn-editorial-r14';
const estado = Object.assign({ etiqueta: 'Todas', busqueda: '', guardados: [] }, almacen.leer(CLAVE, {}));
const raiz = qs('#raiz'); const progreso = qs('#progreso');
const guardar = () => almacen.guardar(CLAVE, estado);
const etiquetas = ['Todas', ...new Set(ARTICULOS.map(a => a.etiqueta))];
const filtrados = () => ARTICULOS.filter(a => (estado.etiqueta === 'Todas' || a.etiqueta === estado.etiqueta) && (!estado.busqueda || (a.titulo + ' ' + a.resumen + ' ' + a.autor).toLowerCase().includes(estado.busqueda.toLowerCase())));
const porId = (id) => ARTICULOS.find(a => a.id === id);

function cabeceraEditorial() { return el('section', { clase: 'editorial-hero' }, el('div', {}, el('p', { clase: 'sobre', texto: 'CUADERNO ABIERTO' }), el('h1', { texto: 'Ideas para mirar dos veces.' }), el('p', { texto: 'Ensayo, oficio y territorio. Una revista de demostración con navegación por hash, búsqueda y lectura sin distracciones.' })), el('div', { clase: 'editorial-hero__nota' }, el('strong', { texto: '6 artículos' }), el('span', { texto: 'Textos completos en el proyecto, no enlaces externos.' }))); }
function tarjeta(a, destacado = false) {
  const c = el('article', { clase: 'articulo' + (destacado ? ' articulo--destacado' : '') });
  const cuerpo = el('div', { clase: 'articulo__cuerpo' });
  cuerpo.append(el('div', { clase: 'fila' }, el('span', { clase: 'etiqueta', texto: a.etiqueta }), el('span', { clase: 'suave chico', texto: a.minutos + ' min de lectura' })));
  cuerpo.append(el('h2', {}, el('a', { href: '#/articulo/' + a.id, texto: a.titulo }))); cuerpo.append(el('p', { clase: 'suave', texto: a.resumen }));
  cuerpo.append(el('div', { clase: 'fila fila--entre articulo__pie' }, el('span', { clase: 'chico', texto: a.autor + ' · ' + fecha(a.fecha) }), el('button', { clase: 'boton boton--chico', texto: estado.guardados.includes(a.id) ? 'Guardado' : 'Guardar', 'data-guardar': a.id, 'aria-pressed': estado.guardados.includes(a.id) }))); c.append(cuerpo); return c;
}
function pintarHome() {
  progreso.hidden = true; raiz.innerHTML = ''; raiz.append(cabeceraEditorial());
  const barra = el('section', { clase: 'editorial-barra' }); const buscar = el('input', { type: 'search', placeholder: 'Buscar por título, autor o tema', 'aria-label': 'Buscar artículos', value: estado.busqueda });
  const sel = el('select', { 'aria-label': 'Filtrar por etiqueta' }); for (const e of etiquetas) sel.append(el('option', { value: e, texto: e })); sel.value = estado.etiqueta;
  barra.append(el('div', { clase: 'campo' }, el('label', { texto: 'Buscar' }), buscar), el('div', { clase: 'campo' }, el('label', { texto: 'Etiqueta' }), sel), el('button', { clase: 'boton', id: 'quitar-filtros', texto: 'Limpiar filtros' })); raiz.append(barra);
  buscar.addEventListener('input', () => { estado.busqueda = buscar.value; guardar(); pintarLista(); }); sel.addEventListener('change', () => { estado.etiqueta = sel.value; guardar(); pintarLista(); }); qs('#quitar-filtros').addEventListener('click', () => { estado.busqueda = ''; estado.etiqueta = 'Todas'; guardar(); pintarHome(); });
  const lista = el('section', { clase: 'editorial-lista', id: 'lista' }); raiz.append(lista); pintarLista();
}
function pintarLista() {
  const lista = qs('#lista'); if (!lista) return; lista.innerHTML = ''; const arts = filtrados();
  if (!arts.length) { lista.append(el('div', { clase: 'vacio', texto: 'No hay artículos con esos filtros.' })); return; }
  const dest = arts.find(a => a.destacado); if (dest && estado.etiqueta === 'Todas' && !estado.busqueda) lista.append(tarjeta(dest, true));
  const resto = el('div', { clase: 'grilla grilla--3' }); for (const a of arts.filter(a => a !== dest || estado.etiqueta !== 'Todas' || estado.busqueda)) resto.append(tarjeta(a)); lista.append(resto);
  lista.querySelectorAll('[data-guardar]').forEach(b => b.addEventListener('click', () => { const id = b.dataset.guardar; if (estado.guardados.includes(id)) estado.guardados = estado.guardados.filter(x => x !== id); else estado.guardados.push(id); guardar(); b.textContent = estado.guardados.includes(id) ? 'Guardado' : 'Guardar'; b.setAttribute('aria-pressed', String(estado.guardados.includes(id))); toast(estado.guardados.includes(id) ? 'Artículo guardado.' : 'Artículo quitado.'); }));
}
function pintarArticulo(id) {
  const a = porId(id); if (!a) { location.hash = '#/'; return; }
  progreso.hidden = false; raiz.innerHTML = ''; const art = el('article', { clase: 'lectura' });
  const volver = el('a', { href: '#/', clase: 'boton', texto: '← Volver' }); art.append(volver);
  art.append(el('div', { clase: 'fila' }, el('span', { clase: 'etiqueta', texto: a.etiqueta }), el('span', { clase: 'suave chico', texto: a.minutos + ' min' })));
  art.append(el('h1', { texto: a.titulo }), el('p', { clase: 'lectura__resumen', texto: a.resumen }), el('p', { clase: 'suave chico', texto: 'Por ' + a.autor + ' · ' + fecha(a.fecha) }));
  const acciones = el('div', { clase: 'fila' }, el('button', { clase: 'boton', texto: estado.guardados.includes(a.id) ? 'Guardado' : 'Guardar', id: 'guardar-lectura', 'aria-pressed': estado.guardados.includes(a.id) }), el('button', { clase: 'boton', texto: 'Copiar enlace', id: 'copiar' })); art.append(acciones);
  const cuerpo = el('div', { clase: 'lectura__cuerpo' }); for (const p of a.cuerpo) cuerpo.append(el('p', { texto: p })); art.append(cuerpo);
  const rel = ARTICULOS.filter(x => x.id !== a.id).slice(0, 3); const relBox = el('aside', { clase: 'relacionados' }); relBox.append(el('h2', { texto: 'Seguir leyendo' })); for (const r of rel) relBox.append(el('a', { href: '#/articulo/' + r.id }, el('strong', { texto: r.titulo }), el('span', { clase: 'suave chico', texto: r.etiqueta }))); art.append(relBox);
  raiz.append(art);
  qs('#guardar-lectura').addEventListener('click', () => { if (estado.guardados.includes(a.id)) estado.guardados = estado.guardados.filter(x => x !== a.id); else estado.guardados.push(a.id); guardar(); qs('#guardar-lectura').textContent = estado.guardados.includes(a.id) ? 'Guardado' : 'Guardar'; qs('#guardar-lectura').setAttribute('aria-pressed', String(estado.guardados.includes(a.id))); toast('Preferencia guardada.'); });
  qs('#copiar').addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.href); toast('Enlace copiado.'); } catch { toast('No se pudo copiar el enlace.', 'error'); } });
  actualizarProgreso(); scrollTo({ top: 0 });
}
function actualizarProgreso() { const max = document.documentElement.scrollHeight - innerHeight; progreso.style.width = max > 0 ? Math.min(100, (scrollY / max) * 100) + '%' : '0%'; }
function enrutar() { const m = location.hash.match(/^#[/]articulo[/]([a-z0-9-]+)/); if (m) pintarArticulo(m[1]); else pintarHome(); }
addEventListener('hashchange', enrutar); addEventListener('scroll', actualizarProgreso, { passive: true });
enrutar();
`;

const CSS = `
#progreso { position: fixed; left: 0; top: 0; height: 3px; background: var(--acento); z-index: 50; width: 0; }
.editorial-hero { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(220px, .5fr); gap: 24px; align-items: end; padding: 54px 0 34px; border-bottom: 1px solid var(--borde); }
.editorial-hero h1 { font-size: clamp(40px, 7vw, 84px); line-height: .92; letter-spacing: -.06em; margin: 8px 0 16px; max-width: 860px; }
.editorial-hero p { color: var(--suave); max-width: 620px; font-size: 18px; }
.editorial-hero__nota { justify-self: end; display: grid; gap: 6px; border-left: 3px solid var(--acento); padding-left: 16px; color: var(--suave); }
.editorial-hero__nota strong { color: var(--texto); font-size: 22px; }
.editorial-barra { display: grid; grid-template-columns: minmax(220px, 1fr) 190px auto; gap: 12px; align-items: end; padding: 22px 0; }
.editorial-lista { padding-bottom: 60px; }
.articulo { background: var(--superficie); border: 1px solid var(--borde); border-radius: var(--radio); box-shadow: var(--sombra); overflow: hidden; }
.articulo--destacado { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, .9fr); margin-bottom: 24px; background: linear-gradient(120deg, var(--superficie) 55%, var(--acento-2)); }
.articulo--destacado .articulo__cuerpo { padding: 34px; align-content: center; }
.articulo--destacado h2 { font-size: clamp(26px, 3.4vw, 42px); }
.articulo__cuerpo { padding: 18px; display: grid; gap: 10px; align-content: start; }
.articulo h2 { margin: 0; font-size: 21px; line-height: 1.2; letter-spacing: -.02em; }
.articulo h2 a { color: var(--texto); text-decoration: none; }
.articulo h2 a:hover { text-decoration: underline; }
.articulo p { margin: 0; }
.articulo__pie { border-top: 1px solid var(--borde); padding-top: 10px; margin-top: 4px; }
.lectura { max-width: 760px; margin: 0 auto; padding: 36px 0 60px; }
.lectura h1 { font-size: clamp(36px, 6vw, 64px); line-height: .98; letter-spacing: -.05em; margin: 16px 0; }
.lectura__resumen { font-size: 20px; color: var(--suave); }
.lectura__cuerpo { margin-top: 28px; font-size: 18px; line-height: 1.8; }
.lectura__cuerpo p:first-child::first-letter { float: left; font-size: 64px; line-height: .8; padding: 8px 10px 0 0; font-weight: 800; color: var(--acento); }
.relacionados { margin-top: 42px; border-top: 1px solid var(--borde); padding-top: 18px; display: grid; gap: 10px; }
.relacionados a { display: grid; gap: 3px; text-decoration: none; color: var(--texto); padding: 9px 0; border-bottom: 1px solid var(--borde); }
@media (max-width: 820px) { .editorial-hero { grid-template-columns: 1fr; } .editorial-hero__nota { justify-self: start; } .articulo--destacado { grid-template-columns: 1fr; } .editorial-barra { grid-template-columns: 1fr; } }
`;

const CUERPO = `<div id="progreso" aria-hidden="true"></div><header class="barra"><div class="contenedor barra__fila"><a class="marca" href="#/"><span class="marca__icono">A</span><span>Archivo Vivo</span></a><nav class="nav" aria-label="Principal"><a href="#/">Portada</a><a href="#/">Artículos</a><button data-tema-boton type="button">Tema oscuro</button></nav></div></header><main id="contenido" class="contenedor"><div id="raiz"></div></main><footer class="contenedor pie"><span>Plantilla R14 · Revista de demostración</span><span>Textos propios en datos.js</span></footer>`;

export function construirWebEditorial(titulo = 'Archivo Vivo · Revista'): ArchivoR14[] {
  return [
    { ruta: 'index.html', contenido: documentoR14({ titulo, cuerpo: CUERPO }) },
    { ruta: 'src/comun.js', contenido: JS_WEB_COMUN_R14 },
    { ruta: 'src/datos.js', contenido: DATOS },
    { ruta: 'src/app.js', contenido: APP },
    { ruta: 'src/estilos.css', contenido: CSS_WEB_BASE_R14 + CSS },
    { ruta: 'LEEME.md', contenido: '# Revista R14\n\nIncluye portada editorial, filtros, búsqueda, rutas por hash, artículo completo, progreso de lectura, guardados persistentes y enlace copiable. Los textos son de demostración y viven en `src/datos.js`.\n' }
  ];
}
