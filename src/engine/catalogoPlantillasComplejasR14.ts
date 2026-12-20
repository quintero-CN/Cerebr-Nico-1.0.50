// R14 · Catálogo único de plantillas web complejas y juegos 3D con mallas/texturas.
import { construirWebSaas } from './plantillasWebSaasR14';
import { construirWebEcommerce } from './plantillasWebEcommerceR14';
import { construirWebEditorial } from './plantillasWebEditorialR14';
import { construirWebPortal } from './plantillasWebPortalR14';
import { construirWebLanding } from './plantillasWebLandingR14';
import { construirJuego3D, JUEGOS_3D_R14 } from './plantillasJuego3DR14';
import type { ArchivoR14 } from './plantillasWebComunesR14';

export interface PlantillaComplejaR14 {
  id: string;
  tipo: 'web' | 'juego-3d';
  titulo: string;
  sector: string;
  descripcion: string;
  complejidad: 'alta';
  rasgos: string[];
  archivos: number;
  pruebas: string[];
}

export const PLANTILLAS_WEB_R14: PlantillaComplejaR14[] = [
  { id: 'web-saas-panel', tipo: 'web', titulo: 'Panel SaaS de cuentas', sector: 'B2B / operaciones', descripcion: 'KPIs calculados, gráfico, tabla filtrable, detalle, paleta de acciones y exportación.', complejidad: 'alta', rasgos: ['Gráfico canvas con datos reales del arreglo', 'Tabla con búsqueda, orden y paginación', 'Paleta Ctrl+K y tema persistente'], archivos: 6, pruebas: ['Los KPIs se recalculan al cambiar datos.', 'La tabla no muta el arreglo original.', 'El diálogo atrapa y devuelve el foco.'] },
  { id: 'web-ecommerce', tipo: 'web', titulo: 'Tienda con carrito y checkout', sector: 'Retail / catálogo', descripcion: 'Catálogo filtrable, stock, carrito persistente, checkout validado y exportación CSV.', complejidad: 'alta', rasgos: ['Carrito con cantidades y límite de stock', 'Checkout con validación y acuse local', 'Estados vacíos y sin stock explícitos'], archivos: 6, pruebas: ['No se agrega un producto sin stock.', 'El total respeta envío e IVA.', 'El checkout no envía datos a la red.'] },
  { id: 'web-editorial', tipo: 'web', titulo: 'Revista con rutas y lectura', sector: 'Medios / contenido', descripcion: 'Portada editorial, filtros, rutas por hash, artículo completo y progreso de lectura.', complejidad: 'alta', rasgos: ['Router por hash sin dependencias', 'Guardados persistentes y enlace copiable', 'Tipografía y lectura accesible'], archivos: 6, pruebas: ['Una ruta desconocida vuelve a la portada.', 'El progreso no supera 100%.', 'Los artículos no usan HTML dinámico.'] },
  { id: 'web-portal-cliente', tipo: 'web', titulo: 'Portal de clientes', sector: 'Servicios / clientes', descripcion: 'Resumen, proyectos con avance, facturas con pago simulado y mensajes persistentes.', complejidad: 'alta', rasgos: ['Pestañas con estado y foco', 'Facturas y mensajes persistidos', 'Aviso explícito de ausencia de autenticación'], archivos: 6, pruebas: ['El pago simulado cambia solo el estado local.', 'Los mensajes vacíos se rechazan.', 'No se muestran datos de otra cuenta.'] },
  { id: 'web-landing-producto', tipo: 'web', titulo: 'Landing de producto', sector: 'Marketing / SaaS', descripcion: 'Hero, características, precios, FAQ, testimonios, formulario y revelado por scroll.', complejidad: 'alta', rasgos: ['Precio mensual/anual calculado', 'FAQ nativo y carrusel manual', 'Formulario validado y movimiento reducido'], archivos: 6, pruebas: ['El toggle anual cambia los tres planes.', 'El formulario no envía datos.', 'El menú móvil actualiza aria-expanded.'] }
];

export const PLANTILLAS_3D_R14: PlantillaComplejaR14[] = JUEGOS_3D_R14.map(j => ({ id: j.id, tipo: 'juego-3d', titulo: j.titulo, sector: 'Juegos / 3D', descripcion: j.descripcion, complejidad: 'alta', rasgos: j.rasgos, archivos: 6, pruebas: ['La malla procedural se genera sin assets remotos.', 'El paso fijo no acumula más de 5 pasos por frame.', 'La pausa sigue leyendo la entrada.'] }));

export const PLANTILLAS_COMPLEJAS_R14: PlantillaComplejaR14[] = [...PLANTILLAS_WEB_R14, ...PLANTILLAS_3D_R14];

export function obtenerPlantillaCompleja(id: string): PlantillaComplejaR14 | null {
  return PLANTILLAS_COMPLEJAS_R14.find(p => p.id === id) || null;
}

export function esPlantillaCompleja(id: string): boolean { return Boolean(obtenerPlantillaCompleja(id)); }

export function construirPlantillaCompleja(id: string, opciones: { titulo?: string; clave?: string; modeloGLB?: string } = {}): { ok: boolean; id: string; version: string; tipo?: string; titulo?: string; archivos?: ArchivoR14[]; error?: string; instrucciones?: string; pruebas?: string[] } {
  const meta = obtenerPlantillaCompleja(id);
  if (!meta) return { ok: false, id, version: 'R14', error: 'Plantilla compleja desconocida', instrucciones: 'Consultá obtener_plantilla_motor con id catalogo-complejo.' };
  let archivos: ArchivoR14[] | null = null;
  if (id === 'web-saas-panel') archivos = construirWebSaas(opciones.titulo);
  else if (id === 'web-ecommerce') archivos = construirWebEcommerce(opciones.titulo);
  else if (id === 'web-editorial') archivos = construirWebEditorial(opciones.titulo);
  else if (id === 'web-portal-cliente') archivos = construirWebPortal(opciones.titulo);
  else if (id === 'web-landing-producto') archivos = construirWebLanding(opciones.titulo);
  else archivos = construirJuego3D(id, opciones);
  if (!archivos) return { ok: false, id, version: 'R14', error: 'No se pudo construir la plantilla' };
  return { ok: true, id, version: 'R14', tipo: meta.tipo, titulo: meta.titulo, archivos, pruebas: meta.pruebas, instrucciones: meta.tipo === 'web' ? 'Copiá index.html y src/ completos. Serví por HTTP; no abras file://. Reemplazá datos de demostración por datos verificados y conectá tu backend si corresponde. No agregues scripts inline: la CSP es self.' : 'Copiá index.html, src/ y vendor/three/ a la raíz de la obra. Serví por HTTP y ajustá imports si tu host cambia la raíz. El GLB es opcional; si falta GLTFLoader se usa la malla procedural. Medí FPS antes de prometer rendimiento.' };
}

export function resumenPlantillasComplejasR14() {
  return PLANTILLAS_COMPLEJAS_R14.map(({ id, tipo, titulo, sector, descripcion, complejidad, rasgos, archivos }) => ({ id, tipo, titulo, sector, descripcion, complejidad, rasgos, archivos }));
}

export function contextoPlantillasComplejasR14(texto: string): string {
  const web = /\b(web|landing|p[aá]gina|sitio|dashboard|panel|e-?commerce|tienda|carrito|portal|blog|revista|editorial|crm|saas)\b/i.test(texto);
  const tresD = /\b(3d|three(?:\.js)?|malla|mallas|textura|texturas|glb|gltf|personaje|escena|arena|mundo abierto)\b/i.test(texto);
  let salida = '';
  if (web) salida += '\n[PLANTILLAS WEB COMPLEJAS R14]\nNo entregues una landing de una sola sección ni un CRUD plano si el pedido es una web compleja. Consultá obtener_plantilla_motor con id catalogo-complejo y elegí web-saas-panel, web-ecommerce, web-editorial, web-portal-cliente o web-landing-producto. Cada una trae index.html, src/comun.js, src/datos.js, src/app.js, src/estilos.css y LEEME.md, con estados vacíos, validación, foco, tema persistente y CSP self. Reemplazá los datos de demostración; no inventes métricas ni clientes reales.\n';
  if (tresD) salida += '\n[PLANTILLAS 3D R14]\nPara 3D no uses la simulación 2D R46. Consultá obtener_plantilla_motor con id juego-3d-tercera-persona, juego-3d-primera-persona, juego-3d-vehiculos, juego-3d-arena o mundo-3d-explorable. Entregan mallas procedurales articuladas, UV por proyección, texturas procedurales declaradas, LOD, colisión AABB, paso fijo y AnimationMixer opcional para GLB. Si falta GLTFLoader, se avisa y se usa la malla procedural; no inventes assets ni prometas FPS sin medir.\n';
  return salida;
}
