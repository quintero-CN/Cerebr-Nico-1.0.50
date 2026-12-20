import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PLANTILLAS_COMPLEJAS_R14, PLANTILLAS_WEB_R14, PLANTILLAS_3D_R14, construirPlantillaCompleja, resumenPlantillasComplejasR14 } from '../src/engine/catalogoPlantillasComplejasR14';
import { obtenerPlantillaMotor, registrarPlantillasMotor, contextoPlantillasMotor } from '../server/plantillasMotorR45';
import { getToolSpec } from '../src/engine/toolRegistry';

let correctas = 0, fallidas = 0;
const c = (nombre: string, valor: boolean, detalle = '') => { valor ? correctas++ : fallidas++; console.log((valor ? 'PASS ' : 'FAIL ') + nombre + (valor || !detalle ? '' : ' — ' + detalle)); };
const tmp = fs.mkdtempSync(path.join(process.cwd(), 'temp', 'r14-suite-'));
const escribir = (id: string, archivos: Array<{ ruta: string; contenido: string }>) => { const dir = path.join(tmp, id); fs.mkdirSync(dir, { recursive: true }); for (const a of archivos) { const f = path.join(dir, a.ruta); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, a.contenido); } return dir; };
const revisarJs = (dir: string) => {
  const fallos: string[] = [];
  const recorrer = (d: string) => { for (const n of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, n.name); if (n.isDirectory()) recorrer(f); else if (n.name.endsWith('.js')) { const copia = f + '.mjs'; fs.copyFileSync(f, copia); try { execFileSync(process.execPath, ['--check', copia], { stdio: 'pipe' }); } catch (e: any) { fallos.push(n.name + ': ' + String(e.stderr || e.message).split('\n')[0]); } } } };
  recorrer(dir); return fallos;
};

try {
  c('catálogo R14 con 10 plantillas y IDs únicos', PLANTILLAS_COMPLEJAS_R14.length === 10 && new Set(PLANTILLAS_COMPLEJAS_R14.map(p => p.id)).size === 10);
  c('5 web + 5 juegos 3D', PLANTILLAS_WEB_R14.length === 5 && PLANTILLAS_3D_R14.length === 5);
  c('todas se declaran complejidad alta', PLANTILLAS_COMPLEJAS_R14.every(p => p.complejidad === 'alta' && p.archivos >= 6 && p.rasgos.length >= 3));
  c('resumen declara cantidad y no incluye contenido', resumenPlantillasComplejasR14().every(p => typeof (p as any).archivos === 'number' && !('contenido' in (p as any))));

  for (const meta of PLANTILLAS_WEB_R14) {
    const r = construirPlantillaCompleja(meta.id, { titulo: 'Prueba "segura" <R14>' });
    c(meta.id + ' construye', r.ok && Array.isArray(r.archivos) && r.archivos!.length === 6, r.error);
    if (!r.ok || !r.archivos) continue;
    const rutas = new Set(r.archivos.map(a => a.ruta));
    c(meta.id + ' tiene HTML, app, datos, común y CSS', ['index.html', 'src/app.js', 'src/datos.js', 'src/comun.js', 'src/estilos.css', 'LEEME.md'].every(x => rutas.has(x)));
    const html = r.archivos.find(a => a.ruta === 'index.html')!.contenido;
    const app = r.archivos.find(a => a.ruta === 'src/app.js')!.contenido;
    const comun = r.archivos.find(a => a.ruta === 'src/comun.js')!.contenido;
    const css = r.archivos.find(a => a.ruta === 'src/estilos.css')!.contenido;
    c(meta.id + ' CSP self y sin scripts inline', html.includes("default-src 'self'") && !/<script(?![^>]*src=)/i.test(html));
    c(meta.id + ' sin recursos remotos ni TODO', !/https?:\/\//i.test(html + app + css) && !/TODO|FIXME|\{\{/.test(html + app + css));
    c(meta.id + ' sin onclick ni javascript:', !/onclick=|javascript:/i.test(html + app));
    c(meta.id + ' usa eventos, almacenamiento y estados de error', app.includes('addEventListener') && (app.includes('almacen') || comun.includes('localStorage')) && (app.includes('vacio') || app.includes('error') || app.includes('valid')));
    c(meta.id + ' CSS responsive y movimiento reducido', css.includes('@media') && css.includes('prefers-reduced-motion'));
    const dir = escribir(meta.id, r.archivos);
    const fallos = revisarJs(dir);
    c(meta.id + ' JS válido en Node', fallos.length === 0, fallos.join(' | '));
  }

  for (const meta of PLANTILLAS_3D_R14) {
    const r = construirPlantillaCompleja(meta.id, { titulo: 'Prueba 3D' });
    c(meta.id + ' construye', r.ok && r.archivos!.length === 6, r.error);
    if (!r.ok || !r.archivos) continue;
    const rutas = new Set(r.archivos.map(a => a.ruta));
    c(meta.id + ' incluye main, mallas, config, CSS y README', ['index.html', 'src/main.js', 'src/mallas.js', 'src/config.js', 'src/estilo.css', 'LEEME-3D.md'].every(x => rutas.has(x)));
    const main = r.archivos.find(a => a.ruta === 'src/main.js')!.contenido;
    const mallas = r.archivos.find(a => a.ruta === 'src/mallas.js')!.contenido;
    c(meta.id + ' exige WebGL2', main.includes('WebGL2') && main.includes('webgl2'));
    c(meta.id + ' paso fijo y colisión AABB', main.includes('1 / 60') && main.includes('colisiona') && main.includes('moverConColision'));
    c(meta.id + ' GLTFLoader opcional y AnimationMixer', main.includes('GLTFLoader') && main.includes('AnimationMixer') && main.includes('try {'));
    c(meta.id + ' malla articulada, UV, texturas y LOD', mallas.includes('crearHumanoide') && mallas.includes('mapearUV') && mallas.includes('crearTexturaProcedural') && mallas.includes('crearLOD'));
    c(meta.id + ' sin assets remotos ni TODO', !/https?:\/\//i.test(main + mallas) && !/TODO|FIXME|\{\{/.test(main + mallas));
    const dir = escribir(meta.id, r.archivos);
    const fallos = revisarJs(dir);
    c(meta.id + ' JS válido en Node', fallos.length === 0, fallos.join(' | '));
  }

  const web = obtenerPlantillaMotor('web-saas-panel') as any;
  c('herramienta entrega panel SaaS', web.ok && web.version === 'R14' && web.tipo === 'web' && web.archivos.length === 6);
  const mallas = obtenerPlantillaMotor('mallas-3d') as any;
  c('herramienta entrega mallas y recetas', mallas.ok && mallas.archivos[0].ruta === 'src/mallas.js' && mallas.recetas.length === 5);
  const catalogo = obtenerPlantillaMotor('catalogo-complejo') as any;
  c('herramienta entrega catálogo complejo', catalogo.ok && catalogo.catalogo.length === 10);
  c('plantilla desconocida no se inventa', (obtenerPlantillaMotor('inventada-r14') as any).ok === false);
  c('contexto web aparece con pedido web', contextoPlantillasMotor('hacé una web con dashboard y carrito').includes('PLANTILLAS WEB COMPLEJAS R14'));
  c('contexto 3D aparece con mallas y texturas', contextoPlantillasMotor('juego 3d con mallas y texturas').includes('PLANTILLAS 3D R14'));
  c('contexto no contamina saludo', contextoPlantillasMotor('hola').trim() === '');
  registrarPlantillasMotor();
  const spec = getToolSpec('obtener_plantilla_motor') as any;
  const ids = spec?.parameters?.properties?.id?.enum || [];
  c('registro incluye las 10 plantillas nuevas', PLANTILLAS_COMPLEJAS_R14.every(p => ids.includes(p.id)));
  c('registro conserva catalogo-complejo y mallas-3d', ids.includes('catalogo-complejo') && ids.includes('mallas-3d'));
  console.log('RESULTADO R14', correctas, 'correctas,', fallidas, 'fallidas');
  process.exit(fallidas ? 1 : 0);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
