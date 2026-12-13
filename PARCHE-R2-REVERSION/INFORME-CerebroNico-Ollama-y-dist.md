# Auditoría de CerebroNico 1.0.50: Ollama y empaquetado Windows

Fecha: 13 de diciembre de 2026.

## 1. Conclusión ejecutiva

El proyecto recibido **compila y pasa la revisión TypeScript**. No encontré un fallo general de sintaxis que explique por sí solo las dificultades con `npm run dist`. Con Node 22.24.0 instalé las dependencias del lockfile y generé frontend y backend. Además, electron-builder produjo un **paquete Windows x64 sin instalador**, con el ejecutable y sus recursos principales presentes. No ejecuté esa aplicación Windows ni generé/probé el instalador NSIS completo.

La comunicación con Ollama tiene una base funcional: cola con prioridades, cancelación, verificación de origen, comprobación de capacidades, lectura de respuestas y pruebas específicas. Sin embargo, **varias capas contradicen los ajustes del panel**, y los carriles de chat, agente y trabajo de fondo no comparten exactamente las mismas reglas de contexto y salida.

Los cambios de rendimiento que DeepSeek afirmó aplicar **no están activos en esta copia**. El documento `OPTIMIZACION-OLLAMA-APLICADA.md` dice expresamente «REVERTIDA», y comprobé que los cuatro archivos son idénticos a sus respaldos por SHA-256. Conviene partir de este estado real, no de los mensajes anteriores.

## 2. Alcance y materiales

- Inventario completo de **3.230 archivos originales**, aproximadamente 290 MB sin comprimir.
- Carpetas principales: `server`, `src`, `scripts`, `tests`, `runtime`, `vendor`, `extensions`, `skills`, documentación, proyectos y respaldos.
- Inspección focalizada de la cadena de empaquetado, arranque Electron, cliente Ollama, configuración, colas, selección de capacidades, contexto y salida. Inventariar todo el árbol no equivale a revisar exhaustivamente cada línea de los 3.230 archivos.
- El ZIP principal contiene tres partes de un archivo 7z; las reconstruí y extraje correctamente.
- `pruebas.zip` es realmente un archivo **7z con extensión ZIP**. Contiene un único `resultado.json` y una carpeta vacía adicional; no una batería completa de pruebas.
- La sesión DeepSeek contiene 12 mensajes. Sus afirmaciones se trataron como antecedentes, no como resultados nuevos de esta auditoría.

**Límite esencial:** no tengo acceso a tu Ollama ni a tu hardware actual. Las latencias y los datos de CPU/GPU proceden de los materiales aportados; no son mediciones nuevas en tu PC. Tampoco hay un registro de consola de tu fallo concreto de `npm run dist`.

## 3. Validaciones ejecutadas

| Comprobación | Resultado | Qué acredita |
|---|---|---|
| `npm ci --ignore-scripts --include=dev` | Correcto | El manifiesto y el lockfile permiten instalar esta copia |
| `npm run build` | Correcto | Vite y esbuild generan frontend y backend |
| `npm run lint` | Correcto | `tsc --noEmit` no informa errores |
| Sintaxis de 89 archivos JS/MJS/CJS seleccionados | 89 correctos | Sintaxis; no funcionamiento integral |
| 10 suites seleccionadas del repositorio | 240 comprobaciones, 0 fallos | Casos automatizados de empaquetado y Ollama |
| Comprobaciones adicionales propias | 4 casos confirmados | Sobrescritura de ajustes y problemas de presupuesto |
| Descarga del binario Electron para el entorno de auditoría | Correcta | Instalación del binario; no prueba de ejecución |
| `electron-builder --win --x64 --dir` | Correcto | Generación de `win-unpacked`; no del instalador NSIS |

Las suites fueron: empaquetadoDist (35), normalizarOllama (25), keepAliveOllama (46), ollamaCompatTools (11), capacidadesOllama1050 (45), estabilidadOllamaR26 (5), ollamaArgsEditor1050 (20), subagentesOllama1050 (15), direccionOllama (22) y autoLlamadoTransporte (16). No ejecuté las 475 entradas del directorio `tests`.

En el paquete Windows generado verifiqué la presencia de `CerebróNico.exe`, `dist/server.mjs`, `dist/index.html`, Python embebido, el puente Python y el SDK Hindsight tanto en vendor como en node_modules. No entrego ese paquete como producto listo para instalar porque no se ha probado en Windows.

## 4. Qué ocurre con `npm run dist`

### 4.1 La cadena real ya incluye compilación

NPM ejecuta automáticamente:

1. `predist`: preparar Python embebido y ejecutar `npm run build`.
2. `dist`: archivar la base viva, preparar SDK, revisar secretos, verificar artefactos y ejecutar electron-builder para Windows x64.

Por tanto, **no falta añadir una compilación previa**: ya existe. Tampoco son obligatorios los EXE Python opcionales si se incluyen el intérprete embebido y los scripts requeridos. La ausencia de `dist` y `node_modules` en el archivo fuente es normal: se generan/instalan.

### 4.2 Versiones de Node

El lockfile exige, entre otros:

- Vite y plugin React: `^20.19.0 || >=22.12.0`.
- Electron: `>=22.12.0`.
- Google GenAI: `>=22.0.0`.
- esbuild: `>=18`.

**Recomendación:** fijar Node 22, mínimo 22.12.0, y declarar `engines` en package.json junto con una comprobación temprana. Una instalación con Node 16 o con una versión antigua de Node 20 puede descargar dependencias y después fallar en compilación o preparación. No sabemos qué versión tenías cuando falló.

### 4.3 Binario Electron y plataforma

Después de instalar deliberadamente con `--ignore-scripts`, el verificador falló al buscar `node_modules/electron/dist/electron.exe`. Era esperable: todavía no se había descargado el binario. Después lo descargué para Linux; el verificador sigue siendo específico de Windows y no acepta el ejecutable Linux `electron`.

Eso revela una **limitación del verificador para compilación cruzada**, no demuestra el motivo de tu fallo en Windows. El empaquetador sí pudo descargar el Electron Windows y generar `win-unpacked`.

Mejora: diferenciar plataforma anfitriona y destino, y no exigir un `electron.exe` local de Windows antes de que electron-builder prepare el destino. Mantener la verificación de los recursos que realmente necesita el paquete.

### 4.4 SDK local

La dependencia `file:vendor/hindsight-agent-sdk` puede instalarse como enlace. El proyecto ya incluye `preparar-sdk.mjs` para convertirlo en copia real antes de distribuir. La dificultad histórica está documentada, pero no encontré el SDK ausente en el archivo aportado ni un fallo nuevo al empaquetar.

### 4.5 Qué falta para identificar tu error exacto

Se necesitan las últimas líneas de la consola de la ejecución fallida, especialmente el **primer error**, además de `node -v`, `npm -v` y el comando usado. Sin eso no corresponde atribuirlo con certeza a red, antivirus, versión, SDK o NSIS.

No ejecuté la cadena completa `npm run dist`: sus pasos de archivado y revisión de secretos pueden modificar datos. Probé instalación, compilación, verificación y empaquetado aislados en una copia temporal.

## 5. Hallazgos de Ollama y mejoras prioritarias

### A. Los ajustes del usuario son sobrescritos — confirmado

`server/inferenciaLocal.ts:14-18` devuelve 3 hilos por defecto. En las líneas 47-58, la barrera final de inferencia local aplica:

- `options.num_thread = CN_OLLAMA_HILOS` o 3.
- `keep_alive = -1`, salvo una expulsión explícita.
- `think = false`.

Lo reproduje con una petición que solicitaba 8 hilos, residencia de 5 minutos y thinking activado: terminó en 3 hilos, residencia indefinida y thinking desactivado. `CN_OLLAMA_HILOS=2` sí controla esa barrera sin editar código.

Existe otra sobrescritura de residencia en `server/ollamaAutenticado.ts:6-7`. Además, `src/engine/modelTiers.ts:947` fija 3 hilos para los locales. No basta con cambiar un solo archivo.

**Mejora:** una configuración efectiva única con precedencia explícita: ajuste del turno/panel, perfil elegido, variables de entorno y valores por defecto. Mostrar «solicitado» y «enviado». La residencia y el thinking no deben estar escondidos dentro de una capa de autenticación.

Desactivar thinking puede ser útil como opción de respuesta directa, pero no debe confundirse con quitar capacidad de herramientas. Si quieres mantener todas las capacidades, ofrecer ambos modos de manera visible y reversible.

### B. Contexto: capacidad de RAM no equivale a rapidez — confirmado

`server/normalizarOllama.ts:73-92` permite ampliar la ventana; `sanearYVentana` lo aplica en las líneas 170-184. Reproduje una petición sin herramientas cuyo contexto solicitado de 2048 aumentó a 4096 para conservar las instrucciones.

En el carril de chat ligero, `server/perfilLocal.ts:104-112` conserva historial y archivos del editor y los envía con contexto 4096 por defecto, sin pasar por el mismo control de presupuesto que el agente. Los archivos del editor pueden repetir contenido grande en cada turno.

También comprobé que el recorte conserva el último mensaje aunque por sí solo continúe excediendo el presupuesto. El método de recorte no garantiza que todo pedido termine cabiendo.

**Mejora sin amputar el IDE:** una comprobación final común para todos los carriles, basada en mensajes, herramientas y salida; recuperación de fragmentos relevantes de archivos, resumen de historial con referencia al original y selección explícita de ventana. Si no cabe, informar antes de inferir. No truncar contratos de herramientas ni borrar contexto silenciosamente. Mantener disponible un modo íntegro que explique su coste.

La estimación por caracteres/4 no es un tokenizer real: debe presentarse como estimación y contrastarse con `prompt_eval_count`.

### C. Cola serial con prioridades, no simplemente FIFO — confirmado

`server/colaLocal.ts` permite una inferencia activa y ordena pendientes como chat → agente → fondo. La prioridad ya existe. El chat no puede adelantar una tarea de fondo que está ejecutándose: el permiso se libera cuando termina/cancela el cuerpo de respuesta.

En CPU antigua, aumentar concurrencia puede empeorar la latencia y la presión de memoria.

**Mejora:** conservar concurrencia 1 como perfil inicial; dividir trabajo de fondo en unidades cortas, detener su planificación cuando hay chat pendiente y mostrar espera, inferencia y cancelación. Aprovechar `/api/local/cola` y `/api/local/cancelar-hilo`. No matar herramientas ni procesos del usuario para dar prioridad al chat.

### D. Herramientas: DeepSeek detectó una línea real, pero sobregeneralizó

`server/perfilLocal.ts:162` valida el final con `tool_calls:[]`. Sin embargo, ese método corresponde al **chat ligero que deliberadamente no envía tools**. Las líneas 184-194 encaminan las acciones nativas hacia el carril original/agente. La línea no demuestra que todos los locales pierdan sus herramientas.

Las pruebas de capacidades y del bucle de agente pasaron; verifican que la declaración `/api/show` puede habilitar tools para FunctionGemma y Qwen pequeños, y que el transcript incluye `tool_name`.

**Mejora:** indicar el carril elegido y por qué; ante tool_calls inesperadas en chat ligero, avisar expresamente en vez de descartarlas en la validación. Para acciones nativas, probar el ciclo completo: esquema → llamada → validación de argumentos/permisos → ejecución → resultado `role:tool` → respuesta final. Capacidad declarada no acredita calidad ni autorización.

No recomiendo eliminar validación de argumentos, autorizaciones PC o confirmaciones destructivas para «dar vida» al modelo: son independientes de su capacidad de inferencia.

### E. Streaming y diagnóstico — mejora necesaria

El chat ligero acumula `message.content`, pero no acumula de forma equivalente `thinking` ni tool_calls; por ello, el diagnóstico final puede perder información recibida en fragmentos anteriores. Una respuesta vacía no es necesariamente una caída de red.

**Mejora:** compartir un lector NDJSON que registre content, thinking y llamadas, gestione UTF-8 fragmentado y cierre `done`, y conserve las métricas finales. Emitir estados diferenciados: en cola, cargando, procesando prompt, generando, razonando, esperando herramienta, cancelado e incompleto.

Mantener la cancelación manual y un aviso de falta de progreso; no solucionar la lentitud con cortes automáticos cada vez más cortos ni reintentar acciones ya ejecutadas.

### F. Generación de Modelfiles e inventario — confirmado parcialmente

Sí existe un generador: `scripts/gen-modelfile.ts`, contrario a la afirmación de DeepSeek de que no había uno. Genera aliases SmolLM2 `cerebronico-135m`, `360m` y `1.7b`; no los aliases `cerebronico-manos-r23` analizados en la sesión. Estos últimos no traen sus Modelfiles actuales en el material.

La comprobación de entrada del generador en la línea 54 compara `import.meta.url` con `file://${process.argv[1]}`. En Windows una ruta con unidad y barras inversas no coincide con la URL `file:///C:/...`; puede salir sin generar archivos. Debe usar conversión formal de ruta a URL y una prueba específica de Windows.

**Mejora:** registrar para cada alias el FROM, digest, cuantización, capacidades, contexto y parámetros efectivos; generar desde un catálogo único y verificar los archivos y aliases producidos. Preservar el renderer/template de la familia cuando corresponda: un TEMPLATE reconstruido por Ollama no prueba por sí solo un defecto.

## 6. Qué se sostiene y qué no del diagnóstico DeepSeek

| Afirmación | Evaluación |
|---|---|
| Inferencia sin VRAM | El JSON de pruebas muestra `size_vram:0`; no es una lectura actual |
| CPU i5-3340M y GPU HD 4000 | Reportado en la sesión y en el documento; no verificado en vivo |
| Thinking puede consumir salida y dejar texto vacío | Compatible con la segunda prueba y con los A/B narrados; no reejecutado en tu motor |
| 3 hilos deben bajar siempre a 2 | No generalizable. Probar 1/2/3 en el mismo modelo, prompt y estado caliente |
| Los cambios siguen aplicados | Falso para esta copia: revertidos y hashes idénticos |
| No hay generador de Modelfiles | Falso: existe, aunque no cubre los aliases investigados |
| El 0.8B pesa 1,3 GB | No coincide con `resultado.json`: allí aparece `size=515574331` y Q8_0. Son estados/métricas distintos o un dato incorrecto |
| Q4 siempre arregla la lentitud | Hipótesis a medir; implica otro artefacto y posible cambio de calidad |
| 25 modelos instalados equivalen a 25 residentes | No: instalados y cargados son estados distintos; usar `/api/ps` |
| `OLLAMA_NMOD=24` prueba 24 residentes | No basta. Revisar la configuración real del servicio; la opción habitual es `OLLAMA_MAX_LOADED_MODELS` |
| `tool_calls:[]` bloquea toda la IDE | No demostrado: pertenece al carril ligero, no a todo el agente |

### Medición verificable del archivo de pruebas

La primera petición del 2B tardó **66,097 segundos**:

- carga: 8,033 s;
- procesamiento de entrada: 13,202 s;
- generación: 44,822 s;
- primer texto: 51,039 s;
- 128 tokens de salida a 2,86 tokens/s.

La segunda petición tardó 59,246 s y terminó sin texto visible, con 648 caracteres de pensamiento. Ocurrió **directamente contra Ollama, fuera de la integración IDE**. Por tanto, el IDE no explica toda la lentitud ni toda salida vacía. La primera respuesta además negó tener herramientas, pero la prueba declaró `sinHerramientas:true`: esa respuesta no prueba incapacidad del modelo para tool-calling.

## 7. Plan recomendado, sin recortar capacidades

1. **Estabilizar distribución:** Node 22 fijado, versiones del lockfile, comprobación temprana de herramientas y logs separados por etapa. No actualizar todo a ciegas.
2. **Unificar configuración Ollama:** resolver una vez hilos, contexto, residencia y thinking; mostrar los valores efectivos y eliminar sobrescrituras ocultas.
3. **Unificar transporte y salida:** presupuesto final común y lector NDJSON compartido para chat/agente/fondo. Conservar permisos y distinguir respuesta vacía de error de comunicación.
4. **Dar visibilidad al carril y a la cola:** herramientas disponibles, razón del despacho y tiempo de espera; trabajo de fondo cooperativo.
5. **Medir antes de modificar modelos:** varias repeticiones en frío y caliente con el mismo prompt, hilos 1/2/3, contextos 2048/4096/8192 y thinking on/off si la familia lo admite. Comparar primera respuesta visible, prefill, tokens/s y éxito de herramientas, no solo tiempo total.
6. **Probar acciones reales seguras:** lectura de archivo, hora y creación en un directorio de pruebas autorizado; casos de argumentos inválidos, herramienta inexistente, cancelación y repetición. No usar solo «hola» para elegir un modelo agente.
7. **Cerrar distribución en Windows:** ejecutar NSIS completo, instalar y abrir en Windows, comprobar servicios y una conversación/acción local. Solo entonces declarar el instalador listo.

No cambié tus fuentes originales ni tus modelos Ollama. Las pruebas e instalaciones se hicieron en una copia temporal. Las propuestas anteriores son un plan de corrección, no modificaciones ya aplicadas.
