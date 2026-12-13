# CerebroNico PC 1.0.50 — ROJOS-R2, acumulado con 3 hilos

## Base admitida y uso
Cerrar CerebroNico y sus procesos antes de aplicar. El parche reconoce por hashes dos bases: LIMPIO-L2 exacta o esa L2 con HILOS3-R1 exacto. En L2 incorpora también las modificaciones de HILOS3-R1; en R1 conserva sus tres hilos. No admite una base editada ni elimina las comprobaciones de compatibilidad.

Extraer el ZIP, abrir APLICAR.bat e indicar la carpeta que contiene package.json de CerebroNico, no la carpeta del parche. Node debe estar disponible. ESTADO.bat comprueba los archivos. REVERTIR.bat restaura los bytes de la base detectada: vuelve a R1 con tres hilos si se aplicó sobre R1; vuelve a L2 con dos hilos si se aplicó directamente sobre L2. Para volver después de R1 a la L2 original, revertir primero R2 y después R1. No se debe revertir R1 mientras R2 está activo.

## Reparaciones
- Recall local: calcula BM25 antes de consultar Ollama. Si no existen candidatos vectorizados, no consulta el embedder. Con vectores, consulta y comprobaciones comparten un presupuesto nominal de 2 segundos (configurable hasta 3 con CN_RECALL_EMBED_SEGUNDOS). Los reintentos no reciben otra ventana completa. Si no consigue vector de consulta, devuelve BM25 y declara bm25-espejo, no coseno inexistente. La comprobación de estado consulta una sola vez con presupuesto de 1 segundo. Se conservan embeddings activos y los ajustes de residencia de R1; no se expulsa el modelo de lenguaje.
- Windows cmd.exe: rechaza cat/ls y cd con raíz Unix ambigua antes de ejecutar; recomienda herramientas de lectura/listado o type/dir y cd /d con una raíz confirmada. No traduce ni inventa rutas. Linux y la invocación explícita de PowerShell se conservan.
- Agente: exitCode distinto de cero, error y timeout pasan a ser acciones fallidas, no progreso. Tras tres ejecuciones fallidas sin corrección verificada corta el bucle con resultado incompleto y motivo. Las lecturas no reinician la cuenta; una escritura o ejecución correcta sí. No necesita que los tres comandos sean iguales.
- Inventario: mantiene exactamente 543 rutas únicas. Normaliza CRLF y diferencia bytecode regenerable __pycache__/*.pyc o *.pyo de una fuente auxiliar reintroducida. Una fuente .py dentro de __pycache__ sigue siendo fallo. Se añaden comprobaciones específicas, no se elimina el control del inventario. CRLF y caché son causas reproducibles simuladas; no se afirma que fueran la causa concreta del Windows del usuario.
- Pruebas: se registran las nuevas suites en el ritual; el censo no deja pruebas huérfanas.

## Evidencia y límites
295 archivos de suite seleccionados ejecutados localmente: 295 con código de salida 0. TypeScript sin emisión, compilación de interfaz y compilación de servidor: correctas. El primer recorrido detectó una suite nueva sin registrar; se corrigió el registro y se repitió el recorrido completo.

Las pruebas de recall usan las funciones reales del daemon con red lenta y reloj simulados, sin arrancar su servicio HTTP. No se ejecutó aquí hindsightHibrido contra su daemon ni el ritual completo Windows. Su prueba original no se ha retirado ni relajado. Por tanto, 295 verdes locales NO equivalen a veredicto verde en Windows.

No se ha demostrado que el prefill de 538 segundos, la salida vacía o el exceso 8199/8192 dejen de ocurrir en el equipo real. Este parche frena la repetición fallida y evita esperas innecesarias del recall; no promete acelerar la inferencia ni resolver todos los casos de presión de contexto. Se conservan las pruebas existentes de contexto, salida visible, permisos y cancelación. La compatibilidad real de residencia simultánea LLM+embedding sigue requiriendo medición en el Dell.

## Validación recomendada en Windows
Después de aplicar y reiniciar, ejecutar probar_todo_windows.bat (o npm run validar) y conservar el log completo. Deben volver a correr hindsightHibrido, puertosCableados, agenteLatenciaRojos1050 y las tres suites nuevas: hindsightPresupuesto1050, rojosWindows1050 e inventarioLimpieza1050. Una sola prueba roja mantiene el veredicto pendiente. No aumentar el timeout de la suite para esconder el fallo.
