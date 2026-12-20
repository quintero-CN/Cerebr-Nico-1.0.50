// R14 · Plantillas de juego 3D completas para CerebroNico (Three.js r169 vendorizado).
// No usa CDN, no inventa assets: mallas y texturas procedurales declaradas, con GLB opcional.
import { MALLAS_3D_R14 } from './motorMallasR14';

export type ArchivoR14 = { ruta: string; contenido: string };

export type Modo3D = 'tercera-persona' | 'primera-persona' | 'vehiculos' | 'arena' | 'exploracion';

export interface Plantilla3D {
  id: string;
  titulo: string;
  modo: Modo3D;
  objetivo: string;
  descripcion: string;
  camara: string;
  rasgos: string[];
}

export const JUEGOS_3D_R14: Plantilla3D[] = [
  { id: 'juego-3d-tercera-persona', titulo: 'Aventura en tercera persona', modo: 'tercera-persona', objetivo: 'Recolectá los 8 cristales del sector antes de que termine el tiempo.', descripcion: 'Personaje articulado, cámara orbital con colisión suave, salto, carrera y recolección.', camara: 'Orbital detrás del personaje; arrastrá para girar, rueda para acercar.', rasgos: ['Personaje con extremidades animadas por procedimiento', 'Colisión AABB contra edificios y árboles', 'LOD por distancia y memoria de rendimiento'] },
  { id: 'juego-3d-primera-persona', titulo: 'Exploración en primera persona', modo: 'primera-persona', objetivo: 'Encontrá las 8 balizas dentro del complejo.', descripcion: 'Cámara a la altura de los ojos, pointer lock opcional, movimiento con aceleración y freno.', camara: 'Primera persona; clic para capturar el puntero, Esc para liberar.', rasgos: ['Pointer lock con salida por Esc', 'Head bob sutil y reducción de movimiento', 'Colisiones y pasos fijos a 60 Hz'] },
  { id: 'juego-3d-vehiculos', titulo: 'Circuito de vehículos', modo: 'vehiculos', objetivo: 'Pasá por las 8 balizas del circuito en el menor tiempo.', descripcion: 'Vehículo con dirección, inercia, ruedas giratorias y cámara trasera.', camara: 'Persecución suave detrás del vehículo con giro independiente.', rasgos: ['Dirección con ángulo de giro y fricción lateral', 'Ruedas animadas según velocidad', 'Pista delimitada con colisiones'] },
  { id: 'juego-3d-arena', titulo: 'Arena de objetivos', modo: 'arena', objetivo: 'Recolectá las 10 esferas antes de que se agote el tiempo.', descripcion: 'Arena cerrada, obstáculos de cobertura y objetivos distribuidos.', camara: 'Tercera persona con distancia media y encuadre de acción.', rasgos: ['Arena con coberturas y límites visibles', 'Objetivos con animación de flotación', 'HUD de tiempo, puntos y FPS'] },
  { id: 'mundo-3d-explorable', titulo: 'Mundo 3D explorable', modo: 'exploracion', objetivo: 'Explorá el sector y recolectá los cristales que encuentres.', descripcion: 'Base para mundo abierto pequeño: colinas, edificios, vegetación y balizas.', camara: 'Tercera persona libre, sin temporizador.', rasgos: ['Sin límite de tiempo; foco en exploración', 'Vegetación instanciable y edificios modulares', 'Puntos de interés y mensajes de proximidad'] }
];

export function obtenerPlantilla3D(id: string) {
  return JUEGOS_3D_R14.find(p => p.id === id) || null;
}

const CSS_3D = `:root { color-scheme: dark; --fondo: #0d1216; --panel: rgba(16, 24, 30, .82); --texto: #e9f3f5; --suave: #9fb3ba; --acento: #63e6ff; --alerta: #ffcc66; --borde: rgba(160, 210, 220, .22); }
* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; background: var(--fondo); color: var(--texto); font: 15px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif; }
body { overflow: hidden; }
.saltar { position: fixed; left: 12px; top: -60px; z-index: 20; background: var(--acento); color: #062126; padding: 10px 14px; border-radius: 8px; font-weight: 700; }
.saltar:focus { top: 12px; }
#juego { position: fixed; inset: 0; }
#lienzo { display: block; width: 100%; height: 100%; outline: none; touch-action: none; }
#lienzo:focus-visible { outline: 3px solid var(--acento); outline-offset: -3px; }
.hud { position: absolute; inset: 14px 14px auto 14px; display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-start; pointer-events: none; }
.tarjeta { background: var(--panel); border: 1px solid var(--borde); border-radius: 12px; padding: 9px 12px; backdrop-filter: blur(8px); box-shadow: 0 8px 24px rgba(0,0,0,.28); }
.marca { font-weight: 800; letter-spacing: .04em; color: var(--acento); }
.dato { font-variant-numeric: tabular-nums; }
.objetivo { flex: 1 1 260px; min-width: 220px; }
.objetivo p { margin: 3px 0 0; color: var(--suave); font-size: 13px; }
.controles { position: absolute; left: 14px; bottom: 14px; max-width: 520px; color: var(--suave); font-size: 12px; }
.controles kbd { background: #1b2a31; border: 1px solid #35505a; border-bottom-width: 2px; border-radius: 5px; padding: 0 5px; color: var(--texto); }
.aviso { position: absolute; left: 50%; bottom: 78px; transform: translateX(-50%); background: #102027; border: 1px solid var(--borde); border-radius: 999px; padding: 8px 16px; color: var(--texto); opacity: 0; transition: opacity .2s; pointer-events: none; }
.aviso.visible { opacity: 1; }
.capa { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(4, 9, 12, .72); backdrop-filter: blur(5px); z-index: 10; }
.capa[hidden] { display: none; }
.dialogo { width: min(520px, calc(100% - 32px)); background: #101a20; border: 1px solid var(--borde); border-radius: 18px; padding: 24px; box-shadow: 0 28px 80px rgba(0,0,0,.5); }
.dialogo h1, .dialogo h2 { margin: 0 0 8px; font-size: 24px; }
.dialogo p { color: var(--suave); margin: 0 0 16px; }
.botones { display: flex; flex-wrap: wrap; gap: 10px; }
button { font: inherit; border: 1px solid var(--borde); border-radius: 10px; background: #1a2a32; color: var(--texto); padding: 9px 14px; cursor: pointer; }
button:hover { border-color: var(--acento); }
button.primario { background: var(--acento); color: #062126; font-weight: 800; border-color: transparent; }
button:focus-visible, a:focus-visible { outline: 3px solid var(--alerta); outline-offset: 3px; }
.fatal { position: fixed; inset: 0; display: grid; place-items: center; padding: 24px; background: #0d1216; z-index: 30; }
.fatal div { max-width: 560px; border: 1px solid #7a3b3b; background: #241416; border-radius: 16px; padding: 22px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .aviso { transition: none; } }
@media (max-width: 620px) { .controles { display: none; } .hud { inset: 8px 8px auto; } .objetivo { display: none; } }
`;

function html3D(titulo: string): string {
  return '<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; img-src \'self\' data: blob:; style-src \'self\'; script-src \'self\'; connect-src \'self\'; worker-src \'self\' blob:; object-src \'none\'; base-uri \'none\'">\n<title>' + titulo + '</title>\n<link rel="stylesheet" href="./src/estilo.css">\n</head>\n<body>\n<a class="saltar" href="#juego">Saltar al juego</a>\n<main id="juego">\n<canvas id="lienzo" tabindex="0" aria-label="Juego 3D. Usá WASD para moverte, ratón para mirar y Esc para pausar."></canvas>\n<div class="hud" aria-live="polite">\n<div class="tarjeta marca">CEREBRONICO · 3D</div>\n<div class="tarjeta dato">Puntos <strong id="puntos">0</strong> / <span id="total">8</span></div>\n<div class="tarjeta dato">Tiempo <strong id="tiempo">--</strong></div>\n<div class="tarjeta dato">FPS <strong id="fps">--</strong></div>\n<div class="tarjeta objetivo"><strong>Objetivo</strong><p id="objetivo-texto"></p></div>\n</div>\n<div class="controles">\n<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> mover</span> · <span><kbd>Shift</kbd> correr</span> · <span><kbd>Espacio</kbd> saltar</span> · <span>arrastrar ratón</span> · <span><kbd>Esc</kbd> pausa</span> · <span><kbd>R</kbd> reiniciar</span>\n</div>\n<div id="aviso" class="aviso" role="status" aria-live="polite"></div>\n<div id="pausa" class="capa" hidden>\n<div class="dialogo" role="dialog" aria-modal="true" aria-labelledby="pausa-titulo">\n<h1 id="pausa-titulo">Pausa</h1>\n<p>El mundo está detenido. La entrada sigue activa para detectar reanudar.</p>\n<div class="botones"><button class="primario" id="reanudar">Reanudar</button><button id="reiniciar">Reiniciar</button></div>\n</div>\n</div>\n<div id="final" class="capa" hidden>\n<div class="dialogo" role="dialog" aria-modal="true" aria-labelledby="final-titulo">\n<h1 id="final-titulo">Misión completada</h1>\n<p id="final-texto"></p>\n<div class="botones"><button class="primario" id="otra-vez">Jugar otra vez</button></div>\n</div>\n</div>\n</main>\n<script type="module" src="./src/main.js"></script>\n</body>\n</html>\n';
}

const MAIN_3D = `import * as THREE from '../vendor/three/three.module.js';
import { CONFIG } from './config.js';
import { crearHumanoide, crearVehiculo, crearArbol, crearEdificio, crearCristal, crearLOD, estimarTriangulos, crearTexturaProcedural, aplicarTextura, registrarRendimiento } from './mallas.js';

const canvas = document.getElementById('lienzo');
const objetivoTexto = document.getElementById('objetivo-texto');
const puntosEl = document.getElementById('puntos');
const totalEl = document.getElementById('total');
const tiempoEl = document.getElementById('tiempo');
const fpsEl = document.getElementById('fps');
const avisoEl = document.getElementById('aviso');
const pausaEl = document.getElementById('pausa');
const finalEl = document.getElementById('final');
const finalTexto = document.getElementById('final-texto');
if (!canvas) throw new Error('Falta el canvas del juego.');
if (!window.WebGL2RenderingContext || !canvas.getContext('webgl2')) {
  const fatal = document.createElement('div'); fatal.className = 'fatal';
  fatal.innerHTML = '<div><h1>Este equipo no expone WebGL2</h1><p>Three.js r169 necesita WebGL2. Actualizá el navegador o los drivers; no se promete una degradación automática a WebGL1.</p></div>';
  document.body.appendChild(fatal);
  throw new Error('WebGL2 no disponible');
}

const contextoGL = canvas.getContext('webgl2');
const renderer = new THREE.WebGLRenderer({ canvas, context: contextoGL, antialias: CONFIG.calidad !== 'baja', powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, CONFIG.calidad === 'alta' ? 2 : 1.25));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = CONFIG.calidad !== 'baja';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const escena = new THREE.Scene();
escena.background = new THREE.Color(0x0b151b);
escena.fog = new THREE.Fog(0x0b151b, 24, 88);
const camara = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.08, 180);
camara.position.set(0, 3, 7);

const hemi = new THREE.HemisphereLight(0xbfe8ff, 0x2a2118, 1.15); escena.add(hemi);
const sol = new THREE.DirectionalLight(0xffe6bf, 2.1);
sol.position.set(12, 20, 8); sol.castShadow = CONFIG.calidad !== 'baja';
if (sol.castShadow) { const tam = CONFIG.calidad === 'alta' ? 2048 : 1024; sol.shadow.mapSize.set(tam, tam); sol.shadow.camera.left = -30; sol.shadow.camera.right = 30; sol.shadow.camera.top = 30; sol.shadow.camera.bottom = -30; sol.shadow.camera.far = 70; sol.shadow.bias = -0.0006; }
escena.add(sol);
const relleno = new THREE.DirectionalLight(0x6fd3ff, 0.55); relleno.position.set(-10, 8, -12); escena.add(relleno);

const texturaSuelo = crearTexturaProcedural('hormigon', { color: '#737b7d', semilla: CONFIG.semilla, tam: CONFIG.calidad === 'alta' ? 512 : 256 });
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: texturaSuelo, roughness: 0.92, metalness: 0.02 }));
suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; suelo.name = 'suelo';
aplicarTextura(suelo, texturaSuelo, [18, 18]); escena.add(suelo);
const grilla = new THREE.GridHelper(90, 45, 0x2b4a55, 0x1b3038); grilla.position.y = 0.012; escena.add(grilla);

const obstaculos = [];
function agregarObstaculo(x, z, ancho, fondo, alto, color, semilla) {
  const edificio = crearEdificio({ ancho, alto, fondo, color, semilla });
  edificio.position.set(x, 0, z); escena.add(edificio);
  obstaculos.push({ minX: x - ancho / 2, maxX: x + ancho / 2, minZ: z - fondo / 2, maxZ: z + fondo / 2, alto });
  return edificio;
}
agregarObstaculo(-9, -8, 4.2, 4.0, 5.4, 0x8c969b, 3);
agregarObstaculo(9, -9, 5.0, 3.6, 6.2, 0x7d898f, 5);
agregarObstaculo(-11, 7, 3.6, 5.2, 4.2, 0x93918b, 8);
agregarObstaculo(10, 8, 4.6, 4.4, 4.8, 0x808b91, 13);
agregarObstaculo(0, -15, 6.0, 3.0, 7.0, 0x89979b, 21);

const arboles = [];
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2 + 0.35; const r = 6 + (i % 4) * 3.1;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (Math.abs(x) < 2.2 && Math.abs(z) < 2.2) continue;
  const arbol = crearLOD(crearArbol({ semilla: 30 + i }), [20, 38]); arbol.position.set(x, 0, z);
  arbol.rotation.y = i * 0.7; escena.add(arbol); arboles.push(arbol);
  obstaculos.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4, alto: 3 });
}

const total = CONFIG.modo === 'arena' ? 10 : 8;
totalEl.textContent = String(total);
const posiciones = [[-4, -4], [5, -3], [-6, 3], [6, 4], [0, 9], [-3, 12], [12, -2], [-13, -1], [3, -12], [14, 10]];
const cristales = [];
for (let i = 0; i < total; i++) {
  const [x, z] = posiciones[i]; const c = crearCristal({ color: i % 2 ? 0x66f0d0 : 0xffcc66, radio: 0.22 });
  c.position.set(x, 0, z); c.userData.baseY = 0; escena.add(c); cristales.push(c);
}

const esVehiculo = CONFIG.modo === 'vehiculos';
const avatar = esVehiculo ? crearVehiculo({ color: CONFIG.colorAvatar || 0xb33a2f }) : crearHumanoide({ paleta: CONFIG.paleta });
escena.add(avatar);
const jugador = { x: 0, z: 7, y: 0, vx: 0, vz: 0, vy: 0, yaw: Math.PI, enSuelo: true, radio: esVehiculo ? 0.9 : 0.34, altura: esVehiculo ? 1.2 : 1.78 };
const camaraEstado = { yaw: 0, pitch: 0.2, distancia: esVehiculo ? 7.2 : 5.2 };
const teclas = new Set();
let pausado = false, terminado = false, recolectados = 0, tiempo = CONFIG.duracion, fps = 60, acumulador = 0, ultimo = performance.now(), intervaloHud = 0, arrastrando = false, ultimoX = 0, ultimoY = 0, mixer = null, modeloGLB = null;
let fase = 0;

function aviso(texto) { avisoEl.textContent = texto; avisoEl.classList.add('visible'); clearTimeout(aviso._t); aviso._t = setTimeout(() => avisoEl.classList.remove('visible'), 2600); }
function actualizarHud() {
  puntosEl.textContent = String(recolectados); tiempoEl.textContent = CONFIG.duracion ? Math.max(0, Math.ceil(tiempo)) + ' s' : 'libre'; fpsEl.textContent = String(Math.round(fps));
}
function alternarPausa(valor) {
  if (terminado) return; pausado = valor; pausaEl.hidden = !pausado;
  if (!pausado) { ultimo = performance.now(); canvas.focus(); }
}
function reiniciar() {
  recolectados = 0; tiempo = CONFIG.duracion; terminado = false; jugador.x = 0; jugador.z = 7; jugador.y = 0; jugador.vx = jugador.vz = jugador.vy = 0; jugador.yaw = Math.PI; camaraEstado.yaw = 0;
  for (const c of cristales) c.visible = true; finalEl.hidden = true; alternarPausa(false); actualizarHud();
}
function perder() { terminado = true; finalTexto.textContent = 'Se agotó el tiempo. Reintentá bajando la distancia entre balizas o ajustando CONFIG.duracion.'; finalEl.hidden = false; finalEl.querySelector('h1').textContent = 'Tiempo agotado'; }
function ganar() { terminado = true; finalTexto.textContent = 'Recolectaste ' + recolectados + ' de ' + total + '. Tiempo restante: ' + Math.max(0, Math.ceil(tiempo)) + ' s. Rendimiento: ' + Math.round(fps) + ' FPS, ' + estimarTriangulos(avatar) + ' triángulos.'; finalEl.hidden = false; finalEl.querySelector('h1').textContent = 'Misión completada'; registrarRendimiento('avatar', CONFIG.modo, { fps, triangulos: estimarTriangulos(avatar) }); }

addEventListener('keydown', (e) => {
  const t = e.target;
  if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  teclas.add(e.code);
  if (e.code === 'Escape') { if (document.pointerLockElement) document.exitPointerLock(); else alternarPausa(!pausado); }
  if (e.code === 'KeyR') reiniciar();
  if (e.code === 'KeyP') alternarPausa(!pausado);
});
addEventListener('keyup', (e) => teclas.delete(e.code));
addEventListener('blur', () => alternarPausa(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) alternarPausa(true); });
canvas.addEventListener('pointerdown', (e) => { arrastrando = true; ultimoX = e.clientX; ultimoY = e.clientY; canvas.focus(); if (CONFIG.modo === 'primera-persona' && canvas.requestPointerLock) canvas.requestPointerLock(); });
addEventListener('pointerup', () => { arrastrando = false; });
addEventListener('pointermove', (e) => {
  if (document.pointerLockElement === canvas) { camaraEstado.yaw -= e.movementX * 0.0024; camaraEstado.pitch = Math.max(-0.35, Math.min(0.62, camaraEstado.pitch + e.movementY * 0.0018)); return; }
  if (!arrastrando) return;
  const dx = e.clientX - ultimoX, dy = e.clientY - ultimoY; ultimoX = e.clientX; ultimoY = e.clientY;
  camaraEstado.yaw -= dx * 0.006; camaraEstado.pitch = Math.max(-0.25, Math.min(0.72, camaraEstado.pitch + dy * 0.004));
});
canvas.addEventListener('wheel', (e) => { e.preventDefault(); camaraEstado.distancia = Math.max(2.6, Math.min(10, camaraEstado.distancia + e.deltaY * 0.004)); }, { passive: false });
document.getElementById('reanudar').addEventListener('click', () => alternarPausa(false));
document.getElementById('reiniciar').addEventListener('click', reiniciar);
document.getElementById('otra-vez').addEventListener('click', reiniciar);

function colisiona(x, z) {
  const r = jugador.radio;
  return obstaculos.some(o => x + r > o.minX && x - r < o.maxX && z + r > o.minZ && z - r < o.maxZ);
}
function moverConColision(dx, dz) {
  const nx = jugador.x + dx;
  if (!colisiona(nx, jugador.z)) jugador.x = nx; else jugador.vx = 0;
  const nz = jugador.z + dz;
  if (!colisiona(jugador.x, nz)) jugador.z = nz; else jugador.vz = 0;
  jugador.x = Math.max(-38, Math.min(38, jugador.x)); jugador.z = Math.max(-38, Math.min(38, jugador.z));
}

function simular(dt) {
  if (pausado || terminado) return;
  const adelante = (teclas.has('KeyW') || teclas.has('ArrowUp') ? 1 : 0) - (teclas.has('KeyS') || teclas.has('ArrowDown') ? 1 : 0);
  const lateral = (teclas.has('KeyD') || teclas.has('ArrowRight') ? 1 : 0) - (teclas.has('KeyA') || teclas.has('ArrowLeft') ? 1 : 0);
  const correr = teclas.has('ShiftLeft') || teclas.has('ShiftRight') ? 1.65 : 1;
  if (esVehiculo) {
    const aceleracion = 9 * correr, max = 16 * correr;
    const avance = new THREE.Vector3(-Math.sin(jugador.yaw), 0, -Math.cos(jugador.yaw));
    jugador.vx += avance.x * adelante * aceleracion * dt; jugador.vz += avance.z * adelante * aceleracion * dt;
    jugador.yaw -= lateral * 1.9 * dt * Math.min(1, Math.abs(adelante) + 0.35);
    const vel = Math.hypot(jugador.vx, jugador.vz); if (vel > max) { jugador.vx *= max / vel; jugador.vz *= max / vel; }
    jugador.vx *= 0.985; jugador.vz *= 0.985;
  } else {
    const max = 5.4 * correr, acc = 28;
    const f = new THREE.Vector3(-Math.sin(camaraEstado.yaw), 0, -Math.cos(camaraEstado.yaw));
    const r = new THREE.Vector3(Math.cos(camaraEstado.yaw), 0, -Math.sin(camaraEstado.yaw));
    const deseo = new THREE.Vector3().addScaledVector(f, adelante).addScaledVector(r, lateral);
    if (deseo.lengthSq() > 0) deseo.normalize();
    jugador.vx += (deseo.x * max - jugador.vx) * Math.min(1, acc * dt / max);
    jugador.vz += (deseo.z * max - jugador.vz) * Math.min(1, acc * dt / max);
    if (deseo.lengthSq() === 0) { jugador.vx *= 0.82; jugador.vz *= 0.82; }
    if (teclas.has('Space') && jugador.enSuelo) { jugador.vy = 6.2; jugador.enSuelo = false; }
  }
  jugador.vy -= 18 * dt; jugador.y += jugador.vy * dt;
  if (jugador.y <= 0) { jugador.y = 0; jugador.vy = 0; jugador.enSuelo = true; }
  moverConColision(jugador.vx * dt, jugador.vz * dt);
  if (!esVehiculo) { const vel = Math.hypot(jugador.vx, jugador.vz); if (vel > 0.12) jugador.yaw = Math.atan2(jugador.vx, jugador.vz); fase += dt * (4 + vel * 1.3); animarHumanoide(vel); }
  else animarVehiculo(dt);
  if (mixer) mixer.update(dt);
  for (const c of cristales) {
    if (!c.visible) continue;
    c.rotation.y += dt * 1.5; c.position.y = 0.12 + Math.sin((performance.now() / 1000) * 2 + c.position.x) * 0.06;
    if (Math.hypot(c.position.x - jugador.x, c.position.z - jugador.z) < 1.15) { c.visible = false; recolectados++; aviso('Cristal ' + recolectados + ' de ' + total); if (recolectados >= total) ganar(); }
  }
  if (CONFIG.duracion) { tiempo -= dt; if (tiempo <= 0) { tiempo = 0; perder(); } }
}

function animarHumanoide(vel) {
  const a = avatar.userData.articulaciones; if (!a) return;
  const amp = Math.min(0.75, 0.16 + vel * 0.1); const s = Math.sin(fase) * amp;
  a.piernas.izq.cadera.rotation.x = s; a.piernas.der.cadera.rotation.x = -s;
  a.piernas.izq.rodilla.rotation.x = Math.max(0, -s) * 0.8; a.piernas.der.rodilla.rotation.x = Math.max(0, s) * 0.8;
  a.brazos.izq.hombro.rotation.x = -s * 0.8; a.brazos.der.hombro.rotation.x = s * 0.8;
  a.brazos.izq.codo.rotation.x = -0.15 - Math.max(0, s) * 0.4; a.brazos.der.codo.rotation.x = -0.15 - Math.max(0, -s) * 0.4;
  a.torso.rotation.z = Math.sin(fase * 0.5) * 0.035; a.cabeza.rotation.y = Math.sin(fase * 0.25) * 0.12;
}
function animarVehiculo(dt) { const ruedas = avatar.userData.ruedas; if (!ruedas) return; const giro = Math.hypot(jugador.vx, jugador.vz) * dt / 0.31; for (const r of ruedas) r.rotation.x += giro; }

function actualizarCamara(dt) {
  const objetivo = new THREE.Vector3(jugador.x, jugador.y + (esVehiculo ? 1.0 : 1.35), jugador.z);
  if (CONFIG.modo === 'primera-persona') {
    const dir = new THREE.Vector3(-Math.sin(camaraEstado.yaw) * Math.cos(camaraEstado.pitch), Math.sin(camaraEstado.pitch), -Math.cos(camaraEstado.yaw) * Math.cos(camaraEstado.pitch));
    camara.position.lerp(new THREE.Vector3(jugador.x, jugador.y + 1.62, jugador.z), 1 - Math.pow(0.001, dt));
    camara.lookAt(camara.position.clone().add(dir));
    if (avatar.userData.articulaciones) avatar.userData.articulaciones.cabeza.visible = false;
  } else {
    const d = camaraEstado.distancia; const p = camaraEstado.pitch;
    const deseada = new THREE.Vector3(jugador.x + Math.sin(camaraEstado.yaw) * Math.cos(p) * d, objetivo.y + Math.sin(p) * d, jugador.z + Math.cos(camaraEstado.yaw) * Math.cos(p) * d);
    camara.position.lerp(deseada, 1 - Math.pow(0.0008, dt)); camara.lookAt(objetivo);
    if (avatar.userData.articulaciones) avatar.userData.articulaciones.cabeza.visible = true;
  }
}

function aplicarEstado() {
  avatar.position.set(jugador.x, jugador.y, jugador.z); avatar.rotation.y = jugador.yaw;
  if (esVehiculo) avatar.rotation.z = Math.max(-0.09, Math.min(0.09, -jugador.vx * 0.01));
}

function render() {
  aplicarEstado(); actualizarCamara(1 / 60); renderer.render(escena, camara);
}

async function cargarGLBOpcional() {
  if (!CONFIG.modeloGLB) return;
  try {
    const { GLTFLoader } = await import('../vendor/three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(CONFIG.modeloGLB);
    modeloGLB = gltf.scene; modeloGLB.name = 'modelo_glb';
    modeloGLB.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
    avatar.add(modeloGLB); avatar.children.forEach(n => { if (n !== modeloGLB) n.visible = false; });
    if (gltf.animations && gltf.animations.length) { mixer = new THREE.AnimationMixer(modeloGLB); mixer.clipAction(gltf.animations[0]).play(); aviso('GLB cargado con ' + gltf.animations.length + ' clip(s).'); }
  } catch (e) { aviso('GLB no disponible: se usa la malla procedural. ' + e.message); }
}

function redimensionar() { camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); }
addEventListener('resize', redimensionar);

function bucle(ahora) {
  const dt = Math.min(0.1, (ahora - ultimo) / 1000); ultimo = ahora; fps = fps * 0.92 + (1 / Math.max(dt, 0.0001)) * 0.08;
  if (!pausado && !terminado) { acumulador += dt; let pasos = 0; while (acumulador >= 1 / 60 && pasos < 5) { simular(1 / 60); acumulador -= 1 / 60; pasos++; } }
  intervaloHud += dt; if (intervaloHud > 0.2) { intervaloHud = 0; actualizarHud(); }
  render(); requestAnimationFrame(bucle);
}

objetivoTexto.textContent = CONFIG.objetivo;
actualizarHud(); redimensionar(); cargarGLBOpcional(); requestAnimationFrame(bucle);
addEventListener('beforeunload', () => { renderer.dispose(); escena.traverse((n) => { if (n.geometry) n.geometry.dispose(); if (n.material) { const ms = Array.isArray(n.material) ? n.material : [n.material]; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } } }); });
`;

export function construirJuego3D(id: string, opciones: { titulo?: string; clave?: string; modeloGLB?: string } = {}): ArchivoR14[] | null {
  const plantilla = obtenerPlantilla3D(id); if (!plantilla) return null;
  const titulo = opciones.titulo || plantilla.titulo;
  const config = {
    titulo, clave: opciones.clave || 'cn-' + id, modo: plantilla.modo, objetivo: plantilla.objetivo,
    duracion: plantilla.modo === 'exploracion' ? 0 : plantilla.modo === 'arena' ? 90 : 120,
    semilla: 42, calidad: 'media', modeloGLB: opciones.modeloGLB || null,
    colorAvatar: plantilla.modo === 'vehiculos' ? 0xb33a2f : undefined,
    paleta: { uniforme: 0x2f4a5a, secundario: 0xd9a441, visor: 0x63e6ff }
  };
  return [
    { ruta: 'index.html', contenido: html3D(titulo) },
    { ruta: 'src/main.js', contenido: MAIN_3D },
    { ruta: 'src/mallas.js', contenido: MALLAS_3D_R14 },
    { ruta: 'src/config.js', contenido: 'export const CONFIG = ' + JSON.stringify(config, null, 2) + ';\n' },
    { ruta: 'src/estilo.css', contenido: CSS_3D },
    { ruta: 'LEEME-3D.md', contenido: '# ' + titulo + '\n\nPlantilla R14 de CerebroNico. Usa Three.js r169 vendorizado en `vendor/three/`; no hay CDN.\n\n## Ejecutar\n1. Copiá `index.html`, `src/` y `vendor/three/` a la raíz de la obra.\n2. Serví por HTTP (no abras `file://`): `npx serve .` o el previsualizador de CerebroNico.\n3. Si tu host sirve otra raíz, ajustá los imports relativos de `src/main.js`.\n\n## Qué incluye\n- Malla procedural articulada de 1,78 m (no cajas con esfera).\n- Texturas procedurales de hormigón, metal, tela y madera; se pueden reemplazar por PNG propios.\n- UV por proyección de caja, LOD por distancia y memoria local de rendimiento.\n- Movimiento con aceleración, gravedad, salto, colisión AABB y paso fijo de 60 Hz.\n- `AnimationMixer` si aportás un GLB con clips; si no, animación procedural de extremidades.\n- HUD accesible, pausa por `Esc`, reinicio por `R` y liberación de recursos.\n\n## Límites honestos\n- Es un prototipo jugable, no un juego terminado.\n- El GLB es opcional: `vendor/three/addons/loaders/GLTFLoader.js` debe existir; si falta, se avisa y se usa la malla procedural.\n- No incluye audio, menús de opciones, guardado de partida ni multijugador.\n- La calidad `alta` puede bajar FPS en hardware antiguo; medí antes de prometer 60 fps.\n' }
  ];
}

export const CONTEXTO_3D_R14 = '\n[PLANTILLAS 3D R14]\nPara un juego 3D no uses la simulación 2D R46. Consultá obtener_plantilla_motor con id juego-3d-tercera-persona, juego-3d-primera-persona, juego-3d-vehiculos, juego-3d-arena o mundo-3d-explorable. Entregan index.html, main.js, mallas.js, config.js y estilo.css con Three.js r169 vendorizado: personaje articulado, UV, texturas procedurales, LOD, colisión AABB, paso fijo y AnimationMixer opcional para GLB. Si falta GLTFLoader, se avisa y se usa malla procedural; no inventes assets ni prometas FPS sin medir.\n';
