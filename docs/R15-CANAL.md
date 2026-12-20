# R15-CANAL · el modelo caliente, medido

> No es «R15»: R15 ya es PCerebro Rapidez. Este trabajo se llama **R15-CANAL**.

## Qué es y qué NO es

Es un canal de control y medición del motor local. Sirve para tres cosas concretas:

1. **Saber qué modelos hay y dónde están**, sin copiarlos al proyecto ni recorrer medio disco en cada arranque.
2. **Precalentar el modelo correcto** con el mismo `num_ctx` y `keep_alive` que usará el turno, en vez de un warmup genérico.
3. **Medir el tiempo real al primer token** leyendo el stream NDJSON, y guardar p50/p95 de las últimas muestras.

No reemplaza el stream de `server.ts`, no cambia el proveedor por defecto y **no promete que vaya a ser más rápido**. Esa respuesta la dan las métricas, no la intuición. Si el modelo ya está cargado y el contexto coincide, el precalentado no gana nada: lo dice con `yaCargado: true`.

## Límites de seguridad

- Solo habla con **loopback**: `127.0.0.1`, `localhost` o `::1`. Una URL de nube se rechaza al construir el canal.
- Inventario acotado: presupuesto de 700 ms, 200 modelos, 6000 entradas; no lee el contenido de los pesos ni sigue enlaces.
- Cola propia: 2 pedidos a la vez y 8 esperando por defecto. Al llenarse **rechaza antes de saturar** la máquina; no crea una cola infinita.
- Un modelo `-cloud` no se calienta ni se toca: no consume RAM local.
- Los timeouts abortan de verdad la petición. Un fallo se devuelve con causa; no se convierte en verde.

## Rutas

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/ollama/canal/estado` | Ollama vivo, modelos residentes, inventario, métricas y cola |
| GET | `/api/ollama/canal/modelos` | Inventario con raíces declaradas y tamaños |
| POST | `/api/ollama/canal/calentar` | Precalienta `{ modelo, keepAlive?, numCtx? }` |
| POST | `/api/ollama/canal/medir` | Mide TTFT real con `{ modelo }` |

Las rutas se registran junto a `registrarOllamaControl`; no se agregó ninguna línea a `server.ts` y el trinquete de líneas quedó intacto.

## Cómo se usa

Con la app abierta:

```bat
node scripts\canal-local-r15.mjs estado
node scripts\canal-local-r15.mjs modelos
node scripts\canal-local-r15.mjs calentar qwen2.5:7b
node scripts\canal-local-r15.mjs medir qwen2.5:7b
```

Si el servidor no está en el puerto 3000:

```bat
set CN_SERVIDOR=http://127.0.0.1:3000
```

## Cómo se compara antes/después

1. Abrí la app y esperá a que Ollama esté vivo.
2. Corré `medir` con el modelo que usás, tres veces, sin cambiar de contexto.
3. Anotá `ttftMs`, `totalMs` y `tokensPorSegundo`.
4. Corré `calentar` una vez y volvé a `medir` tres veces.
5. Compará el **p50** de las tres, no la mejor muestra. Una sola muestra rápida no es una mejora.

El endpoint `estado` devuelve `metricas.ttftP50Ms`, `metricas.ttftP95Ms` y `metricas.recientes` para no tener que sumar a mano.

## Qué mirar para decidir si se enchufa al stream

- Si `ttftP50` baja de forma repetible **y** `yaCargado` era `false` en la primera medición, el precalentado sirve.
- Si `yaCargado` ya era `true` y no hay diferencia, el problema no es el arranque del modelo: es el prompt, el contexto o el hardware. Este canal no lo arregla.
- Si `tokensPorSegundo` no cambia, el cuello de botella no es el primer token.

## Requisito de compilación

El parche entrega fuente TypeScript y pruebas. Para producción hay que recompilar en Windows:

```bat
npm run build
```

En desarrollo (`npm run dev`, con `tsx`) las rutas ya funcionan sin recompilar. No se incluye un `dist/server.mjs` regenerado porque este entorno no tiene las dependencias del proyecto; declararlo compilado sin haberlo compilado sería mentir.

## Pruebas

```bat
npx tsx tests/canalLocalR15.test.ts
```

Cubren: loopback obligatorio, raíces ordenadas sin duplicados, inventario que no entra a `node_modules`, percentiles, calentamiento con el mismo contexto, no repetir si ya está cargado, nube que no se toca, cola que rechaza, `/api/ps` caído, timeout real, TTFT leído de un NDJSON partido en trozos y stream sin cuerpo legible.
