import { CSS_WEB_BASE_R14, JS_WEB_COMUN_R14, documentoR14, type ArchivoR14 } from './plantillasWebComunesR14';

const DATOS = `export const PRODUCTOS = [
  { id: 'P-01', nombre: 'Lámpara Atlas', categoria: 'Iluminación', precio: 89, stock: 12, rating: 4.7, etiqueta: 'Nuevo', color: 0 },
  { id: 'P-02', nombre: 'Silla Bruma', categoria: 'Mobiliario', precio: 240, stock: 5, rating: 4.5, etiqueta: '', color: 1 },
  { id: 'P-03', nombre: 'Mesa Ría', categoria: 'Mobiliario', precio: 420, stock: 0, rating: 4.8, etiqueta: 'Sin stock', color: 2 },
  { id: 'P-04', nombre: 'Jarrón Sal', categoria: 'Decoración', precio: 46, stock: 30, rating: 4.2, etiqueta: '', color: 3 },
  { id: 'P-05', nombre: 'Manta Sierra', categoria: 'Textiles', precio: 72, stock: 18, rating: 4.6, etiqueta: 'Hecho a mano', color: 4 },
  { id: 'P-06', nombre: 'Estante Línea', categoria: 'Mobiliario', precio: 180, stock: 7, rating: 4.4, etiqueta: '', color: 5 },
  { id: 'P-07', nombre: 'Taza Pico', categoria: 'Vajilla', precio: 18, stock: 40, rating: 4.3, etiqueta: '', color: 6 },
  { id: 'P-08', nombre: 'Bandeja Piedra', categoria: 'Vajilla', precio: 34, stock: 22, rating: 4.1, etiqueta: 'Nuevo', color: 7 }
];
`;

const APP = `import { PRODUCTOS } from './datos.js';
import { qs, el, dinero, almacen, toast, trampaFoco, conectarTema, descargar, csv } from './comun.js';

conectarTema();
const CLAVE = 'cn-tienda-r14';
const guardado = almacen.leer(CLAVE, { busqueda: '', categoria: 'Todas', orden: 'destacados', carrito: [] });
const estado = { busqueda: guardado.busqueda || '', categoria: guardado.categoria || 'Todas', orden: guardado.orden || 'destacados', carrito: Array.isArray(guardado.carrito) ? guardado.carrito.filter(i => PRODUCTOS.some(p => p.id === i.id) && Number(i.cantidad) > 0).map(i => ({ id: i.id, cantidad: Math.min(99, Number(i.cantidad)) })) : [] };
const raiz = qs('#raiz'); const contador = qs('#contador-carrito'); const totalCarrito = qs('#total-carrito');
const guardar = () => almacen.guardar(CLAVE, estado);
const productos = () => PRODUCTOS;
const categorias = ['Todas', ...new Set(PRODUCTOS.map(p => p.categoria))];
const filtrados = () => productos().filter(p => (estado.categoria === 'Todas' || p.categoria === estado.categoria) && (!estado.busqueda || (p.nombre + ' ' + p.categoria).toLowerCase().includes(estado.busqueda.toLowerCase()))).sort((a, b) => estado.orden === 'precio-asc' ? a.precio - b.precio : estado.orden === 'precio-desc' ? b.precio - a.precio : estado.orden === 'rating' ? b.rating - a.rating : a.id.localeCompare(b.id));
const subtotal = () => estado.carrito.reduce((n, i) => { const p = PRODUCTOS.find(x => x.id === i.id); return n + (p ? p.precio * i.cantidad : 0); }, 0);
const cantidadTotal = () => estado.carrito.reduce((n, i) => n + i.cantidad, 0);
const envio = () => subtotal() === 0 ? 0 : subtotal() >= 120 ? 0 : 9;
const impuestos = () => Math.round(subtotal() * 0.21 * 100) / 100;
const total = () => subtotal() + envio() + impuestos();

raiz.innerHTML = '';
const hero = el('section', { clase: 'tienda-hero' }); hero.append(el('div', {}, el('p', { clase: 'sobre', texto: 'COLECCIÓN 2026' }), el('h1', { texto: 'Objetos simples para espacios que se usan.' }), el('p', { texto: 'Catálogo de demostración con stock, filtros, carrito persistente y checkout validado. Sin pasarela de pago real.' })), el('div', { clase: 'sello', texto: 'Envío sin cargo desde ' + dinero(120) }));
const barra = el('section', { clase: 'tienda-barra' });
const buscar = el('input', { type: 'search', placeholder: 'Buscar producto o categoría', 'aria-label': 'Buscar producto' });
const selCat = el('select', { 'aria-label': 'Filtrar categoría' }); for (const c of categorias) selCat.append(el('option', { value: c, texto: c }));
const selOrden = el('select', { 'aria-label': 'Ordenar productos' }, el('option', { value: 'destacados', texto: 'Destacados' }), el('option', { value: 'precio-asc', texto: 'Menor precio' }), el('option', { value: 'precio-desc', texto: 'Mayor precio' }), el('option', { value: 'rating', texto: 'Mejor valorados' }));
barra.append(el('div', { clase: 'campo' }, el('label', { for: 'buscar', texto: 'Buscar' }), buscar), el('div', { clase: 'campo' }, el('label', { for: 'categoria', texto: 'Categoría' }), selCat), el('div', { clase: 'campo' }, el('label', { for: 'orden', texto: 'Orden' }), selOrden), el('button', { clase: 'boton', id: 'exportar', texto: 'Exportar catálogo' }));
const grilla = el('section', { clase: 'grilla grilla--4 catalogo', id: 'catalogo', 'aria-label': 'Productos' });
const vacio = el('div', { clase: 'vacio', hidden: true, texto: 'No hay productos con esos filtros.' });
raiz.append(hero, barra, grilla, vacio);

function pintar() {
  contador.textContent = String(cantidadTotal()); totalCarrito.textContent = dinero(total());
  grilla.innerHTML = ''; const lista = filtrados(); vacio.hidden = lista.length > 0;
  for (const p of lista) {
    const card = el('article', { clase: 'producto' });
    const media = el('div', { clase: 'producto__media media--' + p.color, role: 'img', 'aria-label': 'Vista ilustrada de ' + p.nombre }); media.append(el('span', { clase: 'producto__etiqueta', texto: p.etiqueta }));
    const cuerpo = el('div', { clase: 'producto__cuerpo' });
    cuerpo.append(el('p', { clase: 'suave chico', texto: p.categoria }), el('h2', { texto: p.nombre }), el('div', { clase: 'fila fila--entre' }, el('strong', { texto: dinero(p.precio) }), el('span', { clase: 'rating', texto: '★ ' + p.rating.toFixed(1) })));
    const boton = el('button', { clase: 'boton boton--principal boton--bloque', texto: p.stock ? 'Agregar al carrito' : 'Sin stock', disabled: !p.stock });
    boton.addEventListener('click', () => agregar(p.id)); cuerpo.append(boton); card.append(media, cuerpo); grilla.append(card);
  }
}
function agregar(id) {
  const p = PRODUCTOS.find(x => x.id === id); if (!p || !p.stock) return;
  const item = estado.carrito.find(i => i.id === id); if (item) item.cantidad = Math.min(p.stock, item.cantidad + 1); else estado.carrito.push({ id, cantidad: 1 });
  guardar(); pintar(); toast(p.nombre + ' agregado.');
}
function cambiar(id, delta) { const item = estado.carrito.find(i => i.id === id); if (!item) return; const p = PRODUCTOS.find(x => x.id === id); item.cantidad = Math.max(0, Math.min(p.stock, item.cantidad + delta)); if (item.cantidad === 0) estado.carrito = estado.carrito.filter(i => i.id !== id); guardar(); pintar(); abrirCarrito(); }

function abrirCarrito() {
  document.querySelectorAll('.dialogo-fondo').forEach(n => n.remove());
  const fondo = el('div', { clase: 'dialogo-fondo' }); const d = el('div', { clase: 'dialogo dialogo--carrito', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'carrito-titulo' });
  d.append(el('div', { clase: 'fila fila--entre' }, el('h2', { id: 'carrito-titulo', texto: 'Tu carrito' }), el('button', { clase: 'boton icono', 'aria-label': 'Cerrar carrito', texto: '×', id: 'cerrar-carrito' })));
  if (!estado.carrito.length) d.append(el('div', { clase: 'vacio', texto: 'El carrito está vacío. Agregá un producto para continuar.' }));
  for (const item of estado.carrito) {
    const p = PRODUCTOS.find(x => x.id === item.id); const fila = el('div', { clase: 'carrito-item' });
    fila.append(el('div', { clase: 'carrito-item__media media--' + p.color }), el('div', {}, el('strong', { texto: p.nombre }), el('div', { clase: 'suave chico', texto: dinero(p.precio) + ' c/u' })), el('div', { clase: 'fila' }, el('button', { clase: 'boton boton--chico', 'aria-label': 'Quitar uno de ' + p.nombre, texto: '−', 'data-menos': p.id }), el('span', { 'aria-live': 'polite', texto: String(item.cantidad) }), el('button', { clase: 'boton boton--chico', 'aria-label': 'Agregar uno de ' + p.nombre, texto: '+', 'data-mas': p.id })), el('strong', { texto: dinero(p.precio * item.cantidad) }));
    d.append(fila);
  }
  const resumen = el('dl', { clase: 'resumen' }); for (const [k, v] of [['Subtotal', dinero(subtotal())], ['Envío', envio() ? dinero(envio()) : 'Gratis'], ['IVA 21%', dinero(impuestos())], ['Total', dinero(total())]]) resumen.append(el('dt', { texto: k }), el('dd', { texto: v })); d.append(resumen);
  const acciones = el('div', { clase: 'fila' }, el('button', { clase: 'boton', texto: 'Seguir comprando', id: 'seguir' }), el('button', { clase: 'boton boton--principal', texto: 'Ir al checkout', id: 'checkout', disabled: !estado.carrito.length })); d.append(acciones); fondo.append(d); document.body.append(fondo); const limpiar = trampaFoco(d);
  const cerrar = () => { limpiar(); fondo.remove(); }; qs('#cerrar-carrito', d).addEventListener('click', cerrar); qs('#seguir', d).addEventListener('click', cerrar); qs('#checkout', d).addEventListener('click', () => { cerrar(); abrirCheckout(); });
  d.querySelectorAll('[data-mas], [data-menos]').forEach(b => b.addEventListener('click', () => cambiar(b.dataset.mas || b.dataset.menos, b.dataset.mas ? 1 : -1)));
  fondo.addEventListener('click', e => { if (e.target === fondo) cerrar(); }); d.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
}
function abrirCheckout() {
  const fondo = el('div', { clase: 'dialogo-fondo' }); const d = el('div', { clase: 'dialogo', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'checkout-titulo' });
  const form = el('form', { novalidate: true }); form.append(el('h2', { id: 'checkout-titulo', texto: 'Checkout de demostración' }), el('p', { clase: 'suave', texto: 'No se procesa ningún pago ni se envían datos. El pedido se guarda solo en este navegador.' }));
  const campos = []; for (const [name, label, type] of [['nombre', 'Nombre y apellido', 'text'], ['correo', 'Correo', 'email'], ['direccion', 'Dirección', 'text'], ['ciudad', 'Ciudad', 'text']]) { const input = el('input', { name, type, autocomplete: name === 'correo' ? 'email' : 'street-address' }); const error = el('span', { clase: 'error' }); const campo = el('div', { clase: 'campo' }, el('label', { for: name, texto: label }), input, error); form.append(campo); campos.push({ input, error, name }); }
  const errorGeneral = el('p', { clase: 'error', role: 'alert' }); const boton = el('button', { clase: 'boton boton--principal', type: 'submit', texto: 'Confirmar pedido' }); form.append(errorGeneral, el('div', { clase: 'fila' }, boton, el('button', { clase: 'boton', type: 'button', texto: 'Cancelar', id: 'cancelar-checkout' })));
  d.append(form); fondo.append(d); document.body.append(fondo); const limpiar = trampaFoco(d);
  const cerrar = () => { limpiar(); fondo.remove(); }; qs('#cancelar-checkout', d).addEventListener('click', cerrar); d.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); }); fondo.addEventListener('click', e => { if (e.target === fondo) cerrar(); });
  form.addEventListener('submit', e => { e.preventDefault(); let ok = true; errorGeneral.textContent = ''; for (const c of campos) { c.error.textContent = ''; const v = c.input.value.trim(); const valido = c.name === 'correo' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : v.length >= 2; if (!valido) { c.error.textContent = c.name === 'correo' ? 'Revisá el correo.' : 'Completá este campo.'; ok = false; } } if (!ok) return; const pedido = 'CN-' + Date.now().toString(36).toUpperCase(); const totalPedido = total(); almacen.guardar('cn-ultimo-pedido', { pedido, total: totalPedido, fecha: new Date().toISOString(), items: estado.carrito.length }); estado.carrito = []; guardar(); pintar(); cerrar(); const exito = el('div', { clase: 'dialogo-fondo' }); const caja = el('div', { clase: 'dialogo', role: 'dialog', 'aria-modal': 'true' }, el('h2', { texto: 'Pedido registrado' }), el('p', { texto: 'Número ' + pedido + '. Total ' + dinero(totalPedido) + '. Es una demostración local: no se cobró ni se envió nada.' }), el('button', { clase: 'boton boton--principal', texto: 'Cerrar', id: 'cerrar-exito' })); exito.append(caja); document.body.append(exito); const l2 = trampaFoco(caja); qs('#cerrar-exito', caja).addEventListener('click', () => { l2(); exito.remove(); }); });
}
function exportar() { descargar('catalogo-r14.csv', csv(filtrados(), [{ titulo: 'ID', clave: 'id' }, { titulo: 'Producto', clave: 'nombre' }, { titulo: 'Categoría', clave: 'categoria' }, { titulo: 'Precio', clave: 'precio' }, { titulo: 'Stock', clave: 'stock' }, { titulo: 'Valoración', clave: 'rating' }]), 'text/csv;charset=utf-8'); toast('Catálogo exportado.'); }

buscar.value = estado.busqueda; selCat.value = estado.categoria; selOrden.value = estado.orden;
buscar.addEventListener('input', () => { estado.busqueda = buscar.value; guardar(); pintar(); });
selCat.addEventListener('change', () => { estado.categoria = selCat.value; guardar(); pintar(); });
selOrden.addEventListener('change', () => { estado.orden = selOrden.value; guardar(); pintar(); });
qs('#exportar').addEventListener('click', exportar); qs('#abrir-carrito').addEventListener('click', abrirCarrito);
pintar();
`;

const CSS = `
.tienda-hero { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(220px, .6fr); gap: 24px; align-items: end; padding: 52px 0 34px; border-bottom: 1px solid var(--borde); }
.tienda-hero h1 { font-size: clamp(34px, 6vw, 68px); line-height: .98; letter-spacing: -.05em; max-width: 780px; margin: 8px 0 14px; }
.tienda-hero p { color: var(--suave); max-width: 620px; font-size: 17px; }
.sello { justify-self: end; border: 1px dashed var(--borde); border-radius: 14px; padding: 16px; color: var(--suave); font-size: 13px; background: var(--superficie); }
.tienda-barra { display: grid; grid-template-columns: minmax(180px, 1fr) 180px 170px auto; gap: 12px; align-items: end; padding: 22px 0; }
.catalogo { padding-bottom: 52px; }
.producto { background: var(--superficie); border: 1px solid var(--borde); border-radius: var(--radio); overflow: hidden; display: grid; grid-template-rows: auto 1fr; box-shadow: var(--sombra); }
.producto__media { position: relative; aspect-ratio: 4 / 3; display: grid; place-items: center; }
.producto__media::after { content: ''; width: 44%; height: 44%; border-radius: 18px 18px 8px 8px; background: rgba(255,255,255,.35); box-shadow: 0 18px 30px rgba(0,0,0,.18); transform: rotate(-8deg); }
.producto__etiqueta { position: absolute; top: 10px; left: 10px; background: rgba(255,255,255,.86); color: #172027; padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
.producto__etiqueta:empty { display: none; }
.producto__cuerpo { padding: 15px; display: grid; gap: 9px; align-content: start; }
.producto h2 { font-size: 18px; margin: 0; }
.chico { font-size: 12px; }
.rating { color: #8a5a00; font-size: 13px; font-weight: 700; }
.boton--bloque { width: 100%; }
.media--0 { background: linear-gradient(135deg, #f4c76a, #cf7f3f); }
.media--1 { background: linear-gradient(135deg, #c8d8c0, #78977f); }
.media--2 { background: linear-gradient(135deg, #d9b28c, #9b6644); }
.media--3 { background: linear-gradient(135deg, #b9d6e8, #6b9cbb); }
.media--4 { background: linear-gradient(135deg, #e7c4c0, #b77a75); }
.media--5 { background: linear-gradient(135deg, #d5cfc2, #918773); }
.media--6 { background: linear-gradient(135deg, #f0d9a8, #c59a55); }
.media--7 { background: linear-gradient(135deg, #c7c8cf, #777b87); }
.dialogo--carrito { width: min(640px, 100%); }
.carrito-item { display: grid; grid-template-columns: 54px minmax(0, 1fr) auto auto; gap: 12px; align-items: center; border-top: 1px solid var(--borde); padding: 10px 0; }
.carrito-item__media { width: 54px; height: 54px; border-radius: 9px; }
.resumen { display: grid; grid-template-columns: 1fr auto; gap: 6px; border-top: 1px solid var(--borde); margin-top: 12px; padding-top: 12px; }
.resumen dt { color: var(--suave); } .resumen dd { margin: 0; font-weight: 700; text-align: right; }
@media (max-width: 850px) { .tienda-barra { grid-template-columns: 1fr 1fr; } .tienda-hero { grid-template-columns: 1fr; } .sello { justify-self: start; } }
@media (max-width: 560px) { .tienda-barra { grid-template-columns: 1fr; } .carrito-item { grid-template-columns: 44px 1fr; } .carrito-item > :nth-child(3), .carrito-item > :nth-child(4) { grid-column: 2; } }
`;

const CUERPO = `<header class="barra"><div class="contenedor barra__fila"><a class="marca" href="#"><span class="marca__icono">T</span><span>Taller Sur</span></a><nav class="nav" aria-label="Principal"><a href="#catalogo">Catálogo</a><button data-tema-boton type="button">Tema oscuro</button><button class="boton" id="abrir-carrito" type="button">Carrito <span id="contador-carrito" class="contador">0</span> <span id="total-carrito" class="contador-total">$0</span></button></nav></div></header><main id="contenido" class="contenedor"><div id="raiz"></div></main><footer class="contenedor pie"><span>Plantilla R14 · Catálogo de demostración</span><span>Envíos y pagos simulados</span></footer>`;

export function construirWebEcommerce(titulo = 'Taller Sur · Tienda'): ArchivoR14[] {
  return [
    { ruta: 'index.html', contenido: documentoR14({ titulo, cuerpo: CUERPO }) },
    { ruta: 'src/comun.js', contenido: JS_WEB_COMUN_R14 },
    { ruta: 'src/datos.js', contenido: DATOS },
    { ruta: 'src/app.js', contenido: APP },
    { ruta: 'src/estilos.css', contenido: CSS_WEB_BASE_R14 + CSS },
    { ruta: 'LEEME.md', contenido: '# Tienda R14\n\nCatálogo con filtros, orden, stock, carrito persistente, checkout validado y exportación CSV. No hay pasarela de pago ni envío de datos: el pedido se guarda en `localStorage`. Las imágenes son composiciones CSS declaradas, no fotos de productos reales.\n' }
  ];
}
