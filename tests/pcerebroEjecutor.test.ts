import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ejecutarPCerebro } from '../server/pcerebro.ts';
import { conTurnoPCerebro } from '../server/pcerebroControl.ts';

const RAIZ = '/tmp/pcerebro-prueba';
const turno = (o: { modo?: 'chat' | 'agente'; pc?: boolean; modelo?: string; abortado?: boolean }) => {
  const control = new AbortController();
  if (o.abortado) control.abort();
  return {
    estado: { modo: o.modo ?? 'agente', pc: o.pc ?? false, generacion: 0, controles: new Set<AbortController>() },
    generacion: 0,
    control,
    id: 'prueba',
    modelo: o.modelo ?? '',
    proveedor: 'ollama',
    hilo: 'prueba',
  } as any;
};
const ctx = () => {
  const dicho: string[] = [];
  return { sendChunk: (t: string) => dicho.push(t), sendDone: () => {}, dicho } as any;
};

test('Puente PC OFF: no clasifica y no toca el puente', async () => {
  let puenteLlamado = false;
  const puente = async () => { puenteLlamado = true; return { ok: true }; };
  const c = ctx();
  const r = await conTurnoPCerebro(turno({ pc: false, modelo: '' }), () => ejecutarPCerebro('ordená las fotos por fecha', c, puente, RAIZ));
  assert.equal(r, false);
  assert.equal(puenteLlamado, false);
});

test('turno cancelado: corta antes de ejecutar y avisa', async () => {
  let puenteLlamado = false;
  const puente = async () => { puenteLlamado = true; return { ok: true }; };
  const c = ctx();
  const r = await conTurnoPCerebro(turno({ pc: true, abortado: true }), () => ejecutarPCerebro('listá la carpeta Documentos', c, puente, RAIZ));
  assert.equal(r, true);
  assert.equal(puenteLlamado, false);
  assert.match(String(c.dicho[0] || ''), /cancelado/i);
});

test('sin modelo configurado no se intenta clasificar', async () => {
  let puenteLlamado = false;
  const puente = async () => { puenteLlamado = true; return { ok: true }; };
  const previo = process.env.PCEREBRO_MODELO;
  delete process.env.PCEREBRO_MODELO;
  try {
    const r = await conTurnoPCerebro(turno({ pc: true, modelo: '' }), () => ejecutarPCerebro('ordená las fotos por fecha', ctx(), puente, RAIZ));
    assert.equal(r, false);
    assert.equal(puenteLlamado, false);
  } finally {
    if (previo !== undefined) process.env.PCEREBRO_MODELO = previo;
  }
});

// C3: guardas del recorrido real. No crea archivos de prueba ni llama al modelo.
test('C3 saludo con PC ON no toca el puente ni se intercepta como archivo', async () => {
  for (const mensaje of ['hola','solo te dije hola','algo no esta funcionando bien?']) {
    let llamadas=0;
    const r=await conTurnoPCerebro(turno({pc:true,modelo:'modelo'}),()=>ejecutarPCerebro(mensaje,ctx(),async()=>{llamadas++;throw new Error('NO');},RAIZ));
    assert.equal(r,false);assert.equal(llamadas,0);
  }
});
test('C3 aclaración pendiente no necesita modelo ni acceso a archivos', async () => {
  let llamadas=0;const c=ctx();
  const r=await conTurnoPCerebro(turno({modo:'chat',pc:true,modelo:''}),()=>ejecutarPCerebro('creá un archivo en el escritorio sin contenido',c,async()=>{llamadas++;throw new Error('NO');},RAIZ));
  assert.equal(r,true);assert.match(c.dicho.join(''),/nombre/i);assert.equal(llamadas,0);
});
test('C3 misma sesión conserva pedido y cambio de generación lo descarta', async () => {
  const t=turno({pc:true,modelo:''});let llamadas=0;const p=async()=>{llamadas++;throw new Error('puente de prueba no disponible');};
  await conTurnoPCerebro(t,()=>ejecutarPCerebro('creá un archivo en el escritorio sin contenido',ctx(),p,RAIZ));
  await conTurnoPCerebro(t,()=>ejecutarPCerebro('el nombre es nota.txt',ctx(),p,RAIZ));
  assert.equal(llamadas,1);
  await conTurnoPCerebro(t,()=>ejecutarPCerebro('creá un archivo en el escritorio sin contenido',ctx(),p,RAIZ));
  t.estado.generacion++;t.generacion++;
  await conTurnoPCerebro(t,()=>ejecutarPCerebro('el nombre es otra.txt',ctx(),p,RAIZ));
  assert.equal(llamadas,1);
});
test('C3 sesión diferente no completa pedido de otro hilo', async () => {
  const t=turno({pc:true,modelo:''});let llamadas=0;const p=async()=>{llamadas++;throw new Error('NO');};
  await conTurnoPCerebro(t,()=>ejecutarPCerebro('creá un archivo en el escritorio sin contenido',ctx(),p,RAIZ));
  t.hilo='otro-hilo';
  const r=await conTurnoPCerebro(t,()=>ejecutarPCerebro('el nombre es nota.txt',ctx(),p,RAIZ));
  assert.equal(r,false);assert.equal(llamadas,0);
});
