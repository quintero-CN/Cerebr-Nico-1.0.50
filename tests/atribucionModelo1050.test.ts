// Defecto sembrado: EOF sin identidad, corte de red y selección distinta del modelo servido.
import { sanearSnapshotPersistencia } from '../src/engine/persistenciaHibrida';
import { HighPerformanceAIStreamer } from '../src/utils/engine';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let correctas = 0, fallidas = 0;
const comprobar = (s: string, c: boolean) => { console.log(`${c ? '✓' : '✗'} ${s}`); c ? correctas++ : fallidas++; };
(globalThis as any).requestAnimationFrame = () => 1;
(globalThis as any).cancelAnimationFrame = () => {};
async function simular(eventos: any[], falloLectura = false) {
  let n = 0;
  (globalThis as any).fetch = async () => ({ok: true, body: {getReader: () => ({
    read: async () => {
      if (n < eventos.length) return {done:false, value:new TextEncoder().encode(`data: ${JSON.stringify(eventos[n++])}\n\n`)};
      if (falloLectura) throw new Error('corte de red simulado');
      return {done:true};
    }, cancel: async () => {}, releaseLock: () => {}
  })}});
  let meta: any = null;
  await new HighPerformanceAIStreamer().stream('hola', [], [], {provider:'gemini', model:'qwen2.5-coder:7b', temperature:0.5}, {
    onChunk: () => {}, onDone: (_t, m) => {meta=m}, onError: () => {}
  });
  return meta;
}
async function main() {
  const originalFetch = globalThis.fetch;
  try {
    const m = await simular([{model:'gemini-real'},{text:'Respuesta de Gemini'}], true);
    comprobar('corte de conexión conserva el modelo identificado, no firma Qwen', m?.model === 'gemini-real');
    const desconocido = await simular([{text:'Respuesta sin identidad'}]);
    comprobar('EOF sin identidad NO se atribuye al modelo pedido', desconocido?.model === '');
    const limpio = await simular([{text:'Respuesta'},{done:true,model:'gemini-real'}]);
    comprobar('done confirmado conserva modelo real', limpio?.model === 'gemini-real');
    const error = await simular([{model:'gemini-real'},{text:'Respuesta parcial'},{error:'503'}]);
    comprobar('error SSE conserva identidad real de respuesta parcial', error?.model === 'gemini-real');
  } finally {globalThis.fetch = originalFetch;}
  const chat = readFileSync(path.join(raiz,'src/components/ChatCenter.tsx'),'utf8');
  comprobar('pie histórico compara pedido del turno, no selector actual', chat.includes('msg.modelRequested') && !chat.includes('msg.modelUsed !== currentModel'));
  const app = readFileSync(path.join(raiz,'src/App.tsx'),'utf8');
  comprobar('respuesta conserva modelo pedido del turno', app.includes('modelRequested: currentModel'));
  comprobar('export declara cobertura según mensajes, no false fijo', app.includes('modeloporMensaje: messages.some'));
  const sender = app.slice(app.indexOf('const executeSendMessage = async'), app.indexOf('// PUGIL v1', app.indexOf('const executeSendMessage = async')));
  comprobar('callback atrasado toma modelo/proveedor actuales antes del primer await', sender.includes('const currentModel = currentModelRef.current;') && sender.includes('const provider = providerRef.current;') && sender.indexOf('currentModelRef.current') < sender.indexOf('await asegurarTrabajoActual'));
  const preambulo = sender.slice(sender.indexOf(') => {') + 6, sender.indexOf('    const creaArchivoR11 ='));
  const ejecutarPreambulo = new Function('currentModel', 'provider', 'currentModelRef', 'providerRef', `return (() => { ${preambulo} return [currentModel, provider]; })();`);
  const eleccion = ejecutarPreambulo('gemini-viejo', 'gemini', {current:'qwen2.5-coder:7b'}, {current:'ollama'});
  comprobar('defecto sembrado: callback Gemini viejo realmente envía selección Qwen vigente', eleccion[0] === 'qwen2.5-coder:7b' && eleccion[1] === 'ollama');
  comprobar('marcador retirado incluso con relevo antiguo autorizado', /const relevoPrefido = \(\): boolean => false/.test(app) && !app.includes('setCurrentModel(sig.modelo)'));
  const selector = app.slice(app.indexOf('const cambiarModelo ='), app.indexOf('const cambiarMotor ='));
  comprobar('elección manual bloquea bootstrap tardío de Gemini', selector.includes('hadExplicitProviderRef.current = true;'));
  const server = readFileSync(path.join(raiz,'server.ts'),'utf8');
  const local = server.slice(server.indexOf('// 5. PROVIDER: OLLAMA LOCAL'), server.indexOf('// 🔧 CORRECCIÓN CRÍTICA: Este fallback'));
  comprobar('rama local NO firma variable model original tras resolución o pivot', !/ctx\.sendDone\(model[,)]/.test(local));
  comprobar('Ollama identifica modelo efectivo antes del agente', local.includes('ctx.identificarModelo(modelForOllama)'));
  const snapshot = sanearSnapshotPersistencia({savedChats:[{id:'c',title:'Chat',createdAt:1,updatedAt:2,messages:[{id:'m',role:'assistant',content:'hola',timestamp:2,modelUsed:'gemini-real',modelRequested:'qwen2.5-coder:7b',providerRequested:'ollama'}]}]});
  const mensaje = snapshot.savedChats[0]?.messages[0];
  comprobar('persistencia conserva pedido y respuesta sin reconstrucción', mensaje?.modelRequested === 'qwen2.5-coder:7b' && mensaje?.modelUsed === 'gemini-real' && mensaje?.providerRequested === 'ollama');
  console.log(`\n${correctas} correctas · ${fallidas} fallidas`);
  if (fallidas) process.exitCode=1;
}
void main();
