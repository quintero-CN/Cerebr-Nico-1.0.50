/**
 * parcheComunicacion1050.test.ts — garantías del parche de comunicación local.
 * No abre red ni puertos: prueba decisiones puras y el acumulador de streaming.
 * Correr: npx tsx tests/parcheComunicacion1050.test.ts
 */
import assert from 'node:assert/strict';
import { opcionesRespuestaDirectaLocal } from '../server/inferenciaLocal';
import { crearFetchOllama } from '../server/ollamaAutenticado';
import { crearAcumuladorOllama1050 } from '../server/acumuladorOllama1050';

let ok = 0;
const ck = (nombre: string, condicion: unknown) => { assert(condicion, nombre); ok++; console.log('PASS ' + nombre); };
const url = 'http://127.0.0.1:11434/api/chat';
const pedir = async (cuerpo: any, env?: string, destino = url) => {
  if (env === undefined) delete process.env.CN_OLLAMA_HILOS; else process.env.CN_OLLAMA_HILOS = env;
  const salida = await opcionesRespuestaDirectaLocal(destino, { method: 'POST', body: JSON.stringify(cuerpo) });
  return JSON.parse(String(salida.body));
};

// 1. Los ajustes explícitos del turno NO se pisan.
const explicito = await pedir({ model: 'm:1b', think: true, keep_alive: '5m', options: { num_thread: 8, num_ctx: 4096 }, messages: [{ role: 'user', content: 'hola' }] });
ck('conserva num_thread explícito (sin variable de entorno)', explicito.options.num_thread === 8);
ck('conserva keep_alive explícito', explicito.keep_alive === '5m');
ck('conserva thinking explícito', explicito.think === true);
ck('no borra las demás opciones', explicito.options.num_ctx === 4096);

// 2. La variable de entorno sigue siendo la última palabra cuando se usa.
const conEnv = await pedir({ model: 'm:1b', options: { num_thread: 8 }, messages: [{ role: 'user', content: 'hola' }] }, '6');
ck('CN_OLLAMA_HILOS gobierna sobre el pedido', conEnv.options.num_thread === 6);
delete process.env.CN_OLLAMA_HILOS;

// 3. Valores históricos sólo como respaldo, nunca como sobrescritura.
const sinNada = await pedir({ model: 'm:1b', messages: [{ role: 'user', content: 'hola' }] });
ck('sin pedido aplica hilos por defecto', sinNada.options.num_thread === 3);
ck('sin pedido mantiene residencia histórica', sinNada.keep_alive === -1);
ck('sin pedido mantiene respuesta directa', sinNada.think === false);

// 4. Expulsión explícita intacta.
const expulsion = await pedir({ model: 'm:1b', prompt: '', keep_alive: 0 }, undefined, 'http://127.0.0.1:11434/api/generate');
ck('expulsión conserva keep_alive 0', expulsion.keep_alive === 0);
ck('expulsión no recibe thinking', expulsion.think === undefined);

// 5. El acumulador separa razonamiento de respuesta y junta llamadas.
const acc = crearAcumuladorOllama1050();
acc.agregar({ message: { content: 'Ho' }, done: false });
acc.agregar({ message: { content: 'la', thinking: 'pienso' }, done: false });
acc.agregar({ message: { tool_calls: [{ function: { name: 'leer', arguments: { path: 'a' } } }] }, done: true });
ck('concatena texto visible fragmentado', acc.content === 'Hola');
ck('conserva el razonamiento aparte', acc.thinking === 'pienso');
ck('acumula llamadas de herramienta', acc.herramientas.length === 1);
ck('cierra al recibir done', acc.terminado === true);

const final = acc.respuesta({ done: true, done_reason: 'stop', eval_count: 2 });
ck('respuesta final incluye todo lo recibido', final.message.content === 'Hola' && final.message.thinking === 'pienso' && final.message.tool_calls.length === 1);
ck('conserva métricas del cierre', final.done_reason === 'stop' && final.eval_count === 2);

const error = crearAcumuladorOllama1050();
assert.throws(() => error.agregar({ error: 'modelo no encontrado' }), /modelo no encontrado/);
ck('propaga el error real de Ollama', true);

let enviado:any;
const auth=crearFetchOllama('http://127.0.0.1:11434','',(async(_u:any,i:any)=>{enviado=JSON.parse(i.body);return new Response('{}');}) as any);
await auth(url,{method:'POST',body:JSON.stringify({model:'m',keep_alive:0})});
ck('autenticación conserva residencia explícita',enviado.keep_alive===0);
await auth(url,{method:'POST',body:JSON.stringify({model:'m'})});
ck('autenticación aplica respaldo si falta residencia',enviado.keep_alive===-1);

console.log(`RESULTADO FINAL parcheComunicacion1050: ${ok} correctas · 0 fallos`);
