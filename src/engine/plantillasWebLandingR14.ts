import { CSS_WEB_BASE_R14, JS_WEB_COMUN_R14, documentoR14, type ArchivoR14 } from './plantillasWebComunesR14';

const DATOS = `export const CARACTERISTICAS = [
  { icono: '01', titulo: 'Una base que se entiende', texto: 'Estructura semántica, estilos con tokens y módulos separados. Sin capas mágicas ni dependencias externas.' },
  { icono: '02', titulo: 'Accesible desde el inicio', texto: 'Foco visible, etiquetas reales, diálogos con trampa de foco y respeto por movimiento reducido.' },
  { icono: '03', titulo: 'Rápida de adaptar', texto: 'Contenido en datos, componentes reutilizables y nombres claros. Cambiá el texto sin tocar la lógica.' },
  { icono: '04', titulo: 'Lista para medir', texto: 'Estados vacíos, validación y mensajes explícitos. Los indicadores se calculan; no se inventan.' }
];
export const PLANES = [
  { id: 'base', nombre: 'Base', mensual: 19, anual: 190, resumen: 'Para una landing o un panel pequeño.', incluye: ['1 proyecto', 'Componentes base', 'Soporte por correo'] },
  { id: 'equipo', nombre: 'Equipo', mensual: 49, anual: 490, resumen: 'Para equipos que iteran todas las semanas.', incluye: ['5 proyectos', 'Plantillas complejas', 'Revisión de accesibilidad'], destacado: true },
  { id: 'estudio', nombre: 'Estudio', mensual: 99, anual: 990, resumen: 'Para agencias con varios clientes.', incluye: ['Proyectos ilimitados', 'Guía de marca', 'Sesión mensual'] }
];
export const PREGUNTAS = [
  { p: '¿Esto es una plantilla o un producto terminado?', r: 'Es una base compleja y editable. Incluye flujos reales, pero no es un SaaS terminado ni incluye backend.' },
  { p: '¿Puedo cambiar los colores y las tipografías?', r: 'Sí. Los colores viven en variables CSS y las tipografías usan la pila del sistema. No hay fuentes remotas.' },
  { p: '¿Los datos son reales?', r: 'No. Los textos y cifras son de demostración. Reemplazalos por datos verificados antes de publicar.' },
  { p: '¿Funciona sin JavaScript?', r: 'El contenido principal se lee, pero los filtros, el carrito y los formularios necesitan JavaScript. No se promete una degradación completa.' }
];
export const TESTIMONIOS = [
  { texto: 'La estructura nos ahorró la discusión de dónde va cada cosa. Pudimos empezar por el contenido.', autor: 'Lucía F.', rol: 'Diseñadora de producto' },
  { texto: 'Los estados vacíos y los errores están resueltos. Eso es lo que normalmente falta en una plantilla.', autor: 'Mateo R.', rol: 'Desarrollador frontend' },
  { texto: 'No promete milagros: dice qué incluye y qué falta. Prefiero eso a una demo que se rompe al cambiar un dato.', autor: 'Ana G.', rol: 'Fundadora de estudio' }
];
`;

const APP = `import { CARACTERISTICAS, PLANES, PREGUNTAS, TESTIMONIOS } from './datos.js';
import { qs, el, dinero, toast, conectarTema } from './comun.js';

conectarTema();
const raiz = qs('#raiz'); const nav = qs('#nav-principal'); const menu = qs('#menu-movil');
const estado = { anual: false, testimonio: 0 };
menu.addEventListener('click', () => { const abierto = nav.classList.toggle('abierto'); menu.setAttribute('aria-expanded', String(abierto)); });
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { nav.classList.remove('abierto'); menu.setAttribute('aria-expanded', 'false'); }));

const hero = el('section', { clase: 'landing-hero' }); hero.append(el('div', {}, el('p', { clase: 'sobre', texto: 'CEREBRONICO · PLANTILLA R14' }), el('h1', { texto: 'Una web que explica, no que grita.' }), el('p', { clase: 'landing-hero__bajada', texto: 'Landing de producto con navegación real, precios, preguntas frecuentes, testimonios y formulario validado. Todo local y sin dependencias externas.' }), el('div', { clase: 'fila' }, el('a', { clase: 'boton boton--principal', href: '#contacto', texto: 'Probar el formulario' }), el('a', { clase: 'boton', href: '#planes', texto: 'Ver planes' }))), el('div', { clase: 'landing-hero__panel' }, el('div', { clase: 'mock' }, el('div', { clase: 'mock__barra' }, el('span'), el('span'), el('span')), el('div', { clase: 'mock__cuerpo' }, el('div', { clase: 'mock__linea mock__linea--ancha' }), el('div', { clase: 'mock__linea' }), el('div', { clase: 'mock__grilla' }, el('div'), el('div'), el('div'))))));
raiz.append(hero);
const features = el('section', { clase: 'seccion', id: 'caracteristicas' }); features.append(el('p', { clase: 'sobre', texto: 'LO QUE INCLUYE' }), el('h2', { texto: 'Menos adornos. Más decisiones explícitas.' }), el('div', { clase: 'grilla grilla--4' }, ...CARACTERISTICAS.map(c => el('article', { clase: 'tarjeta feature' }, el('div', { clase: 'tarjeta__cuerpo' }, el('span', { clase: 'feature__num', texto: c.icono }), el('h3', { texto: c.titulo }), el('p', { clase: 'suave', texto: c.texto })))))); raiz.append(features);
const planesSec = el('section', { clase: 'seccion', id: 'planes' }); const cab = el('div', { clase: 'fila fila--entre' }, el('div', {}, el('p', { clase: 'sobre', texto: 'PRECIOS DE DEMOSTRACIÓN' }), el('h2', { texto: 'Elegí un punto de partida.' }), el('p', { clase: 'suave', texto: 'Los importes son de ejemplo. No hay cobro ni suscripción.' })), el('div', { clase: 'toggle', role: 'group', 'aria-label': 'Periodicidad de precios' }, el('button', { clase: 'toggle__opcion activo', texto: 'Mensual', 'data-periodo': 'mensual' }), el('button', { clase: 'toggle__opcion', texto: 'Anual · 2 meses gratis', 'data-periodo': 'anual' }))); planesSec.append(cab); const grillaPlanes = el('div', { clase: 'grilla grilla--3 planes' }); planesSec.append(grillaPlanes); raiz.append(planesSec);
function pintarPlanes() { grillaPlanes.innerHTML = ''; for (const p of PLANES) { const precio = estado.anual ? p.anual : p.mensual; const c = el('article', { clase: 'tarjeta plan' + (p.destacado ? ' plan--destacado' : '') }); const b = el('div', { clase: 'tarjeta__cuerpo' }); b.append(el('div', { clase: 'fila fila--entre' }, el('h3', { texto: p.nombre }), p.destacado ? el('span', { clase: 'etiqueta etiqueta--ok', texto: 'Recomendado' }) : null), el('p', { clase: 'suave', texto: p.resumen }), el('p', { clase: 'plan__precio' }, el('strong', { texto: dinero(precio) }), el('span', { texto: estado.anual ? ' / año' : ' / mes' }))); const ul = el('ul', { clase: 'lista-check' }); for (const i of p.incluye) ul.append(el('li', { texto: i })); b.append(ul, el('a', { clase: 'boton ' + (p.destacado ? 'boton--principal' : ''), href: '#contacto', texto: 'Empezar' })); c.append(b); grillaPlanes.append(c); } }
pintarPlanes();
document.querySelectorAll('[data-periodo]').forEach(b => b.addEventListener('click', () => { estado.anual = b.dataset.periodo === 'anual'; document.querySelectorAll('[data-periodo]').forEach(x => x.classList.toggle('activo', x === b)); pintarPlanes(); }));
const faq = el('section', { clase: 'seccion', id: 'preguntas' }); faq.append(el('p', { clase: 'sobre', texto: 'PREGUNTAS FRECUENTES' }), el('h2', { texto: 'Lo que conviene saber antes de empezar.' })); const faqLista = el('div', { clase: 'faq' }); for (const q of PREGUNTAS) { const d = el('details'); d.append(el('summary', { texto: q.p }), el('p', { texto: q.r })); faqLista.append(d); } faq.append(faqLista); raiz.append(faq);
const testi = el('section', { clase: 'seccion', id: 'testimonios' });
const bloqueTesti = el('div', { clase: 'testimonio' });
const navegacionTesti = el('div', { clase: 'fila fila--entre' });
navegacionTesti.append(el('div', { id: 'testimonio-autor' }), el('div', { clase: 'fila' }, el('button', { clase: 'boton icono', id: 'testi-prev', 'aria-label': 'Testimonio anterior', texto: '←' }), el('span', { id: 'testi-indice', clase: 'suave chico' }), el('button', { clase: 'boton icono', id: 'testi-next', 'aria-label': 'Testimonio siguiente', texto: '→' })));
bloqueTesti.append(el('blockquote', { id: 'testimonio-texto' }), navegacionTesti);
testi.append(el('p', { clase: 'sobre', texto: 'TESTIMONIOS' }), bloqueTesti); raiz.append(testi);
function pintarTestimonio() { const t = TESTIMONIOS[estado.testimonio]; qs('#testimonio-texto').textContent = '“' + t.texto + '”'; qs('#testimonio-autor').innerHTML = ''; qs('#testimonio-autor').append(el('strong', { texto: t.autor }), el('div', { clase: 'suave chico', texto: t.rol })); qs('#testi-indice').textContent = (estado.testimonio + 1) + ' / ' + TESTIMONIOS.length; }
qs('#testi-prev').addEventListener('click', () => { estado.testimonio = (estado.testimonio - 1 + TESTIMONIOS.length) % TESTIMONIOS.length; pintarTestimonio(); }); qs('#testi-next').addEventListener('click', () => { estado.testimonio = (estado.testimonio + 1) % TESTIMONIOS.length; pintarTestimonio(); }); pintarTestimonio();
const contacto = el('section', { clase: 'seccion contacto', id: 'contacto' }); contacto.append(el('div', {}, el('p', { clase: 'sobre', texto: 'HABLEMOS' }), el('h2', { texto: 'Contanos qué querés construir.' }), el('p', { clase: 'suave', texto: 'El formulario valida en el navegador y muestra un acuse local. No envía correos ni guarda datos en un servidor.' })));
const form = el('form', { clase: 'tarjeta formulario', novalidate: true }); const nombre = el('input', { name: 'nombre', type: 'text', autocomplete: 'name' }); const correo = el('input', { name: 'correo', type: 'email', autocomplete: 'email' }); const mensaje = el('textarea', { name: 'mensaje' }); const errN = el('span', { clase: 'error' }); const errC = el('span', { clase: 'error' }); const errM = el('span', { clase: 'error' }); const exito = el('p', { clase: 'exito', role: 'status' });
form.append(el('div', { clase: 'campo' }, el('label', { for: 'nombre', texto: 'Nombre' }), nombre, errN), el('div', { clase: 'campo' }, el('label', { for: 'correo', texto: 'Correo' }), correo, errC), el('div', { clase: 'campo' }, el('label', { for: 'mensaje', texto: 'Mensaje' }), mensaje, errM), el('button', { clase: 'boton boton--principal', type: 'submit', texto: 'Enviar consulta' }), exito); contacto.append(form); raiz.append(contacto);
form.addEventListener('submit', e => { e.preventDefault(); let ok = true; for (const [input, error, test] of [[nombre, errN, () => nombre.value.trim().length >= 2], [correo, errC, () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.value.trim())], [mensaje, errM, () => mensaje.value.trim().length >= 10]]) { const valido = test(); error.textContent = valido ? '' : 'Revisá este campo.'; if (!valido) ok = false; } if (!ok) return; exito.textContent = 'Gracias, ' + nombre.value.trim() + '. La consulta quedó registrada solo en esta demostración.'; form.reset(); toast('Formulario validado localmente.'); });
const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entradas => entradas.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } }), { threshold: .12 }) : null;
document.querySelectorAll('.seccion').forEach(s => { s.classList.add('revelar'); if (observer) observer.observe(s); else s.classList.add('visible'); });
`;

const CSS = `
.landing-hero { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(300px, .85fr); gap: 40px; align-items: center; padding: 64px 0 54px; }
.landing-hero h1 { font-size: clamp(44px, 7.4vw, 92px); line-height: .9; letter-spacing: -.065em; margin: 10px 0 18px; max-width: 820px; }
.landing-hero__bajada { color: var(--suave); font-size: 19px; max-width: 620px; }
.landing-hero__panel { min-height: 340px; border-radius: 24px; background: linear-gradient(145deg, var(--acento-2), var(--superficie)); border: 1px solid var(--borde); padding: 18px; display: grid; align-items: center; box-shadow: var(--sombra); }
.mock { background: var(--superficie); border: 1px solid var(--borde); border-radius: 14px; overflow: hidden; box-shadow: 0 24px 50px rgba(0,0,0,.14); transform: rotate(2deg); }
.mock__barra { display: flex; gap: 5px; padding: 10px; background: var(--superficie-2); }
#menu-movil { display: none; }
.mock__barra span { width: 8px; height: 8px; border-radius: 50%; background: var(--borde); }
.mock__cuerpo { padding: 18px; display: grid; gap: 9px; }
.mock__linea { height: 9px; border-radius: 9px; background: var(--superficie-2); width: 70%; }
.mock__linea--ancha { width: 90%; height: 14px; background: var(--acento); opacity: .8; }
.mock__grilla { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 10px; }
.mock__grilla div { height: 90px; border-radius: 8px; background: var(--superficie-2); }
.seccion { padding: 54px 0; border-top: 1px solid var(--borde); }
.seccion h2 { font-size: clamp(28px, 4vw, 46px); letter-spacing: -.04em; line-height: 1.05; margin: 6px 0 18px; max-width: 780px; }
.feature h3 { margin: 8px 0 6px; }
.feature__num { display: inline-grid; place-items: center; width: 34px; height: 34px; border-radius: 9px; background: var(--acento-2); color: var(--acento); font-weight: 800; font-size: 12px; }
.planes { margin-top: 22px; align-items: stretch; }
.plan { display: flex; }
.plan .tarjeta__cuerpo { display: flex; flex-direction: column; gap: 12px; width: 100%; }
.plan--destacado { border-color: var(--acento); box-shadow: 0 18px 40px color-mix(in srgb, var(--acento) 18%, transparent); }
.plan__precio { margin: 0; display: flex; align-items: baseline; gap: 6px; }
.plan__precio strong { font-size: 36px; letter-spacing: -.04em; }
.plan__precio span { color: var(--suave); }
.lista-check { list-style: none; padding: 0; margin: 0 0 auto; display: grid; gap: 7px; }
.lista-check li::before { content: '✓'; color: var(--acento); font-weight: 800; margin-right: 8px; }
.toggle { display: inline-flex; padding: 4px; background: var(--superficie-2); border-radius: 10px; gap: 3px; }
.toggle__opcion { border: 0; background: transparent; color: var(--suave); padding: 7px 10px; border-radius: 7px; font-size: 13px; }
.toggle__opcion.activo { background: var(--superficie); color: var(--texto); box-shadow: 0 2px 8px rgba(0,0,0,.08); font-weight: 700; }
.faq { display: grid; gap: 8px; max-width: 860px; }
.faq details { background: var(--superficie); border: 1px solid var(--borde); border-radius: 12px; padding: 14px 16px; }
.faq summary { cursor: pointer; font-weight: 700; }
.faq p { color: var(--suave); margin: 10px 0 0; }
.testimonio { max-width: 860px; background: var(--superficie); border-left: 4px solid var(--acento); border-radius: 0 var(--radio) var(--radio) 0; padding: 26px; }
.testimonio blockquote { margin: 0 0 18px; font-size: clamp(22px, 3vw, 32px); line-height: 1.3; letter-spacing: -.02em; }
.contacto { display: grid; grid-template-columns: minmax(0, .9fr) minmax(320px, 1.1fr); gap: 32px; align-items: start; }
.formulario { padding: 22px; display: grid; gap: 12px; }
.formulario .exito { color: var(--acento); font-weight: 650; margin: 0; }
.revelar { opacity: 0; transform: translateY(16px); transition: opacity .5s ease, transform .5s ease; }
.revelar.visible { opacity: 1; transform: none; }
@media (max-width: 820px) { .landing-hero, .contacto { grid-template-columns: 1fr; } .landing-hero__panel { min-height: 260px; } }
@media (max-width: 760px) { #menu-movil { display: inline-grid; } #nav-principal { display: none; } #nav-principal.abierto { display: flex; position: absolute; top: 58px; left: 16px; right: 16px; background: var(--superficie); border: 1px solid var(--borde); border-radius: 12px; padding: 10px; box-shadow: var(--sombra); } }
`;

const CUERPO = `<header class="barra"><div class="contenedor barra__fila"><a class="marca" href="#"><span class="marca__icono">L</span><span>Claro</span></a><button class="boton icono" id="menu-movil" aria-label="Abrir menú" aria-expanded="false" aria-controls="nav-principal">☰</button><nav class="nav" id="nav-principal" aria-label="Principal"><a href="#caracteristicas">Características</a><a href="#planes">Planes</a><a href="#preguntas">Preguntas</a><a href="#contacto">Contacto</a><button data-tema-boton type="button">Tema oscuro</button></nav></div></header><main id="contenido" class="contenedor"><div id="raiz"></div></main><footer class="contenedor pie"><span>Plantilla R14 · Landing de producto</span><span>Precios y testimonios de demostración</span></footer>`;

export function construirWebLanding(titulo = 'Claro · Landing de producto'): ArchivoR14[] {
  return [
    { ruta: 'index.html', contenido: documentoR14({ titulo, cuerpo: CUERPO }) },
    { ruta: 'src/comun.js', contenido: JS_WEB_COMUN_R14 },
    { ruta: 'src/datos.js', contenido: DATOS },
    { ruta: 'src/app.js', contenido: APP },
    { ruta: 'src/estilos.css', contenido: CSS_WEB_BASE_R14 + CSS },
    { ruta: 'LEEME.md', contenido: '# Landing R14\n\nIncluye hero, características, precios mensuales/anuales, preguntas frecuentes, carrusel manual de testimonios, formulario validado y revelado por scroll con respeto a movimiento reducido. Los precios y testimonios son de demostración.\n' }
  ];
}
