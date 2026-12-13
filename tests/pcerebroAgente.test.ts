/**
 * pcerebroAgente · pruebas del bucle para un 0,8B
 * No tocan red, disco, Ollama ni el puente: modelo y ejecutor son dobles.
 * Lo que se prueba es lo que un 0,8B rompe de verdad: JSON con prosa alrededor,
 * acciones inventadas, argumentos que faltan, repetición y cortes por permiso.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parsearAccion, extraerObjeto, bloqueoPorPermiso, huella,
  bucleAgente, PERMISOS_MINIMOS,
  type AccionPCerebro,
} from '../server/pcerebroAgente';

const obj = (s: string) => JSON.parse(s);

test('acepta JSON limpio', () => {
  const r = parsearAccion('{"accion":"listar","args":{"ruta":"Desktop"}}');
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.accion.args, { ruta: 'Desktop' });
});

test('acepta JSON con valla y con prosa alrededor', () => {
  const conValla = '```json\n{"accion":"leer","args":{"ruta":"a.txt"}}\n```';
  const conProsa = 'Claro, la acción es {"accion":"leer","args":{"ruta":"a.txt"}} y nada más.';
  for (const t of [conValla, conProsa]) {
    const r = parsearAccion(t);
    assert.equal(r.ok, true, t);
    if (r.ok) assert.equal(r.accion.accion, 'leer');
  }
});

test('rechaza sin JSON y acción desconocida', () => {
  assert.equal(parsearAccion('no sé qué hacer').ok, false);
  const r = parsearAccion('{"accion":"formatear_disco","args":{}}');
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.motivo, /accion-desconocida/);
});

test('recorta argumentos fuera de contrato y exige el imprescindible', () => {
  const r = parsearAccion('{"accion":"escribir","args":{"ruta":"n.txt","texto":"hola","sudo":"rm -rf"}}');
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.deepEqual(Object.keys(r.accion.args).sort(), ['ruta', 'texto']);
    assert.equal((r.accion.args as any).sudo, undefined);
  }
  const sinTexto = parsearAccion('{"accion":"escribir","args":{"ruta":"n.txt"}}');
  assert.equal(sinTexto.ok, false);
  if (!sinTexto.ok) assert.match(sinTexto.motivo, /falta-arg/);
});

test('acepta "action" como alias y normaliza mayúsculas', () => {
  const r = parsearAccion('{"action":"LISTAR","args":{"ruta":"."}}');
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.accion.accion, 'listar');
});

test('extraerObjeto ignora arreglos sueltos y basura', () => {
  assert.equal(extraerObjeto('[1,2,3]'), null);
  assert.equal(extraerObjeto(''), null);
  assert.deepEqual(extraerObjeto('x {"a":1} y'), { a: 1 });
});

test('los permisos se piden por acción, no por modelo', () => {
  const escribir: AccionPCerebro = { accion: 'escribir', args: { ruta: 'a', texto: 'b' } };
  const borrar: AccionPCerebro = { accion: 'borrar', args: { ruta: 'a' } };
  const ejecutar: AccionPCerebro = { accion: 'ejecutar', args: { comando: 'dir' } };
  const listar: AccionPCerebro = { accion: 'listar', args: {} };
  assert.match(bloqueoPorPermiso(escribir, PERMISOS_MINIMOS) || '', /escritura/);
  assert.match(bloqueoPorPermiso(borrar, PERMISOS_MINIMOS) || '', /borrado/);
  assert.match(bloqueoPorPermiso(ejecutar, { escritura: true, borrado: true, ejecucion: false }) || '', /ejecucion/);
  assert.equal(bloqueoPorPermiso(listar, PERMISOS_MINIMOS), null);
  assert.equal(bloqueoPorPermiso(escribir, { escritura: true, borrado: false, ejecucion: false }), null);
});

test('la huella distingue orden de argumentos', () => {
  assert.equal(
    huella({ accion: 'escribir', args: { texto: 'x', ruta: 'y' } }),
    huella({ accion: 'escribir', args: { ruta: 'y', texto: 'x' } }),
  );
  assert.notEqual(huella({ accion: 'leer', args: { ruta: 'a' } }), huella({ accion: 'leer', args: { ruta: 'b' } }));
});

test('bucle: responder termina sin ejecutar nada', async () => {
  const r = await bucleAgente('¿qué hora es?', {
    preguntar: async () => '{"accion":"responder","args":{"texto":"No tengo reloj."}}',
    ejecutar: async () => { throw new Error('no debía ejecutarse'); },
  });
  assert.equal(r.estado, 'completado');
  assert.equal(r.respuestaFinal, 'No tengo reloj.');
  assert.equal(r.pasos.length, 0);
});

test('bucle: una acción sin permiso corta antes de ejecutar', async () => {
  let llamado = false;
  const r = await bucleAgente('borrá todo', {
    preguntar: async () => '{"accion":"borrar","args":{"ruta":"C:/"}}',
    ejecutar: async () => { llamado = true; return { ok: true, salida: '' }; },
  });
  assert.equal(llamado, false);
  assert.equal(r.estado, 'cortado');
  assert.match(r.motivo, /borrado/);
});

test('bucle: sin acción válida no inventa nada', async () => {
  const r = await bucleAgente('hola', {
    preguntar: async () => 'No puedo ayudarte con eso.',
    ejecutar: async () => ({ ok: true, salida: '' }),
  });
  assert.equal(r.estado, 'sin-accion');
  assert.equal(r.pasos.length, 0);
});

test('bucle: acumula observaciones y respeta el tope de pasos', async () => {
  const vistas: string[] = [];
  const r = await bucleAgente('listá Desktop', {
    preguntar: async (ctx) => {
      vistas.push(ctx);
      return `{"accion":"listar","args":{"ruta":"Desktop/${vistas.length}"}}`;
    },
    ejecutar: async () => ({ ok: true, salida: 'a.txt\nb.txt' }),
    maxPasos: 2,
  });
  assert.equal(r.estado, 'limite');
  assert.equal(r.pasos.length, 2);
  assert.match(vistas[1], /HECHO HASTA AHORA/);
  assert.match(vistas[1], /a\.txt/);
});

test('bucle: la misma acción repetida corta el bucle', async () => {
  const r = await bucleAgente('leelo', {
    preguntar: async () => '{"accion":"leer","args":{"ruta":"a.txt"}}',
    ejecutar: async () => ({ ok: true, salida: 'contenido' }),
    maxPasos: 5,
    maxRepeticiones: 1,
  });
  assert.equal(r.estado, 'cortado');
  assert.match(r.motivo, /accion-repetida/);
  assert.equal(r.pasos.length, 1);
});

test('bucle: el modelo que no responde corta con motivo, no con excepción', async () => {
  const r = await bucleAgente('x', {
    preguntar: async () => { throw new Error('ECONNREFUSED'); },
    ejecutar: async () => ({ ok: true, salida: '' }),
  });
  assert.equal(r.estado, 'cortado');
  assert.match(r.motivo, /modelo-no-respondio/);
});

test('bucle: el ejecutor que lanza se convierte en paso fallido', async () => {
  const r = await bucleAgente('x', {
    preguntar: async () => '{"accion":"listar","args":{"ruta":"."}}',
    ejecutar: async () => { throw new Error('puente caído'); },
    maxPasos: 1,
  });
  assert.equal(r.pasos.length, 1);
  assert.equal(r.pasos[0].ejecucion.ok, false);
  assert.match(r.pasos[0].ejecucion.salida, /puente caído/);
});

test('la traza deja una línea por paso, sin secretos', async () => {
  const lineas: string[] = [];
  await bucleAgente('x', {
    preguntar: async () => '{"accion":"leer","args":{"ruta":"secreto.txt"}}',
    ejecutar: async () => ({ ok: false, salida: 'EACCES' }),
    maxPasos: 1,
    traza: (l) => lineas.push(l),
  });
  assert.ok(lineas.some((l) => /paso=1 accion=leer ok=false/.test(l)));
  assert.ok(!lineas.join(' ').includes('secreto.txt'), 'la traza no debe repetir rutas del usuario');
});
