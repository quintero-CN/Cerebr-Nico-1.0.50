import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { sePuedeRepetir, esperaEntreIntentos, esFalloDeTransporte, pedirAlPuente } from '../server/puenteCliente';

const respuesta = (cuerpo: string, status = 200) => new Response(cuerpo, { status });
const caida = (codigo = 'ECONNRESET') => { const e: any = new Error('fetch failed'); e.code = codigo; return e; };

// ── 1 · La política: qué se puede repetir y qué no ──────────────────────────
test('exec y delete NUNCA se repiten; leer, listar, info y escribir sí', () => {
  assert.equal(sePuedeRepetir('/api/exec'), false);
  assert.equal(sePuedeRepetir('/api/fs/delete'), false);
  for (const ruta of ['/api/health', '/api/pc/info', '/api/fs/read', '/api/fs/list', '/api/fs/write']) {
    assert.equal(sePuedeRepetir(ruta), true, ruta);
  }
});

test('la espera es corta y crece: el puente que vuelve, vuelve en segundos', () => {
  assert.deepEqual([0, 1, 2, 5].map(esperaEntreIntentos), [120, 350, 800, 800]);
  assert.ok(esperaEntreIntentos(0) < 1000 && esperaEntreIntentos(2) <= 800);
});

test('transporte sí se reconoce como caída; el aborto del turno NO', () => {
  assert.equal(esFalloDeTransporte(caida('ECONNREFUSED')), true);
  assert.equal(esFalloDeTransporte(caida('ECONNRESET')), true);
  assert.equal(esFalloDeTransporte(new Error('fetch failed')), true);
  assert.equal(esFalloDeTransporte(new Error('socket hang up')), true);
  const abort: any = new Error('This operation was aborted'); abort.name = 'AbortError';
  assert.equal(esFalloDeTransporte(abort), false, 'Detener no es caída del puente');
  assert.equal(esFalloDeTransporte(new Error('HTTP 400')), false);
});

// ── 2 · El caso real: «el puente falló un instante» ─────────────────────────
test('un corte de un instante no rompe el pedido: reintenta y devuelve el dato', async () => {
  let n = 0;
  const fetchImpl = (async () => { n++; if (n === 1) throw caida(); return respuesta('{"ok":true,"residenteMb":123}'); }) as any;
  const r = await pedirAlPuente({ url: 'http://127.0.0.1:5000', path: '/api/pc/info', token: 't', fetchImpl, dormir: async () => {}, log: () => {} });
  assert.equal(r.ok, true);
  assert.equal(r.intentos, 2);
  assert.equal(r.datos.residenteMb, 123);
  assert.equal(n, 2);
});

test('antes del segundo intento se re-asegura el puente UNA sola vez', async () => {
  let n = 0, reparaciones = 0;
  const fetchImpl = (async () => { n++; if (n <= 2) throw caida('ECONNREFUSED'); return respuesta('{"ok":true}'); }) as any;
  const r = await pedirAlPuente({ url: 'http://127.0.0.1:5000', path: '/api/health', token: 't', fetchImpl, dormir: async () => {}, log: () => {}, reparar: async () => { reparaciones++; } });
  assert.equal(r.ok, true, 'al tercer intento el puente ya respondió');
  assert.equal(r.intentos, 3);
  assert.equal(reparaciones, 1, 'reparar no es un bucle');
});

test('exec caído se informa en el PRIMER intento: dos veces es ejecutar dos veces', async () => {
  let n = 0;
  const fetchImpl = (async () => { n++; throw caida(); }) as any;
  const r = await pedirAlPuente({ url: 'http://127.0.0.1:5000', path: '/api/exec', token: 't', fetchImpl, dormir: async () => {}, log: () => {} });
  assert.equal(r.ok, false);
  assert.equal(r.intentos, 1);
  assert.equal(n, 1);
  assert.match(r.error || '', /Puente 5000 no disponible/);
});

test('5xx repetible reintenta; 4xx no (el pedido estaba mal, no el puente)', async () => {
  let n = 0;
  const cinco = (async () => { n++; return n === 1 ? respuesta('{"error":"boom"}', 503) : respuesta('{"ok":true}'); }) as any;
  const r1 = await pedirAlPuente({ url: 'http://127.0.0.1:5000', path: '/api/fs/list', token: 't', fetchImpl: cinco, dormir: async () => {}, log: () => {} });
  assert.equal(r1.ok, true);
  assert.equal(r1.intentos, 2);
  let m = 0;
  const cuatro = (async () => { m++; return respuesta('{"error":"ruta no permitida"}', 403); }) as any;
  const r2 = await pedirAlPuente({ url: 'http://127.0.0.1:5000', path: '/api/fs/list', token: 't', fetchImpl: cuatro, dormir: async () => {}, log: () => {} });
  assert.equal(r2.ok, false);
  assert.equal(r2.error, 'ruta no permitida');
  assert.equal(m, 1);
});

test('Detener corta el reintento en vez de insistir contra el puerto', async () => {
  const control = new AbortController(); control.abort();
  let n = 0;
  const fetchImpl = (async () => { n++; throw caida(); }) as any;
  const r = await pedirAlPuente({ url: 'http://127.0.0.1:5000', path: '/api/pc/info', token: 't', fetchImpl, senal: control.signal, dormir: async () => {}, log: () => {} });
  assert.equal(r.ok, false);
  assert.equal(n, 0);
});

// ── 3 · El cable: si alguien lo desenchufa, la suite se pone roja ────────────
test('el puente habla HTTP/1.1 con keep-alive y una sola salida JSON', () => {
  const py = fs.readFileSync('agent_bridge_5000.py', 'utf8');
  assert.match(py, /protocol_version = "HTTP\/1\.1"/, 'sin HTTP/1.1 cada petición abre y cierra un socket');
  assert.match(py, /timeout = 65/, 'keep-alive sí, socket colgado para siempre no');
  assert.equal(py.match(/send_response\(/g)?.length, 1, 'una sola salida: si alguna respuesta no pone Content-Length, HTTP/1.1 cuelga el cliente');
  assert.ok(py.includes('self.send_header("Content-Length"'));
});

test('server.ts delega en el cliente y repara antes del segundo intento', () => {
  const s = fs.readFileSync('server.ts', 'utf8');
  assert.ok(s.includes('pedirAlPuente({'));
  assert.ok(s.includes('reparar: async () =>'));
  assert.ok(!s.includes('const res = await fetch(`${BRIDGE_URL}${path}`'), 'el intento suelto ya no existe');
  assert.ok(s.includes('return r.ok ? r.datos : { ok: false, error: r.error }'));
});
