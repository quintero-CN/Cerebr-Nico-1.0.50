> Registro de L1, sustituido por EDICION-LIMPIA-L2.md. No describe los cambios ni el estado de validación de L2.

# CerebroNico PC 1.0.50 — edición limpia L1

## Alcance
App completa reconstruida desde las cinco partes subidas por el usuario. Conserva la versión 1.0.50 y sus fuentes activas; L1 identifica la limpieza del paquete, no una nueva versión funcional.

## Qué se limpió
- 544 archivos retirados (24,858,548 bytes): diagnósticos, respaldos de aplicación, carpetas de parches ya entregados, duplicados sueltos de fuentes fuera de src/server, cachés Python, temporales y copias pre-val/orig-tmp.
- 20 documentos de referencia reubicados en documentacion/referencia-app. Los módulos no se movieron. Los enlaces locales afectados se ajustaron cuando el destino existía.
- Se retiraron historial de respaldos memoria_history y exportaciones de sesiones de diagnóstico. Se conservaron cerebro.md y memoria.md que consume la app. La operación es sobre esta copia entregable: el ZIP original y la instalación del usuario no fueron modificados.
- Se conservan src, server, scripts, pruebas y sus fixtures, vendor con su dist, runtime Python, recursos, extensiones y el catálogo de habilidades aportado por el usuario.

## Corrección de instalación
npm ci fallaba por EINTEGRITY en tapable@2.3.4. Se corrigió solo la integridad SHA512 en package-lock.json, contrastada con los metadatos oficiales y calculada de nuevo desde el tarball publicado. Se mantuvo la versión y la URL. No se desactivó la verificación de integridad y no se actualizaron dependencias.

## Comprobaciones
- ZIP original unido y CRC verificado.
- Instalación exacta con npm ci --ignore-scripts: correcta después de corregir esa integridad. Los hooks de instalación y Electron no se ejecutaron aquí.
- npm run build y npm run lint: correctos antes y después de limpiar.
- 287 suites únicas comparadas antes/después: correctas en ambos árboles, sin regresiones detectadas en ese conjunto. Incluye resolución de importaciones, sintaxis de scripts, receta/estructura de empaquetado y reloj de turnos.
- El resto de suites se conserva; no se ejecutó toda la validación general. Se evitaron pruebas de servicios/integraciones y ejecución de comandos por HTTP. Esto no equivale a un veredicto completo de Windows.
- Guardián de claves: sin hallazgos en el alcance de su auditoría.
- ZIP final comprobado por CRC y hashes de todas sus entradas.

## Qué NO se cambió
No se modificaron los módulos funcionales de src/server ni el comportamiento del puente, Chat/Agente, cancelación, hilos o residencia de modelos. No se integró automáticamente ningún parche suelto anterior. Los fallos de latencia con puente, entrega de rutas, sandbox y expulsión selectiva no se declaran corregidos por esta limpieza.

## Abrir / continuar el desarrollo
Usá iniciar_todo_windows.bat desde la carpeta descomprimida, con los requisitos de Node/Ollama documentados por la app. Se conserva runtime/python-embed. Esta entrega incluye dist regenerado, pero no node_modules ni un EXE nuevo. Si faltan dependencias, ejecutar npm ci en la raíz; la política PowerShell no se cambia. Mantener los modelos Ollama ya creados: están fuera de este ZIP.

La raíz de datos del usuario no se entrega ni se borra. Al probar la copia no ejecutar dos instancias a la vez en los mismos puertos.

## Estructura
- src/: interfaz y motor del cliente.
- server.ts y server/: servidor y herramientas.
- scripts/ y lanzadores raíz: instalación, compilación, mantenimiento y arranque.
- tests/: pruebas y fixtures, conservados.
- runtime/, vendor/, extensions/, skills/, tools/: componentes de la app.
- public/, assets/, dist/: recursos y compilación.
- docs/, documentacion/: documentación técnica y referencia.

El manifiesto único MANIFIESTO_SHA256.txt corresponde a los archivos de esta edición; no incluye node_modules ni salidas de diagnóstico. No entrega herramientas internas del asistente: skills/ es exclusivamente el catálogo que venía dentro de la app del usuario.
