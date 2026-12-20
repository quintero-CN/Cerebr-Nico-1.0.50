// R14 · Mallas, UV, texturas procedurales, LOD y memoria de recetas para Three.js r169.
// El código se entrega como módulo ESM para la obra; no se ejecuta dentro del servidor.
export const MALLAS_3D_R14 = `import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rnd = (semilla) => { let s = (semilla >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; };

function mat(color, opciones = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.78, metalness: 0.04 }, opciones));
}
function pieza(geo, material, nombre, posicion = [0, 0, 0], rotacion = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.name = nombre;
  m.position.set(posicion[0], posicion[1], posicion[2]);
  m.rotation.set(rotacion[0], rotacion[1], rotacion[2]);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function grupo(nombre, posicion = [0, 0, 0]) {
  const g = new THREE.Group(); g.name = nombre; g.position.set(posicion[0], posicion[1], posicion[2]);
  return g;
}

/** Personaje estilizado articulado: silueta legible, proporciones 1,78 m, uniforme y visor. */
export function crearHumanoide(opciones = {}) {
  const paleta = Object.assign({ piel: 0xc98f6b, uniforme: 0x2f4a5a, secundario: 0xd9a441, casco: 0x26343d, visor: 0x63e6ff }, opciones.paleta || {});
  const raiz = grupo('personaje');
  const cadera = grupo('cadera', [0, 0.98, 0]);
  const torso = grupo('torso', [0, 0.28, 0]);
  raiz.add(cadera); cadera.add(torso);
  torso.add(pieza(new THREE.CapsuleGeometry(0.235, 0.34, 6, 14), mat(paleta.uniforme), 'pecho', [0, 0, 0]));
  torso.add(pieza(new THREE.BoxGeometry(0.38, 0.12, 0.26), mat(paleta.secundario, { roughness: 0.6 }), 'cinturon', [0, -0.23, 0]));
  torso.add(pieza(new THREE.BoxGeometry(0.3, 0.36, 0.16), mat(0x1d2a31), 'mochila', [0, 0.02, -0.25]));
  const cuello = grupo('cuello', [0, 0.45, 0]); torso.add(cuello);
  cuello.add(pieza(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 10), mat(paleta.piel), 'cuello'));
  const cabeza = grupo('cabeza', [0, 0.17, 0]); cuello.add(cabeza);
  cabeza.add(pieza(new THREE.SphereGeometry(0.165, 18, 14), mat(paleta.piel, { roughness: 0.85 }), 'craneo'));
  cabeza.add(pieza(new THREE.SphereGeometry(0.176, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mat(paleta.casco, { metalness: 0.25, roughness: 0.45 }), 'casco', [0, 0.03, 0]));
  cabeza.add(pieza(new THREE.BoxGeometry(0.25, 0.07, 0.035), mat(paleta.visor, { emissive: paleta.visor, emissiveIntensity: 0.55, metalness: 0.1, roughness: 0.2 }), 'visor', [0, 0.028, 0.155]));
  cabeza.add(pieza(new THREE.BoxGeometry(0.06, 0.035, 0.06), mat(0x151c21), 'barbilla', [0, -0.11, 0.13]));
  const brazos = {};
  for (const lado of [-1, 1]) {
    const nombre = lado < 0 ? 'izq' : 'der';
    const hombro = grupo('hombro_' + nombre, [lado * 0.285, 0.38, 0]); torso.add(hombro);
    hombro.add(pieza(new THREE.SphereGeometry(0.105, 12, 10), mat(paleta.secundario, { roughness: 0.55 }), 'hombrera_' + nombre));
    hombro.add(pieza(new THREE.CapsuleGeometry(0.075, 0.24, 5, 10), mat(paleta.uniforme), 'brazo_' + nombre, [0, -0.2, 0]));
    const codo = grupo('codo_' + nombre, [0, -0.4, 0]); hombro.add(codo);
    codo.add(pieza(new THREE.CapsuleGeometry(0.066, 0.2, 5, 10), mat(paleta.piel), 'antebrazo_' + nombre, [0, -0.17, 0]));
    codo.add(pieza(new THREE.BoxGeometry(0.11, 0.13, 0.11), mat(0x202a30), 'guante_' + nombre, [0, -0.34, 0]));
    brazos[nombre] = { hombro, codo };
  }
  const piernas = {};
  for (const lado of [-1, 1]) {
    const nombre = lado < 0 ? 'izq' : 'der';
    const caderaLado = grupo('cadera_' + nombre, [lado * 0.13, -0.02, 0]); cadera.add(caderaLado);
    caderaLado.add(pieza(new THREE.CapsuleGeometry(0.095, 0.34, 5, 10), mat(paleta.uniforme), 'muslo_' + nombre, [0, -0.25, 0]));
    const rodilla = grupo('rodilla_' + nombre, [0, -0.5, 0]); caderaLado.add(rodilla);
    rodilla.add(pieza(new THREE.CapsuleGeometry(0.08, 0.32, 5, 10), mat(0x31424c), 'pantorrilla_' + nombre, [0, -0.22, 0]));
    rodilla.add(pieza(new THREE.BoxGeometry(0.15, 0.11, 0.26), mat(0x1b2328), 'bota_' + nombre, [0, -0.4, 0.04]));
    piernas[nombre] = { cadera: caderaLado, rodilla };
  }
  raiz.userData.articulaciones = { cadera, torso, cuello, cabeza, brazos, piernas };
  raiz.userData.altura = 1.78;
  raiz.userData.tipo = 'humanoide';
  return raiz;
}

export function crearVehiculo(opciones = {}) {
  const color = opciones.color || 0xb33a2f;
  const raiz = grupo('vehiculo');
  raiz.add(pieza(new THREE.BoxGeometry(2.05, 0.48, 1.05), mat(color, { metalness: 0.35, roughness: 0.4 }), 'carroceria', [0, 0.55, 0]));
  raiz.add(pieza(new THREE.BoxGeometry(1.02, 0.42, 0.9), mat(0x243038, { metalness: 0.2, roughness: 0.3 }), 'cabina', [-0.12, 0.96, 0]));
  raiz.add(pieza(new THREE.BoxGeometry(0.72, 0.18, 0.86), mat(0x94d7ff, { transparent: true, opacity: 0.55, roughness: 0.1 }), 'parabrisas', [-0.1, 1.02, 0]));
  const ruedas = [];
  for (const x of [-0.67, 0.67]) for (const z of [-0.55, 0.55]) {
    const rueda = pieza(new THREE.CylinderGeometry(0.31, 0.31, 0.22, 16), mat(0x14181b, { roughness: 0.95 }), 'rueda', [x, 0.31, z], [Math.PI / 2, 0, 0]);
    rueda.add(pieza(new THREE.CylinderGeometry(0.12, 0.12, 0.235, 12), mat(0x9aa4aa, { metalness: 0.7, roughness: 0.3 }), 'llanta', [0, 0, 0], [0, 0, 0]));
    raiz.add(rueda); ruedas.push(rueda);
  }
  raiz.add(pieza(new THREE.BoxGeometry(0.05, 0.12, 0.28), mat(0xffe7a3, { emissive: 0xffd166, emissiveIntensity: 1.1 }), 'faro', [1.035, 0.62, 0.32]));
  raiz.add(pieza(new THREE.BoxGeometry(0.05, 0.12, 0.28), mat(0xff4d4d, { emissive: 0xff2222, emissiveIntensity: 0.9 }), 'piloto', [-1.035, 0.62, 0.32]));
  raiz.userData.ruedas = ruedas; raiz.userData.tipo = 'vehiculo';
  return raiz;
}

export function crearArbol(opciones = {}) {
  const semilla = opciones.semilla || 7; const r = rnd(semilla);
  const raiz = grupo('arbol');
  const alto = 2.2 + r() * 1.4;
  raiz.add(pieza(new THREE.CylinderGeometry(0.11, 0.17, alto * 0.55, 7), mat(0x5a4130, { roughness: 1 }), 'tronco', [0, alto * 0.275, 0]));
  for (let i = 0; i < 3; i++) {
    const radio = 0.72 - i * 0.17;
    raiz.add(pieza(new THREE.ConeGeometry(radio, alto * 0.42, 9), mat(i % 2 ? 0x2f6b4f : 0x3c7d59, { roughness: 0.9 }), 'copa_' + i, [0, alto * (0.55 + i * 0.12), 0]));
  }
  raiz.userData.tipo = 'arbol';
  return raiz;
}

export function crearEdificio(opciones = {}) {
  const ancho = opciones.ancho || 3.2, alto = opciones.alto || 4.5, fondo = opciones.fondo || 3.0;
  const raiz = grupo('edificio');
  raiz.add(pieza(new THREE.BoxGeometry(ancho, alto, fondo), mat(opciones.color || 0x8d9499, { roughness: 0.95 }), 'estructura', [0, alto / 2, 0]));
  const ventana = mat(0x2c4a5c, { emissive: 0x6fd3ff, emissiveIntensity: 0.18, metalness: 0.2, roughness: 0.25 });
  const columnas = Math.max(2, Math.floor(ancho / 1.1)), filas = Math.max(2, Math.floor(alto / 1.2));
  for (let f = 1; f < filas; f++) for (let c = 0; c < columnas; c++) {
    const x = -ancho / 2 + (c + 0.5) * (ancho / columnas);
    raiz.add(pieza(new THREE.BoxGeometry(ancho / columnas * 0.55, 0.5, 0.05), ventana, 'ventana', [x, f * (alto / filas), fondo / 2 + 0.03]));
  }
  raiz.add(pieza(new THREE.BoxGeometry(ancho + 0.16, 0.12, fondo + 0.16), mat(0x565e63), 'cornisa', [0, alto + 0.06, 0]));
  raiz.userData.tipo = 'edificio';
  return raiz;
}

export function crearCristal(opciones = {}) {
  const raiz = grupo('cristal');
  raiz.add(pieza(new THREE.OctahedronGeometry(opciones.radio || 0.24, 0), mat(opciones.color || 0x66f0d0, { emissive: opciones.color || 0x66f0d0, emissiveIntensity: 0.8, metalness: 0.15, roughness: 0.18 }), 'nucleo', [0, 0.42, 0]));
  raiz.add(pieza(new THREE.TorusGeometry(0.36, 0.018, 6, 24), mat(0xbafff0, { emissive: 0x6fffe0, emissiveIntensity: 0.5 }), 'aro', [0, 0.42, 0]));
  raiz.userData.tipo = 'cristal';
  return raiz;
}

/** Proyección de UV por caja para geometrías sin UV útil; no reemplaza un atlas de personaje. */
export function mapearUV(geometria, escala = 1) {
  if (!geometria.attributes.normal) geometria.computeVertexNormals();
  const pos = geometria.attributes.position, nor = geometria.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    let u, v;
    if (nx >= ny && nx >= nz) { u = pos.getZ(i); v = pos.getY(i); }
    else if (ny >= nx && ny >= nz) { u = pos.getX(i); v = pos.getZ(i); }
    else { u = pos.getX(i); v = pos.getY(i); }
    uv[i * 2] = u * escala + 0.5; uv[i * 2 + 1] = v * escala + 0.5;
  }
  geometria.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometria;
}

/** Textura procedural declarada: no descarga imágenes ni inventa assets remotos. */
export function crearTexturaProcedural(tipo = 'hormigon', opciones = {}) {
  const tam = opciones.tam || 256, base = opciones.color || '#8b8f91', semilla = opciones.semilla || 11;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = tam;
  const ctx = canvas.getContext('2d'); const r = rnd(semilla);
  ctx.fillStyle = base; ctx.fillRect(0, 0, tam, tam);
  if (tipo === 'metal' || tipo === 'panel') {
    for (let y = 0; y < tam; y += 32) { ctx.fillStyle = y % 64 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.10)'; ctx.fillRect(0, y, tam, 2); }
    for (let i = 0; i < 400; i++) { ctx.fillStyle = 'rgba(255,255,255,' + (r() * 0.05).toFixed(3) + ')'; ctx.fillRect(r() * tam, r() * tam, 1 + r() * 2, 1); }
    ctx.strokeStyle = 'rgba(20,24,28,.5)'; ctx.lineWidth = 2; ctx.strokeRect(2, 2, tam - 4, tam - 4);
  } else if (tipo === 'tela') {
    for (let i = 0; i < tam; i += 4) { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(i, 0, 1, tam); ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(0, i, tam, 1); }
  } else if (tipo === 'madera') {
    for (let i = 0; i < 80; i++) { ctx.strokeStyle = 'rgba(55,32,18,' + (0.04 + r() * 0.12).toFixed(3) + ')'; ctx.lineWidth = 1 + r() * 3; ctx.beginPath(); const y = r() * tam; ctx.moveTo(0, y); ctx.bezierCurveTo(tam * .3, y + r() * 16 - 8, tam * .7, y + r() * 16 - 8, tam, y); ctx.stroke(); }
  } else {
    for (let i = 0; i < 2200; i++) { const g = 90 + Math.floor(r() * 80); ctx.fillStyle = 'rgba(' + g + ',' + g + ',' + g + ',' + (r() * 0.22).toFixed(2) + ')'; ctx.fillRect(r() * tam, r() * tam, 1 + r() * 3, 1 + r() * 3); }
    for (let i = 0; i < 40; i++) { ctx.fillStyle = 'rgba(40,42,43,.10)'; ctx.beginPath(); ctx.arc(r() * tam, r() * tam, 2 + r() * 9, 0, 6.283); ctx.fill(); }
  }
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace; textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  textura.anisotropy = opciones.anisotropy || 4; textura.needsUpdate = true;
  textura.userData = { tipo, semilla, generada: true };
  return textura;
}

export function aplicarTextura(malla, textura, repeticion = [2, 2]) {
  if (!textura) return malla;
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  textura.repeat.set(repeticion[0], repeticion[1]);
  textura.colorSpace = THREE.SRGBColorSpace;
  const materiales = Array.isArray(malla.material) ? malla.material : [malla.material];
  for (const m of materiales) { m.map = textura; m.color.set(0xffffff); m.needsUpdate = true; }
  return malla;
}

/** LOD real: detalle completo, poda de piezas pequeñas y silueta de bajo coste. */
export function crearLOD(objeto, distancias = [14, 30]) {
  const lod = new THREE.LOD();
  lod.addLevel(objeto, 0);
  const medio = objeto.clone(true);
  medio.traverse((n) => { if (n.name && /visor|barbilla|guante|bota|aro/.test(n.name)) n.visible = false; });
  lod.addLevel(medio, distancias[0]);
  const caja = new THREE.Box3().setFromObject(objeto); const tam = caja.getSize(new THREE.Vector3());
  const bajo = new THREE.Mesh(new THREE.CapsuleGeometry(Math.max(0.18, tam.x * 0.22), Math.max(0.5, tam.y * 0.45), 4, 8), mat(0x2f4a5a));
  bajo.position.y = tam.y * 0.5; bajo.name = 'lod_bajo';
  lod.addLevel(bajo, distancias[1]);
  return lod;
}

export function estimarTriangulos(objeto) {
  let n = 0; objeto.traverse((o) => { if (o.isMesh && o.geometry) { const g = o.geometry; n += g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0); } }); return Math.round(n);
}

/** Memoria local de recetas: puntúa variantes con FPS y triángulos observados. */
const CLAVE_MEMORIA = 'cerebronico.mallas.r14';
export function leerMemoriaMallas() { try { return JSON.parse(localStorage.getItem(CLAVE_MEMORIA) || '{}'); } catch { return {}; } }
export function registrarRendimiento(tipo, variante, datos) {
  const memoria = leerMemoriaMallas(); const clave = tipo + ':' + variante;
  const prev = memoria[clave] || { muestras: 0, fps: 0, triangulos: 0 };
  const muestras = prev.muestras + 1;
  memoria[clave] = { muestras, fps: (prev.fps * prev.muestras + Number(datos.fps || 0)) / muestras, triangulos: Number(datos.triangulos || prev.triangulos || 0), actualizado: Date.now() };
  try { localStorage.setItem(CLAVE_MEMORIA, JSON.stringify(memoria)); } catch {}
  return memoria[clave];
}
export function recomendarVariante(tipo, presupuesto = 90000) {
  const memoria = leerMemoriaMallas(); const candidatos = Object.entries(memoria).filter(([k]) => k.startsWith(tipo + ':')).map(([k, v]) => ({ variante: k.split(':')[1], ...v })).filter(v => v.triangulos <= presupuesto);
  candidatos.sort((a, b) => (b.fps / Math.max(1, b.triangulos)) - (a.fps / Math.max(1, a.triangulos)));
  return candidatos[0] ? candidatos[0].variante : null;
}

export function crearPorReceta(tipo, opciones = {}) {
  if (tipo === 'humanoide') return crearHumanoide(opciones);
  if (tipo === 'vehiculo') return crearVehiculo(opciones);
  if (tipo === 'arbol') return crearArbol(opciones);
  if (tipo === 'edificio') return crearEdificio(opciones);
  if (tipo === 'cristal') return crearCristal(opciones);
  throw new Error('Receta de malla desconocida: ' + tipo);
}
`;

export const CATALOGO_RECETAS_R14 = [
  { id: 'humanoide', titulo: 'Personaje articulado 1,78 m', piezas: 24, uso: 'Tercera/primera persona, NPC, multijugador local.' },
  { id: 'vehiculo', titulo: 'Vehículo con ruedas animables', piezas: 12, uso: 'Carreras, exploración, persecuciones.' },
  { id: 'arbol', titulo: 'Árbol de tres copas', piezas: 4, uso: 'Vegetación con LOD e instancing.' },
  { id: 'edificio', titulo: 'Edificio modular con ventanas emisivas', piezas: 12, uso: 'Arena urbana, exploración, cobertura.' },
  { id: 'cristal', titulo: 'Objetivo coleccionable', piezas: 2, uso: 'Misiones, puntuación, brújula.' }
];
