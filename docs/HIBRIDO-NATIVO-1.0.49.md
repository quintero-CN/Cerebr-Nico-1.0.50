# CerebroNico PC 1.0.49 — núcleo nativo y extensiones recargables

Autor de CerebroNico: Mario Nicolas Quintero, Montevideo, Uruguay.

## Alcance de esta tanda

Se mantiene 1.0.49. No incluye código, binarios ni runtime de DSH, ni modifica la edición servidor o el puente GGUF. Híbrido aquí significa **núcleo de CerebroNico + extensiones declarativas aisladas**; no es un reemplazo del servicio de memoria híbrida :5100.

### Implementado

- Manifiesto compatible con los plugins existentes y campos opcionales `schemaVersion`, `hotReload` y `contributes.buttons`.
- Botones declarados en `options-extensions`, vinculados a paneles existentes. Aparecen en Opciones → Interfaz → Extensiones sin reconstruir la interfaz. La barra principal conserva Chat · Opciones · Previsualizador.
- Sondeo del catálogo cada 2 segundos, sin solicitudes superpuestas. Cambiar contenido produce una huella SHA-256 estable; el panel afectado se vuelve a montar con una URL nueva. El chat no se reinicia. Las llamadas pendientes del panel recargado reciben un error de cancelación.
- Una caída temporal de la API conserva el último catálogo visible. Un plugin inválido se deshabilita con motivo; **no hay rollback automático del código a una revisión anterior**.
- Nuevos plugins y permisos añadidos requieren aprobación. En esta primera instalación se pide aprobación también a los plugins existentes: no se migra confianza implícitamente. Un estado de permisos corrupto no concede permisos. Reducir permisos no vuelve a pedir acceso.
- `hotReload.enabled=false` mantiene el panel abierto hasta una recarga manual, pero la desactivación y la retirada de permisos se aplican igualmente. `state=reset` es la única política disponible: se pierde el estado interno del panel recargado, no el chat. `debounceMs` se admite como reserva de contrato; todavía no cambia el intervalo global de 2 segundos. No se ofrecen hooks ejecutables de activación/desactivación ni JavaScript nativo de terceros.
- Checkpoint antes del primer efecto que pasa por el ejecutor central de herramientas de `/api/ai/stream`. Al cierre se registra el inventario posterior y los archivos creados, modificados y eliminados, con hashes y extractos de texto. Consulta en el gestor de Extensiones.
- Envío del chat: reserva inmediata mientras se prepara contexto; segundo mensaje en cola, sin abortar el primero. La cola actualiza su referencia sin esperar a un render. Botón visible para encolar durante la respuesta. Enter de una composición IME no envía. Mientras un adjunto sigue cargando, el mensaje no se envía incompleto.
- Lanzador Windows: comprobación de Node/npm y paquete, apertura del navegador tras respuesta HTTP de CerebroNico, bind local para el servidor y Ollama iniciado por el BAT, conservación de REANUDAR.md y fin explícito de la rama rápida después de un cierre correcto.

## Esquema de manifiesto

Contrato JSON: `docs/plugins/manifest.schema.json`. Ejemplo: `docs/plugins/manifest.example.json`.

El JSON Schema describe el formato de autoría; el validador de runtime añade cruces semánticos: botón → panel existente, identificadores únicos y rutas locales. Los manifiestos antiguos siguen aceptándose sin `schemaVersion`. Los permisos desconocidos del formato antiguo generan advertencia y no se conceden. No se instala ni evalúa código desde el manifiesto.

Ciclo: descubrir → validar → calcular huella → comprobar concesiones → publicar catálogo → actualizar botones/paneles. Si suben los permisos: suspender → mostrar solicitud → aprobación del usuario → activar. La publicación del catálogo no autoriza por sí misma al plugin.

Límites iniciales por plugin: 500 recursos / 16 MiB. Sin enlaces simbólicos. El nuevo botón debe apuntar a un panel; comandos con ejecución directa desde botón y preservación del estado entre revisiones quedan para otra tanda.

## Sandbox ACL de Windows — IMPLEMENTADO, APAGADO y NO PROBADO en Windows

### Objetivo

Que un comando ejecutado por el agente no pueda escribir fuera del workspace autorizado aunque evada el análisis de texto. Las reglas actuales de rutas y comandos se mantienen como primera capa. **No se considera una ACL del directorio, por sí sola, un sandbox.**

### Componentes

1. **Broker nativo de confianza:** recibe una solicitud estructurada con ejecutable, argumentos separados, cwd, perfil, raíces autorizadas, límite de tiempo y aprobación. No recibe una línea de código para convertirla en una política. Verifica identidad, ruta final, concesión vigente y revisión del plugin.
2. **Token restringido por ejecución:** `CreateRestrictedToken`, eliminación de privilegios innecesarios, grupos privilegiados deshabilitados y SID restrictivo dedicado. Cada acceso debe satisfacer la comprobación normal y la restringida. Un token de integridad baja solo no ofrece esta garantía.
3. **ACL acotadas:** ACE para el SID restringido en el workspace/temporal privado y lectura-ejecución del toolchain autorizado. Nunca conceder escritura en el perfil completo del usuario ni insertar denegaciones globales contra su SID. Guardar/restaurar únicamente las ACE propiedad del broker; no reemplazar la DACL del usuario. Comprobar herencia y archivos nuevos.
4. **Proceso suspendido + Job Object:** iniciar con el token restringido, asignar al job antes de reanudar, `KILL_ON_JOB_CLOSE`, sin breakaway, límites de procesos/memoria/tiempo. Heredar exclusivamente los handles explícitos de stdio. No heredar tokens, sockets del broker ni handles de archivos externos.
5. **Raíces canónicas y reparse points:** resolver el destino por handle (`GetFinalPathNameByHandle`), rechazar junctions/symlinks que salgan de las raíces y revisar carreras entre aprobación y apertura. Un chequeo por prefijo de texto no basta. Bloquear UNC/unidades de red salvo permiso explícito.
6. **Recursos:** TEMP/TMP privados por ejecución, entorno mínimo; no transmitir claves, sockets ni variables sensibles de la IDE. Herramientas elevadas, servicios y procesos fuera del job se deniegan.
7. **Red:** las ACL de archivos **no bloquean red**. Un perfil con red deshabilitada requiere AppContainer/WFP u otra capa de restricción comprobada. Si esa capa no está disponible, el perfil no debe anunciar aislamiento de red.

### Perfiles

| Perfil | Lectura | Escritura | Ejecución | Aprobación |
|---|---|---|---|---|
| `read-only` | workspace + toolchain autorizado | temporal privado, no workspace | herramientas permitidas | concesión explícita |
| `workspace-write` | igual | workspace + temporal privado | herramientas permitidas | concesión explícita |
| `full` | permisos normales del usuario | permisos normales del usuario | sin confinamiento ACL | confirmación por ejecución; aviso «sin sandbox» |

`full` no se usa como fallback. Si crear el token, configurar ACL o asignar el job falla, la solicitud confinada se bloquea y muestra el motivo. Durante la transición, el ejecutor actual se identifica como guardas de aplicación; no se lo rebautiza «sandbox ACL».

### Contrato futuro de ejecución

Solicitud: `{requestId, pluginId?, revision?, executable, argv, cwd, profile, roots, network, timeoutMs, approvalId}`.
Respuesta: `{requestId, exitCode, stdoutLocator, stderrLocator, isolation:{tokenRestricted, jobAssigned, aclVerified, networkRestricted}, limits, error?}`.

La aprobación se liga a huella del ejecutable, argumentos, raíz, perfil, permisos y vencimiento. Cambiar cualquiera invalida la aprobación. El broker no acepta una autorización escrita por el modelo o por un archivo.

### Pruebas Windows obligatorias antes de activar

Escribir/renombrar/borrar en workspace; denegar fuera; denegar secretos del perfil; hijos y nietos en el job; cancelación sin huérfanos; junctions/UNC; archivos nuevos con herencia correcta; fallo del broker; restauración de ACE tras fallo; denegación de red cuando se anuncia; instalaciones con espacios y usuario sin administrador. No se ha ejecutado ninguna de estas pruebas en Linux.

## Checkpoints y diff: prioridad y límites

**P0 implementado en esta tanda:** checkpoint previo + registro de cierre + comparación observada del proyecto. Archivo de eventos append-only y último estado por turno bajo la raíz de datos, en `.cerebro-db/checkpoints`. La escritura del estado es atómica por rename; no hay garantía fsync frente a pérdida de energía.

**Cobertura exacta:** herramientas del ejecutor central durante `/api/ai/stream`. No se promete cobertura de todas las escrituras por API, sincronización automática del navegador, plugins, subagentes o procesos externos. El diff observa el filesystem: no demuestra autoría exclusiva del agente. Turnos simultáneos se señalan como atribución no exclusiva. Si cambia la raíz de trabajo, se señala parcialidad en vez de bloquear el chat.

Inventario: hasta 2.000 archivos / 16 MiB por foto; archivos mayores de 1 MiB y enlaces se omiten; node_modules, git, dist y datos internos se excluyen. Secretos por nombre se omiten y el turno se marca parcial. La detección por nombre no es una garantía contra secretos incrustados en otros archivos: los checkpoints permanecen locales y no deben publicarse. Inventarios parciales no permiten inferir una eliminación/creación con certeza. Texto recuperable guardado solo para archivos incluidos; los binarios llevan hash/tamaño. Extractos visibles de hasta 4.000 caracteres por lado, no un diff unificado completo.

**P1 siguiente:** unificar todas las escrituras en el broker/diario, registrar cada efecto antes de ejecutarlo y aplicar retención por bytes/antigüedad. Añadir diff unificado y tarjeta propia en Tareas, sin introducir botones en el editor.

**P2 — IMPLEMENTADO en esta tanda** (`server/restaurarTurno.ts`, ruta `POST /api/turns/:id/restore`, botón «Deshacer este archivo…» en el gestor):

- Precondición medida en DISCO: el archivo tiene que estar exactamente como lo dejó el turno (`hashActual == hashPosterior`). Si cambió después, o ya no está donde el turno lo dejó, no se escribe nada y se devuelve el motivo. El trabajo posterior del usuario nunca se pisa.
- Simulación (`simulate: true`) obligatoria antes de ofrecer el botón: la UI pide el plan, muestra el motivo cuando no se puede, y solo con `permitido` aparece la confirmación explícita (`confirm: true`).
- Se niega con inventario parcial o raíz cambiada (no se puede afirmar el estado anterior), con binarios (se guardó hash, no bytes) y con secretos por nombre.
- Respaldo de lo actual en `restore-backups/<turno>/`, escritura atómica (`.tmp` + rename) y **verificación del hash al terminar**; si no coincide, se devuelve el respaldo y la operación falla entera.
- Rutas hostiles (`..`, absolutas, UNC, unidades, controles) y turnos inexistentes rechazados. Restaurar no revierte correos, red, paquetes ni efectos externos; no hay fork/replay ni restauración masiva.

`restoreSupported` pasa a `true` porque ahora hay una ruta real detrás. Probado con filesystem real (33 comprobaciones), no con mocks.

**P3:** fork/replay de sesiones y resultados grandes con localizador. Reproducir decisiones no significa repetir automáticamente efectos externos.

## Validación y Windows

Esta tanda no sube versión. Aplicar el parche sobre la PC 1.0.49 con la interfaz nueva, en una copia de respaldo. Incluye dist recompilado. `npm install`, `npm run validar`, `npm run build`; después `iniciar_todo_windows.bat`. Si la instalación es Electron/EXE, hay que reconstruir su instalador: este parche no sustituye un ejecutable ya instalado.

Validaciones del usuario:

1. Desde Chat, enviar dos mensajes seguidos: uno en curso y otro en cola; Lanzar prioriza sin abortar.
2. Durante la preparación del contexto pulsar Detener: no debe arrancar después la inferencia; el texto queda en cola.
3. Abrir Opciones → Interfaz → Extensiones, aprobar una extensión propia y cambiar su título/botón/HTML: aparece la revisión sin cerrar el chat.
3b. Editar un archivo con el agente, abrir sus cambios y pulsar «Deshacer este archivo…»: sin cambios posteriores el plan debe decir «Confirmar»; después de editar el archivo a mano, debe negarse con «el archivo cambió después del turno».
4. Añadir workspace.write a su manifiesto: queda suspendida hasta nueva aprobación.
5. Desactivar/eliminar una extensión abierta: su panel deja de ejecutar llamadas.
6. Ejecutar una edición por el agente en un proyecto pequeño y consultar sus cambios. Verificar que la parcialidad y la concurrencia se muestran cuando corresponda.
7. Abrir el BAT desde una carpeta con espacios. No debe perder REANUDAR.md ni reintentar tras un cierre normal.

## Broker ACL: implementado, NO validado en Windows

- `server/sandboxAcl.ts` (política + broker + rutas `/api/sandbox/acl/estado|probar|exec`) y `scripts/sandbox-acl.ps1` (mitad nativa).
- Token restringido con `CreateRestrictedToken` (DISABLE_MAX_PRIVILEGE | LUA_TOKEN) y el SID RESTRICTED `S-1-5-12` como restricting SID; ACE `(OI)(CI)M` solo en la carpeta del sandbox, retirada al terminar; Job Object con `KILL_ON_JOB_CLOSE`, 4 procesos y 1 GiB; hijo `CREATE_SUSPENDED` → asignado al job → reanudado.
- `-Mode Probe` escribe DENTRO (debe poder) y FUERA (debe fallar): si lo de afuera no falla, `outsideBlocked=false` y el ejecutor queda APAGADO. No se acepta la palabra «sandbox» como prueba.
- Bandera `CN_SANDBOX_ACL=1`, apagada por defecto. `networkRestricted` es siempre `false`: las ACL de archivos no bloquean red y no hay capa WFP/AppContainer.
- Probado en Linux: política, cita de argumentos, negativa del broker y contrato del `.ps1` (41 comprobaciones). **El confinamiento real en Windows NO se probó**: queda pendiente y exige ejecutar `-Mode Probe` en la máquina de Mario. `CreateProcessAsUser` puede requerir privilegios que un usuario común no tiene; si el probe falla, el broker se queda apagado y lo dice.

PTY, MCP extendido y fork/replay de sesiones permanecen pendientes.

## Arranque del 28/11 — causa y arreglo

Síntoma: el `node` abría y se cerraba; Vite pedía `./components/PaletaComandos`, `../engine/paletaComandos` y `./components/Previsualizador` y no existían. Causa raíz doble:

1. El parche se aplicó sobre la carpeta del **repo original**, no sobre la base COMPLETO-UI: el `App.tsx` nuevo importa piezas que esa copia no tenía. Por eso esta entrega es **completa** (todo `src/`, `server/`, `tests/`, `scripts/`, `docs/`, `public/` y `dist/`), no un diff.
2. `dist/server.mjs` corría con `NODE_ENV=development` (de un `.env`) y servía el frente con Vite desde `/src/*`. Ahora la elección es pura y probada (`modoArranque.elegirCliente`): **si corre el bundle y hay `dist/`, sirve `dist/`**; `npm run dev` con `tsx` conserva Vite, y `CN_USAR_VITE=1` lo fuerza.

Verificado en una copia de esa misma base original, con este paquete encima: `tsc --noEmit` 0, `npm run build` 0 y las 11 suites que fallaban en verde.
