import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CARPETAS_PERMITIDAS, INTENTS_SEGUROS, PCEREBRO_TOOL_SPEC, aAccion, autorizaVacioExplicito,
  construirPrompt, detectarContenido, interpretar, nombreSeguro, proponerPCerebro,
} from '../server/pcerebroCerebro.ts';
import type { Contenido } from '../server/pcerebroCerebro.ts';
import { resolverDestinoPCerebro } from '../server/pcerebro.ts';

const INFO = {
  desktop: 'C:\\Users\\BirdBox\\Desktop',
  documents: 'C:\\Users\\BirdBox\\Documents',
  downloads: 'C:\\Users\\BirdBox\\Downloads',
  temp: 'C:\\Users\\BirdBox\\AppData\\Local\\Temp',   // existe en el puente, NO permitida
  ok: true,
};
const puente = async () => INFO;
const json = (o: unknown) => JSON.stringify(o);
const T = (texto: string): Contenido => ({ tipo: 'texto', texto });
const propone = (o: unknown, contenido?: Contenido) =>
  proponerPCerebro('guardá una nota en el escritorio', { puente, razonar: async () => json(o), contenido });

test('write con texto: la acción pasa por el resolver REAL y queda confinada', async () => {
  const s = await propone({ tipo: 'accion', intent: 'write', carpeta: 'Desktop', nombre: 'nota.txt' }, T('hola'));
  assert.equal(s?.tipo, 'accion');
  const a = aAccion(s!)!;
  assert.equal(a.path, 'Desktop\\nota.txt');
  assert.equal(resolverDestinoPCerebro(a.path, INFO), 'C:\\Users\\BirdBox\\Desktop\\nota.txt');
});

test('list sin nombre: la raíz que produce aAccion la acepta el resolver real', async () => {
  const s = await propone({ tipo: 'accion', intent: 'list', carpeta: 'Desktop' });
  const a = aAccion(s!)!;
  assert.equal(a.path, 'Desktop\\');
  const destino = resolverDestinoPCerebro(a.path, INFO);
  assert.equal(destino.replace(/[\\/]+$/, ''), 'C:\\Users\\BirdBox\\Desktop');
});

test('el resolver real sigue confinando y rechazando lo que escapa', async () => {
  assert.equal(resolverDestinoPCerebro('Documents\\sub\\a.txt', INFO), 'C:\\Users\\BirdBox\\Documents\\sub\\a.txt');
  assert.throws(() => resolverDestinoPCerebro('Desktop\\..\\..\\Windows\\x.dll', INFO));
});

test('carpeta fuera de la lista cerrada se rechaza aunque el puente la conozca', async () => {
  const s = await propone({ tipo: 'accion', intent: 'write', carpeta: 'temp', nombre: 'a.txt' }, T('x'));
  assert.equal(s?.tipo, 'aclaracion');
  assert.equal((s as any).regla, 'carpeta-fuera-de-lista');
});

test('sin contenido declarado pide aclaración en vez de escribir vacío', async () => {
  const s = await propone({ tipo: 'accion', intent: 'write', carpeta: 'Desktop', nombre: 'a.txt' });
  assert.equal(s?.tipo, 'aclaracion');
  assert.equal((s as any).regla, 'falta-contenido');
});

test('vacío explícito se acepta y se marca (camino completable)', async () => {
  const s = await propone({ tipo: 'accion', intent: 'write', carpeta: 'Desktop', nombre: 'a.txt' }, { tipo: 'vacio' });
  assert.equal(s?.tipo, 'accion');
  assert.equal((s as any).regla, 'vacio-explicito');
  assert.equal(aAccion(s!)?.content, '');
});

test('contenido ambiguo pide aclaración', async () => {
  const s = await propone({ tipo: 'accion', intent: 'write', carpeta: 'Desktop', nombre: 'a.txt' }, { tipo: 'ambiguo' });
  assert.equal(s?.tipo, 'aclaracion');
  assert.equal((s as any).regla, 'contenido-ambiguo');
});

test('etiqueta «contenido:» gana sobre las comillas del nombre', () => {
  const c = detectarContenido('creá "nota.txt" en el escritorio con contenido: hola');
  assert.deepEqual(c, { tipo: 'texto', texto: 'hola' });
});

test('el contenido etiquetado se preserva literal (espacios internos incluidos)', () => {
  const c = detectarContenido('creá a.txt con contenido:  dos  espacios ');
  assert.equal(c.tipo, 'texto');
  assert.equal((c as any).texto, ' dos  espacios ');
});

test('sin etiqueta, una comilla que no es nombre de archivo es el contenido', () => {
  assert.deepEqual(detectarContenido('guardá "hola mundo" en el escritorio'), { tipo: 'texto', texto: 'hola mundo' });
  assert.deepEqual(detectarContenido('creá "nota.txt" en el escritorio'), { tipo: 'ausente' });
});

test('dos candidatos son ambiguos; nada es ausente; «vacío» es vacío explícito', () => {
  assert.equal(detectarContenido('guardá "a" y "b" en el escritorio').tipo, 'ambiguo');
  assert.equal(detectarContenido('ordená la carpeta').tipo, 'ausente');
  assert.equal(detectarContenido('creá un archivo vacío llamado a.txt').tipo, 'vacio');
  assert.equal(detectarContenido('creá a.txt con contenido:   ').tipo, 'vacio');
  assert.equal(detectarContenido('creá un archivo sin contenido').tipo, 'vacio');
});

test('una NEGACIÓN no autoriza el vacío («pero no vacío»)', () => {
  assert.equal(detectarContenido('creá un archivo, pero no vacío').tipo, 'ausente');
  assert.equal(detectarContenido('creá un archivo que no sea vacío').tipo, 'ausente');
});

test('un nombre acentuado entre comillas NO es contenido', () => {
  assert.deepEqual(detectarContenido('creá "canción.txt" en el escritorio'), { tipo: 'ausente' });
  assert.deepEqual(detectarContenido('creá "informe final.pdf"'), { tipo: 'ausente' });
});

test('«que diga:» conserva los espacios del contenido', () => {
  assert.deepEqual(detectarContenido('creá una nota que diga: hola'), { tipo: 'texto', texto: 'hola' });
  assert.deepEqual(detectarContenido('creá una nota que diga:  dos'), { tipo: 'texto', texto: ' dos' });
});


test('negar el vacío NO lo autoriza (tres formas que fallaban)', () => {
  for (const p of ['creá una nota, no la dejes vacía', 'creá un archivo que no esté vacío', 'creá un archivo, pero no sin contenido']) {
    assert.equal(detectarContenido(p).tipo, 'ausente', p);
    assert.equal(autorizaVacioExplicito(p), false, p);
  }
});

test('el vacío afirmativo sí se autoriza', () => {
  for (const p of ['creá un archivo vacío', 'generá un txt sin contenido', 'guardá una nota vacía']) {
    assert.equal(detectarContenido(p).tipo, 'vacio', p);
    assert.equal(autorizaVacioExplicito(p), true, p);
  }
});

test('negación → aclaración, no escritura vacía', async () => {
  const modelo = () => json({ tipo: 'accion', intent: 'write', carpeta: 'Desktop', nombre: 'a.txt' });
  for (const p of ['creá una nota, no la dejes vacía', 'creá un archivo que no esté vacío', 'creá un archivo, pero no sin contenido']) {
    const s = await proponerPCerebro(p, { puente, razonar: async () => modelo() });
    assert.equal(s?.tipo, 'aclaracion', p);
    assert.equal((s as any).regla, 'falta-contenido', p);
  }
});

test('vacío afirmativo → acción con contenido vacío explícito', async () => {
  const s = await proponerPCerebro('creá un archivo vacío en el escritorio como a.txt', {
    puente, razonar: async () => json({ tipo: 'accion', intent: 'write', carpeta: 'Desktop', nombre: 'a.txt' }),
  });
  assert.equal(s?.tipo, 'accion');
  assert.equal((s as any).regla, 'vacio-explicito');
});

test('exec y delete quedan fuera aunque el modelo los proponga', async () => {
  for (const intent of ['exec', 'delete', 'rm']) {
    const s = await propone({ tipo: 'accion', intent, carpeta: 'Desktop', nombre: 'a.txt' }, T('x'));
    assert.notEqual(s?.tipo, 'accion', intent);
  }
});

test('nombres reservados de Windows y rutas se rechazan', async () => {
  for (const nombre of ['CON', 'prn', 'AUX.txt', 'NUL', 'COM1', 'LPT9.log', 'carpeta.', 'CON.txt', 'C:\\x.txt', '..\\..\\x', 'a/b']) {
    const s = await propone({ tipo: 'accion', intent: 'mkdir', carpeta: 'Desktop', nombre }, T('x'));
    assert.equal(s?.tipo, 'aclaracion', nombre);
  }
  assert.equal(nombreSeguro('informe final.txt'), 'informe final.txt');
  assert.equal(nombreSeguro('carpeta '), 'carpeta');
});

test('sin nombre, write y mkdir piden aclaración; read y list no', async () => {
  for (const intent of ['write', 'mkdir']) {
    const s = await propone({ tipo: 'accion', intent, carpeta: 'Desktop' }, T('x'));
    assert.equal(s?.tipo, 'aclaracion', intent);
  }
  for (const intent of ['read', 'list']) {
    const s = await propone({ tipo: 'accion', intent, carpeta: 'Desktop' });
    assert.equal(s?.tipo, 'accion', intent);
  }
});

test('JSON roto, prosa o tipos raros delegan', async () => {
  for (const t of ['seguro que sí', '{"tipo":"accion"', '[]', 'null', '"accion"', '{"tipo":1}']) {
    const s = await proponerPCerebro('hacé algo', { puente, razonar: async () => t });
    assert.ok(s === null || s.tipo === 'delegar', t);
  }
});

test('sin razonar no toca el puente (opt-in real)', async () => {
  let llamado = false;
  const espia = async () => { llamado = true; return INFO; };
  assert.equal(await proponerPCerebro('guardá algo', { puente: espia }), null);
  assert.equal(llamado, false);
});

test('turno abortado antes de empezar: no llama a nadie', async () => {
  const ac = new AbortController(); ac.abort();
  let puenteLlamado = false, razonarLlamado = false;
  const s = await proponerPCerebro('guardá una nota', {
    puente: async () => { puenteLlamado = true; return INFO; },
    razonar: async () => { razonarLlamado = true; return json({ tipo: 'delegar' }); },
    senal: ac.signal,
  });
  assert.equal(s, null);
  assert.equal(puenteLlamado, false);
  assert.equal(razonarLlamado, false);
});

test('cancelación DURANTE /api/pc/info: no se llama al modelo', async () => {
  const ac = new AbortController();
  let razonarLlamado = false;
  const s = await proponerPCerebro('guardá una nota', {
    puente: async () => { ac.abort(); return INFO; },
    razonar: async () => { razonarLlamado = true; return json({ tipo: 'delegar' }); },
    senal: ac.signal,
  });
  assert.equal(s, null);
  assert.equal(razonarLlamado, false);
});

test('la señal llega al transporte (razonar recibe el AbortSignal)', async () => {
  const ac = new AbortController();
  let recibida: AbortSignal | undefined;
  await proponerPCerebro('guardá una nota', {
    puente,
    razonar: async (_s, _u, senal) => { recibida = senal; return json({ tipo: 'delegar' }); },
    senal: ac.signal,
  });
  assert.equal(recibida, ac.signal);
});

test('cancelación durante la clasificación corta el turno', async () => {
  const ac = new AbortController();
  const lento = () => new Promise<string>((res) => setTimeout(() => res(json({ tipo: 'delegar' })), 50));
  setTimeout(() => ac.abort(), 5);
  const s = await proponerPCerebro('guardá una nota', { puente, razonar: lento, senal: ac.signal });
  assert.equal(s, null);
});

test('tras cancelar no queda listener colgado en la señal', async () => {
  const ac = new AbortController();
  await proponerPCerebro('guardá una nota', { puente, razonar: async () => json({ tipo: 'delegar' }), senal: ac.signal });
  // si el listener siguiera, abortar después no debe provocar rechazo no manejado
  ac.abort();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(true);
});

test('si el puente o el modelo fallan, delega', async () => {
  assert.equal(await proponerPCerebro('guardá', { puente: async () => { throw new Error('sin pc'); }, razonar: async () => json({ tipo: 'delegar' }) }), null);
  assert.equal(await proponerPCerebro('guardá', { puente, razonar: async () => { throw new Error('timeout'); } }), null);
});

test('la orden NO se trunca y una orden absurda delega', async () => {
  const cola = 'y al final agregá la línea "revisado"';
  const orden = 'x'.repeat(2500) + ' ' + cola;
  let visto = '';
  await proponerPCerebro(orden, { puente, razonar: async (_s, u) => { visto = u; return json({ tipo: 'delegar' }); } });
  assert.ok(visto.includes('revisado') && visto.includes(orden));
  assert.equal(await proponerPCerebro('y'.repeat(4001), { puente, razonar: async () => json({ tipo: 'delegar' }) }), null);
});

test('el prompt sólo enumera carpetas reales de la lista cerrada', () => {
  const { sistema, usuario } = construirPrompt('orden', INFO);
  assert.match(usuario, /Desktop, Documents, Downloads/);
  assert.doesNotMatch(usuario, /Temp/);
  assert.match(sistema, /Nunca devuelvas rutas/);
  assert.doesNotMatch(sistema, /"exec"/);
  assert.match(construirPrompt('orden', {}).usuario, /\(ninguna\)/);
});

test('la tabla y el ToolSpec no exponen exec ni delete', () => {
  assert.deepEqual([...INTENTS_SEGUROS], ['read', 'list', 'write', 'mkdir']);
  assert.deepEqual([...CARPETAS_PERMITIDAS], ['Desktop', 'Documents', 'Downloads']);
  const e: readonly string[] = PCEREBRO_TOOL_SPEC.parameters.properties.intent.enum;
  assert.deepEqual([...e], ['read', 'list', 'write', 'mkdir']);
  assert.equal(PCEREBRO_TOOL_SPEC.requires.pcMode, true);
});

test('interpretar acepta sólo las cuatro salidas', () => {
  assert.equal(interpretar('{"tipo":"pregunta"}').tipo, 'pregunta');
  assert.equal(interpretar('{"tipo":"delegar"}').tipo, 'delegar');
  assert.equal(interpretar('{"tipo":"otra"}').tipo, 'delegar');
  assert.equal(interpretar('{"tipo":"aclaracion"}').tipo, 'aclaracion');
});

// Corrección EVO5-C1: regresiones de autorización, sin retirar casos anteriores.
test('sin contenido es marcador completo; otro sin no concede autorización', () => {
  assert.equal(autorizaVacioExplicito('generá un archivo sin contenido'), true);
  assert.equal(autorizaVacioExplicito('creá un archivo no sin contenido'), false);
  assert.equal(autorizaVacioExplicito('creá un archivo sin contenido sin confirmación'), false);
});
test('la negación posterior al marcador también bloquea', async () => {
  for (const p of ['creá un archivo vacío pero no lo guardes así', 'generá un archivo sin contenido pero nunca lo escribas', 'creá un archivo vacío, pero no lo escribas']) {
    assert.equal(autorizaVacioExplicito(p), false, p);
    assert.equal(detectarContenido(p).tipo, 'ausente', p);
    const s = await proponerPCerebro(p, { puente, razonar: async () => json({ tipo: 'accion', intent: 'write', carpeta: 'Desktop', nombre: 'a.txt' }) });
    assert.equal(s?.tipo, 'aclaracion', p);
    assert.equal((s as any)?.regla, 'falta-contenido', p);
  }
});
test('un sustantivo o una consulta no son verbos de creación', () => {
  for (const p of ['el creador encontró un archivo vacío', 'generador de archivos vacíos', '¿puede el creador guardar un archivo vacío?']) assert.equal(autorizaVacioExplicito(p), false, p);
});
test('nombres entre comillas no autorizan contenido vacío', () => {
  assert.equal(autorizaVacioExplicito('creá "vacío.txt" en el escritorio'), false);
  assert.equal(detectarContenido('creá "vacío.txt" en el escritorio').tipo, 'ausente');
});
test('órdenes acentuadas y sin acento conservan el camino afirmativo', () => {
  for (const p of ['creá un archivo vacío', 'crea un archivo vacío', 'generá un txt sin contenido', 'guardá una nota vacía', 'por favor creá un archivo vacío']) assert.equal(autorizaVacioExplicito(p), true, p);
});
test('contenido explícito permanece separado de la gramática del vacío', () => {
  assert.deepEqual(detectarContenido('creá "nota.txt" con contenido: hola'), { tipo: 'texto', texto: 'hola' });
  assert.deepEqual(detectarContenido('creá a.txt con contenido:'), { tipo: 'vacio' });
  assert.deepEqual(detectarContenido('creá una nota que diga:  dos'), { tipo: 'texto', texto: ' dos' });
});

// C2: comandos reales del usuario; no sustituye ni retira ningún test previo.
test('C2 orden real con nombre sin comillas autoriza el vacío', async () => {
  const p = 'generá un archivo llamado prueba-evo.txt en el escritorio sin contenido.';
  assert.equal(autorizaVacioExplicito(p), true);
  assert.deepEqual(detectarContenido(p), { tipo: 'vacio' });
  const s = await proponerPCerebro(p, { puente, razonar: async () => json({ tipo: 'accion', intent: 'write', carpeta: 'Desktop', nombre: 'prueba-evo.txt' }) });
  assert.equal(s?.tipo, 'accion');
  assert.equal(aAccion(s!)?.content, '');
  assert.equal(resolverDestinoPCerebro(aAccion(s!)!.path!, INFO), 'C:\\Users\\BirdBox\\Desktop\\prueba-evo.txt');
});
test('C2 orden negativa real sigue bloqueada aunque el nombre tenga punto', async () => {
  const p = 'generá un archivo llamado prueba-negativa.txt en el escritorio sin contenido pero no lo escribas';
  assert.equal(autorizaVacioExplicito(p), false);
  assert.deepEqual(detectarContenido(p), { tipo: 'ausente' });
  const s = await proponerPCerebro(p, { puente, razonar: async () => json({ tipo: 'accion', intent: 'write', carpeta: 'Desktop', nombre: 'prueba-negativa.txt' }) });
  assert.equal(s?.tipo, 'aclaracion');
  assert.equal(aAccion(s!), null);
});
test('C2 nombres declarados con varios puntos y acentos no parten la orden', () => {
  for (const nombre of ['prueba.final.txt', 'nota-á_1.txt', 'vacío.txt']) assert.equal(autorizaVacioExplicito('generá un archivo llamado '+nombre+' en el escritorio sin contenido'), true, nombre);
});
test('C2 nombre con puntuación final conserva la orden y las negaciones', () => {
  assert.equal(autorizaVacioExplicito('generá un archivo llamado prueba.txt sin contenido.'), true);
  assert.equal(autorizaVacioExplicito('generá un archivo llamado prueba.txt sin contenido. No lo escribas.'), false);
  assert.equal(autorizaVacioExplicito('generá un archivo llamado prueba.txt, no sin contenido'), false);
});
test('C2 nombre declarado sin instrucción de vacío no autoriza vacío', () => {
  assert.equal(autorizaVacioExplicito('generá un archivo llamado vacío.txt en el escritorio'), false);
  assert.deepEqual(detectarContenido('generá un archivo llamado vacío.txt en el escritorio'), { tipo: 'ausente' });
});
test('C2 no oculta una negación punteada fuera del nombre declarado', () => {
  for (const p of ['generá un archivo llamado prueba.txt sin contenido pero no.escribas', 'generá un archivo llamado prueba.txt sin contenido pero nunca.escribas']) assert.equal(autorizaVacioExplicito(p), false, p);
});
test('C2 comillas y nombre explícito siguen siendo datos', () => {
  assert.equal(autorizaVacioExplicito('generá un archivo llamado "prueba-evo.txt" en el escritorio sin contenido'), true);
  assert.equal(autorizaVacioExplicito('generá un archivo con nombre prueba-evo.txt en el escritorio sin contenido'), true);
});

// C3: regresiones de conversación y continuidad. Se conservan 46 casos previos.
import { CerebroSesionPCerebro, intencionExplicitaPCerebro, enrutarPCerebro } from '../server/pcerebroCerebro.ts';
const SES = () => new CerebroSesionPCerebro();
test('C3 mensajes reales del usuario no consultan puente ni clasificador', async () => {
  for (const p of ['hola', 'solo te dije hola', 'algo no esta funcionando bien?', 'entendés lo que te digo?', '¿Qué texto guardo?']) {
    let llamadas=0; const s=await enrutarPCerebro(p,{modelo:'modelo',puente:async()=>{llamadas++;throw new Error('NO');}});
    assert.equal(s,null,p);assert.equal(llamadas,0,p);
  }
});
test('C3 no inventa intención en consultas o referencias a archivos', async () => {
  for (const p of ['¿Cómo creo un archivo?', 'el creador encontró un archivo vacío', 'me dijiste que leíste nota.txt', 'leé lo que te dije', 'listá los problemas que tenés']) {
    assert.equal(intencionExplicitaPCerebro(p),null,p);
    assert.equal(await SES().resolver(p,{puente:async()=>{throw new Error('NO');}}),null,p);
  }
});
test('C3 orden completa se resuelve sin modelo y usa el resolver real', async () => {
  let llamadas=0; const s=await SES().resolver('generá un archivo llamado prueba-evo.txt en el escritorio sin contenido.',{puente:async()=>{llamadas++;return INFO;}});
  assert.equal(s?.tipo,'accion');assert.equal(aAccion(s!)?.content,'');assert.equal(llamadas,1);
  assert.equal(resolverDestinoPCerebro(aAccion(s!)!.path!,INFO),'C:\\Users\\BirdBox\\Desktop\\prueba-evo.txt');
});
test('C3 negativa explícita no genera propuesta ni consulta al puente', async () => {
  let llamadas=0;const s=await SES().resolver('generá un archivo llamado prueba-negativa.txt en el escritorio sin contenido pero no lo escribas',{puente:async()=>{llamadas++;return INFO;}});
  assert.equal(s,null);assert.equal(llamadas,0);
});
test('C3 conserva orden al aclarar el nombre', async () => {
  const c=SES();let llamadas=0;const deps={puente:async()=>{llamadas++;return INFO;}};
  const q=await c.resolver('generá un archivo en el escritorio sin contenido',deps);
  assert.equal(q?.tipo,'aclaracion');assert.equal(llamadas,0);
  const s=await c.resolver('el nombre es prueba-evo.txt',deps);
  assert.equal(s?.tipo,'accion');assert.equal(aAccion(s!)?.path,'Desktop\\prueba-evo.txt');assert.equal(aAccion(s!)?.content,'');
});
test('C3 aclaración en tres pasos preserva carpeta nombre y contenido literal', async () => {
  const c=SES();const deps={puente};
  assert.equal((await c.resolver('creá un archivo',deps))?.tipo,'aclaracion');
  assert.equal((await c.resolver('en documentos',deps))?.tipo,'aclaracion');
  assert.equal((await c.resolver('el nombre es nota.txt',deps))?.tipo,'aclaracion');
  const s=await c.resolver('contenido: hola mundo',deps);
  assert.equal(aAccion(s!)?.path,'Documents\\nota.txt');assert.equal(aAccion(s!)?.content,'hola mundo');
});
test('C3 vacío aislado sólo completa un contenido pendiente', async () => {
  const c=SES();assert.equal(await c.resolver('sin contenido',{puente}),null);
  await c.resolver('creá un archivo llamado nota.txt en el escritorio',{puente});
  const s=await c.resolver('sin contenido',{puente});assert.equal(aAccion(s!)?.content,'');
});
test('C3 saludo durante aclaración cancela pendiente y no se convierte en nombre', async () => {
  const c=SES();await c.resolver('creá un archivo en el escritorio sin contenido',{puente});
  assert.equal(await c.resolver('hola',{puente}),null);
  assert.equal(await c.resolver('el nombre es nota.txt',{puente}),null);
});
test('C3 cancelar descarta el pedido anterior', async () => {
  const c=SES();await c.resolver('creá un archivo en el escritorio sin contenido',{puente});
  assert.equal(await c.resolver('cancelá eso',{puente}),null);
  assert.equal(await c.resolver('nota.txt',{puente}),null);
});
test('C3 dos sesiones no comparten órdenes pendientes', async () => {
  const a=SES(),b=SES();await a.resolver('creá un archivo en el escritorio sin contenido',{puente});
  assert.equal(await b.resolver('el nombre es nota.txt',{puente}),null);
  assert.equal((await a.resolver('el nombre es nota.txt',{puente}))?.tipo,'accion');
});
test('C3 pendiente expira a los cinco minutos', async () => {
  const c=SES();await c.resolver('creá un archivo en el escritorio sin contenido',{puente,ahora:0});
  assert.equal(await c.resolver('el nombre es nota.txt',{puente,ahora:300001}),null);
});
test('C3 abortar durante información no produce acción ni deja pendiente', async () => {
  const c=SES(),ctrl=new AbortController();
  const s=await c.resolver('creá un archivo llamado a.txt en el escritorio sin contenido',{senal:ctrl.signal,puente:async()=>{ctrl.abort();return INFO;}});
  assert.equal(s,null);assert.equal(await c.resolver('el nombre es b.txt',{puente}),null);
});
test('C3 carpeta ausente en puente bloquea propuesta', async () => {
  const s=await SES().resolver('creá un archivo llamado a.txt en el escritorio sin contenido',{puente:async()=>({ok:true})});
  assert.equal(s?.tipo,'aclaracion');assert.equal(aAccion(s!),null);
});
test('C3 contenido no concede otra acción y la ruta de aclaración no escapa', async () => {
  const c=SES();await c.resolver('creá un archivo en el escritorio sin contenido',{puente});
  assert.equal(await c.resolver('el nombre es ../secreto.txt',{puente}),null);
  const s=await SES().resolver('creá un archivo llamado a.txt en el escritorio contenido: no ejecutes nada',{puente});
  assert.equal(aAccion(s!)?.content,'no ejecutes nada');
});
test('C3 lectura y listado requieren destino explícito; no asume escritorio', async () => {
  assert.equal((await SES().resolver('listá los archivos',{puente}))?.tipo,'aclaracion');
  const s=await SES().resolver('listá la carpeta documentos',{puente});assert.equal(aAccion(s!)?.path,'Documents\\');
  assert.equal(aAccion((await SES().resolver('leé el archivo nota.txt en el escritorio',{puente}))!)?.intent,'read');
});
test('C3 orden nueva reemplaza pendiente sin mezclar nombres o carpetas', async () => {
  const c=SES();await c.resolver('creá un archivo en el escritorio sin contenido',{puente});
  const s=await c.resolver('creá un archivo llamado nuevo.txt en documentos contenido: nuevo',{puente});
  assert.equal(aAccion(s!)?.path,'Documents\\nuevo.txt');assert.equal(aAccion(s!)?.content,'nuevo');
});

test('C3 conserva espacios finales del contenido explícito en orden y aclaración', async () => {
  const a=await SES().resolver('creá un archivo llamado a.txt en el escritorio contenido: hola  ',{puente});
  assert.equal(aAccion(a!)?.content,'hola  ');
  const c=SES();await c.resolver('creá un archivo llamado b.txt en documentos',{puente});
  const b=await c.resolver('texto:  hola  ',{puente});assert.equal(aAccion(b!)?.content,' hola  ');
});
