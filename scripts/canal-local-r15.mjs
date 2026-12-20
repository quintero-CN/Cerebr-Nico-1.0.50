#!/usr/bin/env node
/**
 * canal-local-r15.mjs — consola del canal local, sin abrir la interfaz.
 *
 *   node scripts/canal-local-r15.mjs estado
 *   node scripts/canal-local-r15.mjs modelos
 *   node scripts/canal-local-r15.mjs calentar qwen2.5:7b
 *   node scripts/canal-local-r15.mjs medir qwen2.5:7b
 *
 * Habla con el servidor de CerebroNico (no con Ollama directo) para que el
 * resultado sea el mismo que ve la app. CN_SERVIDOR permite cambiarlo.
 */
const base = String(process.env.CN_SERVIDOR || 'http://127.0.0.1:3000').replace(/\/$/, '');
const [comando = 'estado', modelo = ''] = process.argv.slice(2);
const rutas = {
  estado: ['GET', '/api/ollama/canal/estado'],
  modelos: ['GET', '/api/ollama/canal/modelos'],
  calentar: ['POST', '/api/ollama/canal/calentar'],
  medir: ['POST', '/api/ollama/canal/medir'],
};
if (!rutas[comando]) {
  console.error('Uso: node scripts/canal-local-r15.mjs [estado|modelos|calentar|medir] [modelo]');
  process.exit(2);
}
if ((comando === 'calentar' || comando === 'medir') && !modelo) {
  console.error(`Falta el modelo para ${comando}. Ejemplo: node scripts/canal-local-r15.mjs ${comando} qwen2.5:7b`);
  process.exit(2);
}
const [metodo, ruta] = rutas[comando];
try {
  const res = await fetch(base + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    ...(metodo === 'POST' ? { body: JSON.stringify({ modelo }) } : {}),
  });
  const texto = await res.text();
  let datos; try { datos = texto ? JSON.parse(texto) : {}; } catch { datos = { crudo: texto }; }
  console.log(JSON.stringify({ http: res.status, ...datos }, null, 2));
  if (!res.ok || datos.ok === false) process.exitCode = 1;
} catch (e) {
  console.error(`No pude hablar con ${base}: ${e?.message || e}`);
  console.error('¿Está CerebroNico abierto en esa dirección? CN_SERVIDOR=http://127.0.0.1:3000');
  process.exit(1);
}
