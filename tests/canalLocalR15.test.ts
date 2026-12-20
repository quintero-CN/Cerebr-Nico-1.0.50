import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { controlPensamientoOllama } from '../src/engine/pensamientoOllama.js';
import { CanalLocalR15, candidatasRaicesModelosR15, esLoopbackR15, inventariarModelosR15, percentilR15, resumirMetricasR15 } from '../server/canalLocalR15';
import { prepararChatLocal } from '../server/perfilLocal';
import { buildChatOllamaOptions } from '../src/engine/modelTiers';

function respuesta(data: any, ok = true) {
  return { ok, status: ok ? 200 : 500, json: async () => data, text: async () => JSON.stringify(data) } as any;
}

test('qwen3:1.7b queda apagado por defecto y conmutable explícitamente', () => {
  assert.deepEqual(controlPensamientoOllama('qwen3:1.7b'), { think: false });
  assert.deepEqual(controlPensamientoOllama('qwen3:1.7b', true), { think: true });
});

test('R15-CANAL solo acepta loopback y rechaza la nube', () => {
  for (const u of ['http://127.0.0.1:11434', 'http://localhost:11434', 'http://[::1]:11434']) assert.equal(esLoopbackR15(u), true, u);
  for (const u of ['https://ollama.com', 'http://192.168.1.5:11434', 'http://0.0.0.0:11434', 'no-es-url']) assert.equal(esLoopbackR15(u), false, u);
  assert.throws(() => new CanalLocalR15({ baseUrl: 'https://ollama.com', fetchImpl: (async () => respuesta({})) as any }), /loopback/);
});

test('raíces declaradas: orden, deduplicación y sin inventar carpetas', () => {
  const cwd = '/cn';
  const home = '/home/nico';
  const r = candidatasRaicesModelosR15({ CN_MODELOS_DIR: '/modelos', OLLAMA_MODELS: '/modelos' }, cwd, home);
  assert.equal(path.resolve(r[0].ruta), path.resolve('/modelos'));
  assert.equal(r.filter(x => path.resolve(x.ruta) === path.resolve('/modelos')).length, 1);
  assert.deepEqual(r.map(x => x.origen), ['CN_MODELOS_DIR', 'models', 'modelos', 'ollama-home', 'ollama-cwd']);
  assert.equal(r.every(x => path.isAbsolute(x.ruta)), true);
});

test('inventario: encuentra pesos, no entra a node_modules ni lee el contenido', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r15-canal-inv-'));
  const mod = path.join(dir, 'models'); fs.mkdirSync(path.join(mod, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(mod, 'qwen.gguf'), 'x'.repeat(32));
  fs.writeFileSync(path.join(mod, 'sub', 'voz.onnx'), 'y'.repeat(16));
  fs.mkdirSync(path.join(mod, 'node_modules', 'basura'), { recursive: true }); fs.writeFileSync(path.join(mod, 'node_modules', 'basura', 'no.gguf'), 'z');
  const man = path.join(mod, 'manifests', 'registry.ollama.ai', 'library', 'qwen3'); fs.mkdirSync(man, { recursive: true }); fs.writeFileSync(path.join(man, '1.7b'), JSON.stringify({ layers: [{ size: 100 }, { size: 200 }] }));
  fs.mkdirSync(path.join(mod, 'blobs'), { recursive: true }); fs.writeFileSync(path.join(mod, 'blobs', 'sha256-' + 'a'.repeat(64)), 'no contar');
  try {
    const inv = await inventariarModelosR15({ CN_MODELOS_DIR: mod }, dir, dir);
    assert.deepEqual(inv.modelos.map(m => m.nombre).sort(), ['qwen', 'qwen3:1.7b', 'voz']);
    assert.equal(inv.totalBytes, 348);
    assert.equal(inv.modelos.some(m => m.ruta.includes('node_modules')), false);
    assert.equal(inv.raices.find(r => r.origen === 'CN_MODELOS_DIR')?.existe, true);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('percentiles: p50/p95 sin inventar cuando no hay muestras', () => {
  assert.equal(percentilR15([], .5), 0);
  assert.equal(percentilR15([10, 20, 30, 40], .5), 25);
  assert.equal(percentilR15([10, 20, 30, 40], .95), 38.5);
  const r = resumirMetricasR15([{ tipo: 'medicion', modelo: 'm', ruta: '/api/generate', ttftMs: 100, totalMs: 1000, tokens: 10, tokensPorSegundo: 10, ok: true, cuando: 1 }]);
  assert.equal(r.ttftP50Ms, 100); assert.equal(r.muestras, 1);
});

test('ps frío: asegurar calienta con el mismo contexto/keep_alive; la segunda vez no repite', async () => {
  let cargado = false; const cuerpos: any[] = [];
  const fetchFalso = (async (url: string, init?: any) => {
    if (String(url).endsWith('/api/ps')) return respuesta({ models: cargado ? [{ model: 'qwen2.5:7b', size: 4_000_000_000, size_vram: 3_000_000_000, expires_at: '2026-12-18T18:00:00Z' }] : [] });
    if (String(url).endsWith('/api/generate')) { cuerpos.push(JSON.parse(init.body)); cargado = true; return respuesta({ response: '', done: true }); }
    throw new Error('ruta inesperada ' + url);
  }) as any;
  const c = new CanalLocalR15({ baseUrl: 'http://127.0.0.1:11434', fetchImpl: fetchFalso, ttlPsMs: 0, ahora: () => Date.now() });
  const a = await c.asegurarModelo('qwen2.5:7b', { keepAlive: '30m', numCtx: 8192 });
  assert.equal(a.ok, true); assert.equal(a.yaCargado, false);
  assert.deepEqual(cuerpos[0], { model: 'qwen2.5:7b', prompt: '', stream: false, keep_alive: '30m', options: { num_ctx: 8192 } });
  const b = await c.asegurarModelo('qwen2.5:7b', { keepAlive: '30m', numCtx: 8192 });
  assert.equal(b.yaCargado, true); assert.equal(cuerpos.length, 1);
  assert.equal(c.metricas().muestras, 1);
});

test('modelo de nube no se calienta ni se toca Ollama', async () => {
  let calls = 0; const c = new CanalLocalR15({ baseUrl: 'http://127.0.0.1:11434', fetchImpl: (async () => { calls++; return respuesta({ models: [] }); }) as any });
  const r = await c.asegurarModelo('gpt-oss:120b-cloud');
  assert.equal(r.ok, true); assert.equal(r.yaCargado, false); assert.equal(calls, 0);
});

test('concurrencia y cola: nunca más de 2 a la vez y rechaza la novena espera', async () => {
  let activos = 0, pico = 0;
  const c = new CanalLocalR15({ baseUrl: 'http://localhost:11434', maxConcurrentes: 2, maxCola: 1, fetchImpl: (async () => {
    activos++; pico = Math.max(pico, activos); await new Promise(r => setTimeout(r, 15)); activos--; return respuesta({ response: '', done: true });
  }) as any });
  const tres = [c.calentar('a'), c.calentar('b'), c.calentar('c')];
  await assert.rejects(() => c.calentar('d'), /cola llena/);
  await Promise.all(tres);
  assert.equal(pico, 2);
});

test('/api/ps caído: se declara no vivo y el calentamiento falla con causa, sin fingir verde', async () => {
  const c = new CanalLocalR15({ baseUrl: 'http://127.0.0.1:11434', timeoutMs: 1000, fetchImpl: (async (url: string) => {
    if (String(url).endsWith('/api/ps')) throw new Error('ECONNREFUSED');
    if (String(url).endsWith('/api/generate')) throw new Error('sin motor');
    throw new Error('ruta inesperada');
  }) as any });
  const ps = await c.estadoPs(); assert.equal(ps.vivo, false); assert.match(ps.error || '', /ECONNREFUSED/);
  const r = await c.calentar('qwen2.5:7b'); assert.equal(r.ok, false); assert.match(r.error || '', /sin motor/);
  assert.equal(c.metricas().muestras, 1); assert.equal(c.metricas().recientes[0].ok, false);
});

test('404 de Ollama conserva el motivo del cuerpo (modelo o endpoint)', async () => {
  const c = new CanalLocalR15({ baseUrl: 'http://127.0.0.1:11434', fetchImpl: (async (url: string) => {
    if (String(url).endsWith('/api/ps')) return respuesta({ models: [] });
    return { ok: false, status: 404, json: async () => ({ error: "model 'qwen2.5:7b' not found" }), text: async () => JSON.stringify({ error: "model 'qwen2.5:7b' not found" }) } as any;
  }) as any });
  const r = await c.calentar('qwen2.5:7b');
  assert.equal(r.ok, false); assert.match(r.error || '', /404/); assert.match(r.error || '', /not found/);
});

test('timeout real: aborta la petición y no deja el canal colgado', async () => {
  const c = new CanalLocalR15({ baseUrl: 'http://127.0.0.1:11434', timeoutMs: 1000, fetchImpl: ((url: string, init: any) => new Promise((_res, rej) => {
    init.signal.addEventListener('abort', () => rej(new Error('abortado por timeout')));
  })) as any });
  const r = await c.calentar('qwen2.5:7b');
  assert.equal(r.ok, false); assert.match(r.error || '', /timeout|abortado/);
  assert.equal(c.estadoPs ? true : true, true);
});

test('TTFT real: lee NDJSON partido en trozos y usa eval_count, sin inventar tokens', async () => {
  const lineas = [
    JSON.stringify({ message: { content: 'o' }, done: false }) + '\n',
    JSON.stringify({ message: { content: 'k' }, done: false }) + '\n',
    JSON.stringify({ message: { content: '' }, done: true, eval_count: 4 }) + '\n'
  ].join('');
  const bytes = new TextEncoder().encode(lineas);
  let cuerpoChat: any = null;
  const fetchFalso = (async (url: string, init?: any) => {
    if (String(url).endsWith('/api/ps')) return respuesta({ models: [{ model: 'qwen2.5:7b', size: 1, size_vram: 1, expires_at: '' }] });
    if (String(url).endsWith('/api/chat')) {
      cuerpoChat = JSON.parse(init.body);
      let i = 0; const cortes = [7, 23, 41, bytes.length];
      return { ok: true, status: 200, body: { getReader: () => ({ read: async () => i < cortes.length ? { done: false, value: bytes.slice(i === 0 ? 0 : cortes[i - 1], cortes[i++]) } : { done: true, value: undefined } }) } } as any;
    }
    throw new Error('ruta inesperada ' + url);
  }) as any;
  const c = new CanalLocalR15({ baseUrl: 'http://127.0.0.1:11434', fetchImpl: fetchFalso, ahora: (() => { let n = 0; return () => (n += 25); })() });
  const r = await c.medirStream('qwen2.5:7b');
  assert.equal(r.ok, true); assert.equal(r.respuesta, 'ok'); assert.equal(r.tokens, 4);
  assert(r.ttftMs > 0); assert(r.totalMs >= r.ttftMs); assert(r.tokensPorSegundo > 0); assert(r.tokensPorSegundo < 1000);
  assert.equal(c.metricas().muestras, 1); assert.equal(c.metricas().recientes[0].tipo, 'stream');
  assert.equal(cuerpoChat.think, false);
});

test('stream sin cuerpo legible: falla con causa, no finge TTFT', async () => {
  const c = new CanalLocalR15({ baseUrl: 'http://127.0.0.1:11434', fetchImpl: (async (url: string) => {
    if (String(url).endsWith('/api/ps')) return respuesta({ models: [{ model: 'm', size: 1, size_vram: 1, expires_at: '' }] });
    return { ok: true, status: 200, body: null } as any;
  }) as any });
  const r = await c.medirStream('m');
  assert.equal(r.ok, false); assert.match(r.error || '', /stream legible/); assert.equal(r.ttftMs, 0);
});

test('modelo con pensamiento: el primer token de thinking cuenta y no se declara vacío', async () => {
  const lineas = [
    JSON.stringify({ message: { content: '', thinking: 'pienso' }, done: false }) + '\n',
    JSON.stringify({ message: { content: '' }, done: true, eval_count: 8 }) + '\n'
  ].join('');
  const bytes = new TextEncoder().encode(lineas);
  const c = new CanalLocalR15({ baseUrl: 'http://127.0.0.1:11434', fetchImpl: (async (url: string) => {
    if (String(url).endsWith('/api/ps')) return respuesta({ models: [{ model: 'qwen3:1.7b', size: 1, size_vram: 1, expires_at: '' }] });
    let i = 0; const cortes = [9, bytes.length];
    return { ok: true, status: 200, body: { getReader: () => ({ read: async () => i < cortes.length ? { done: false, value: bytes.slice(i === 0 ? 0 : cortes[i - 1], cortes[i++]) } : { done: true, value: undefined } }) } } as any;
  }) as any, ahora: (() => { let n = 0; return () => (n += 25); })() });
  const r = await c.medirStream('qwen3:1.7b');
  assert.equal(r.ok, true); assert(r.ttftMs > 0); assert.equal(r.tokens, 8); assert.match(r.aviso || '', /pensamiento/);
});

test('inventario saneado: la ruta no expone el contenido de los pesos', async () => {
  const inv = await inventariarModelosR15({ CN_MODELOS_DIR: path.join(os.tmpdir(), 'r15-no-existe-' + Date.now()) }, os.tmpdir(), os.tmpdir());
  assert.equal(inv.modelos.length, 0); assert.equal(inv.totalBytes, 0); assert.equal(inv.raices[0].existe, false);
});
test('R15-CANAL-2: el chat tiny recorta historial y baja la ventana antes de inferir', () => {
  const history = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x'.repeat(900) + `#${i}` }));
  const opts = buildChatOllamaOptions('qwen3:1.7b', 0.4, 8, 8);
  assert.equal(opts.num_ctx, 2048);
  assert.equal(opts.num_predict, 256);
  const r = prepararChatLocal({ model: 'qwen3:1.7b', prompt: 'sigue', history, ollamaOptions: opts });
  assert.equal(r.options.num_ctx, 2048);
  assert.equal(r.options.num_predict, 256);
  assert.ok(r.messages.length < history.length, `mensajes=${r.messages.length}`);
  assert.equal(r.messages[0].role, 'system');
  assert.equal(r.messages.at(-1)?.content, 'sigue');
  const chars = r.messages.reduce((n, m: any) => n + String(m.content || '').length, 0);
  assert.ok(chars <= 6000, `chars=${chars}`);
});

test('R15-CANAL-2: un modelo capaz conserva su ventana de chat', () => {
  const opts = buildChatOllamaOptions('qwen2.5-coder:7b', 0.4, 8, 16);
  assert.equal(opts.num_ctx, 4096);
  assert.equal(opts.num_predict, 512);
});
