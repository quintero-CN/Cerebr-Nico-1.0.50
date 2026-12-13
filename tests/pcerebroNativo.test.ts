/**
 * pcerebroNativo · el adaptador, con el proyecto simulado
 * Todo inyectado: puente falso, fetch falso, reloj falso. Sin red, sin disco,
 * sin Ollama. Lo que se prueba es lo que puede romper en producción: que el
 * contrato del modelo se traduzca al del ejecutor, que los permisos y la
 * cancelación se consulten ANTES de tocar el puente, y que el bucle no deje la
 * UI muda mientras el 0,8B piensa.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { aIntencionPCerebro, ESQUEMA_ACCION, PERMISOS_TURNO_AUTORIZADO } from '../server/pcerebroAgente';
import { ejecutarPCerebroNativo, cuerpoDeAccion, esTurnoLocal, type DepsNativo, type EventoProgreso } from '../server/pcerebroNativo';

const accion = (a: any) => a;

function deps(extra: Partial<DepsNativo> = {}) {
  const llamadas: { ruta: string; cuerpo: any }[] = [];
  const eventos: EventoProgreso[] = [];
  const base: DepsNativo = {
    puente: async (ruta, cuerpo) => {
      llamadas.push({ ruta, cuerpo });
      if (ruta === '/api/fs/read') return { ok: true, content: (cuerpo as any)?.path?.includes('notas') ? 'uno\ndos' : 'hola' };
      if (ruta === '/api/fs/list') return { ok: true, items: [{ name: 'a.txt' }, { name: 'obra', isDirectory: true }] };
      return { ok: true };
    },
    resolverRuta: (raw, raiz) => {
      if (/\.\./.test(raw)) throw new Error('La ruta intenta salir de la raíz.');
      return raw.includes(':') ? raw : raiz + '/' + raw.replace(/^[./\\]+/, '');
    },
    bloqueo: () => null,
    cancelado: () => false,
    progreso: (e) => eventos.push(e),
    ...extra,
  };
  return { base, llamadas, eventos };
}

const respuesta = (obj: unknown) => async () =>
  ({ ok: true, status: 200, json: async () => ({ message: { content: JSON.stringify(obj) } }) }) as any;

test('esTurnoLocal reconoce local por proveedor o por modelo', () => {
  assert.equal(esTurnoLocal('ollama', 'x'), true);
  assert.equal(esTurnoLocal(undefined, 'cerebronico-pcerebro:0.8b'), true);
  assert.equal(esTurnoLocal(undefined, 'huihui_ai/qwen3.5-abliterated:0.8B'), true);
  assert.equal(esTurnoLocal('openai', 'gpt-4o'), false);
  assert.equal(esTurnoLocal('openrouter', 'meta/llama-3'), false);
});

test('el contrato del modelo se traduce al del ejecutor', () => {
  assert.deepEqual(aIntencionPCerebro({ accion: 'listar', args: { ruta: 'Desktop' } }), { intent: 'list', path: 'Desktop' });
  assert.deepEqual(aIntencionPCerebro({ accion: 'escribir', args: { ruta: 'n.txt', texto: 'hola' } }), { intent: 'write', path: 'n.txt', content: 'hola' });
  assert.deepEqual(aIntencionPCerebro({ accion: 'crear_carpeta', args: { ruta: 'obra' } }), { intent: 'mkdir', path: 'obra' });
  assert.deepEqual(aIntencionPCerebro({ accion: 'ejecutar', args: { comando: 'dir', cwd: 'C:/x' } }), { intent: 'exec', path: 'C:/x', command: 'dir' });
  assert.deepEqual(aIntencionPCerebro({ accion: 'web', args: { url: 'https://a.b' } }), { intent: 'inspectweb', path: 'https://a.b' });
  assert.equal(aIntencionPCerebro({ accion: 'responder', args: { texto: 'hola' } }), null);
});

test('cuerpoDeAccion usa las rutas reales del puente', () => {
  assert.deepEqual(cuerpoDeAccion({ accion: 'listar', args: { ruta: 'x' } }, 'C:/x'), { ruta: '/api/fs/list', cuerpo: { path: 'C:/x' } });
  assert.deepEqual(cuerpoDeAccion({ accion: 'escribir', args: { ruta: 'x', texto: 't' } }, 'C:/f'), { ruta: '/api/fs/write', cuerpo: { path: 'C:/f', content: 't' } });
  assert.deepEqual(cuerpoDeAccion({ accion: 'ejecutar', args: { comando: 'dir' } }, 'C:/p'), { ruta: '/api/exec', cuerpo: { command: 'dir', cwd: 'C:/p' } });
  assert.equal(cuerpoDeAccion({ accion: 'responder', args: { texto: 'x' } }, 'C:/p'), null);
});

test('local: pide con think:false, esquema y contexto acotado', async () => {
  let visto: any = null;
  const { base } = deps({
    fetchLocal: async (_u, init) => { visto = JSON.parse(String(init.body)); return (await respuesta({ accion: 'responder', args: { texto: 'ok' } })()) as any; },
  });
  const r = await ejecutarPCerebroNativo('hola', base, { raiz: 'C:/p', proveedor: 'ollama', modelo: 'cerebronico-pcerebro:0.8b' });
  assert.ok(visto);
  assert.equal(visto.think, false);
  assert.equal(visto.stream, true);
  assert.deepEqual(visto.format, ESQUEMA_ACCION);
  assert.equal(visto.options.num_ctx, 4096, 'el bucle local usa 4096, no 8192');
  assert.equal(visto.options.temperature, 0);
  assert.equal(r?.texto, 'ok');
});

test('sin acción válida devuelve null para que siga el flujo normal', async () => {
  const { base } = deps({
    fetchLocal: async () => ({ ok: true, status: 200, json: async () => ({ message: { content: 'no sé' } }) }) as any,
  });
  const r = await ejecutarPCerebroNativo('hola', base, { raiz: 'C:/p', proveedor: 'ollama' });
  assert.equal(r, null);
});

test('turno bloqueado no consulta al modelo ni al puente', async () => {
  let pidio = false;
  const { base, llamadas } = deps({
    bloqueo: () => 'otro turno en curso',
    fetchLocal: async () => { pidio = true; return (await respuesta({ accion: 'responder', args: { texto: 'x' } })()) as any; },
  });
  const r = await ejecutarPCerebroNativo('hola', base, { raiz: 'C:/p', proveedor: 'ollama' });
  assert.equal(r, null);
  assert.equal(pidio, false);
  assert.equal(llamadas.length, 0);
});

test('cancelación a mitad del bucle corta antes del siguiente puente', async () => {
  let n = 0;
  const { base, llamadas } = deps({
    cancelado: () => n > 0,
    fetchLocal: async () => {
      n += 1;
      return (await respuesta({ accion: 'listar', args: { ruta: 'Desktop' } })()) as any;
    },
  });
  const r = await ejecutarPCerebroNativo('listá', base, { raiz: 'C:/p', proveedor: 'ollama', maxPasos: 3 });
  assert.ok(llamadas.length <= 1, 'no debe seguir tocando el puente tras cancelar');
  assert.ok(r);
});

test('escritura sin texto se rechaza antes del puente', async () => {
  const { base, llamadas } = deps({
    fetchLocal: async () => (await respuesta({ accion: 'escribir', args: { ruta: 'n.txt', texto: '   ' } })()) as any,
  });
  await ejecutarPCerebroNativo('escribí', base, { raiz: 'C:/p', proveedor: 'ollama', maxPasos: 1,permisos:{escritura:true,borrado:false,ejecucion:false} });
  assert.equal(llamadas.filter((l) => l.ruta === '/api/fs/write').length, 0);
});

test('ruta que escapa se rechaza sin llamar al puente', async () => {
  const { base, llamadas } = deps({
    fetchLocal: async () => (await respuesta({ accion: 'leer', args: { ruta: '../../etc/passwd' } })()) as any,
  });
  await ejecutarPCerebroNativo('leé', base, { raiz: 'C:/p', proveedor: 'ollama', maxPasos: 1 });
  assert.equal(llamadas.filter((l) => l.ruta === '/api/fs/read').length, 0);
});

test('permisos: borrar apagado no llega al puente', async () => {
  const { base, llamadas } = deps({
    fetchLocal: async () => (await respuesta({ accion: 'borrar', args: { ruta: 'C:/x.txt' } })()) as any,
  });
  await ejecutarPCerebroNativo('borrá', base, {
    raiz: 'C:/p', proveedor: 'ollama', maxPasos: 1,
    permisos: { escritura: true, borrado: false, ejecucion: false },
  });
  assert.equal(llamadas.filter((l) => l.ruta === '/api/fs/delete').length, 0);
});

test('turno autorizado no concede borrado automáticamente', async () => {
  const { base, llamadas } = deps({
    fetchLocal: async () => (await respuesta({ accion: 'borrar', args: { ruta: 'C:/x.txt' } })()) as any,
  });
  await ejecutarPCerebroNativo('borrá', base, { raiz: 'C:/p', proveedor: 'ollama', maxPasos: 1, permisos: PERMISOS_TURNO_AUTORIZADO });
  assert.equal(llamadas.filter((l) => l.ruta === '/api/fs/delete').length, 0);
});

test('escribir verifica releyendo y no declara escrito lo que no coincide', async () => {
  let escrito = '';
  const { base } = deps({
    puente: async (ruta, cuerpo) => {
      if (ruta === '/api/fs/write') { escrito = String((cuerpo as any).content); return { ok: true }; }
      if (ruta === '/api/fs/read') return { ok: true, content: 'otra cosa' };
      if (ruta === '/api/fs/list') return {ok:true,items:[]};
      return { ok: true };
    },
    fetchLocal: async () => (await respuesta({ accion: 'escribir', args: { ruta: 'n.txt', texto: 'hola' } })()) as any,
  });
  const r = await ejecutarPCerebroNativo('escribí', base, { raiz: 'C:/p', proveedor: 'ollama', maxPasos: 1,permisos:{escritura:true,borrado:false,ejecucion:false} });
  assert.equal(escrito, 'hola');
  assert.match(r!.texto, /sin verificación/);
});

test('listar devuelve los nombres con marca de carpeta', async () => {
  const { base } = deps({
    fetchLocal: async () => (await respuesta({ accion: 'listar', args: { ruta: 'Desktop' } })()) as any,
  });
  const r = await ejecutarPCerebroNativo('listá', base, { raiz: 'C:/p', proveedor: 'ollama', maxPasos: 1 });
  assert.match(r!.texto, /a\.txt/);
  assert.match(r!.texto, /obra\//);
});

test('emite progreso en inicio, paso y fin', async () => {
  const { base, eventos } = deps({
    fetchLocal: async () => (await respuesta({ accion: 'listar', args: { ruta: 'Desktop' } })()) as any,
  });
  await ejecutarPCerebroNativo('listá', base, { raiz: 'C:/p', proveedor: 'ollama', maxPasos: 1 });
  const tipos = eventos.map((e) => e.tipo);
  assert.equal(tipos[0], 'inicio');
  assert.ok(tipos.includes('paso'));
  assert.ok(tipos.includes('fin'));
});

test('la UI rota no tumba el turno', async () => {
  const { base } = deps({
    progreso: () => { throw new Error('engine caído'); },
    fetchLocal: async () => (await respuesta({ accion: 'responder', args: { texto: 'ok' } })()) as any,
  });
  const r = await ejecutarPCerebroNativo('hola', base, { raiz: 'C:/p', proveedor: 'ollama' });
  assert.equal(r?.texto, 'ok');
});

test('cloud usa razonarCloud y no toca fetch local', async () => {
  let local = false;
  const { base } = deps({
    fetchLocal: async () => { local = true; throw new Error('no debía'); },
    razonarCloud: async () => JSON.stringify({ accion: 'responder', args: { texto: 'desde la nube' } }),
  });
  const r = await ejecutarPCerebroNativo('hola', base, { raiz: 'C:/p', proveedor: 'openai', modelo: 'gpt-4o' });
  assert.equal(local, false);
  assert.equal(r?.texto, 'desde la nube');
});

test('cloud sin invocador corta con motivo, no revienta', async () => {
  const { base, eventos } = deps();
  const r = await ejecutarPCerebroNativo('hola', base, { raiz: 'C:/p', proveedor: 'openai', modelo: 'gpt-4o' });
  assert.equal(r?.estado, 'cortado');
  assert.match(r!.texto, /estado: cortado|Proveedor cloud|cloud sin invocador/i);
  assert.ok(eventos.some((e) => e.tipo === 'fin'));
});

test('web sin inspector se rechaza en vez de inventarse', async () => {
  const { base } = deps({
    fetchLocal: async () => (await respuesta({ accion: 'web', args: { url: 'https://x.y' } })()) as any,
  });
  const r = await ejecutarPCerebroNativo('abrí', base, { raiz: 'C:/p', proveedor: 'ollama', maxPasos: 1 });
  assert.match(r!.texto, /Inspección web no disponible/);
});
