# CerebroNico PC 1.0.50 — edición limpia L2

L2 sustituye el ZIP limpio L1. Mantiene la versión funcional 1.0.50.

## Reparación acotada
- server/inferenciaLocal.ts: devuelve el mismo RequestInit cuando think:false, keep_alive:-1 y num_thread:2 ya están normalizados. Conserva el cuerpo original aunque tenga espacios y la misma señal de cancelación. Sigue corrigiendo peticiones heredadas de cuatro hilos o keep_alive:0; no omite esa corrección por llevar think:false. Mantiene la expulsión explícita existente.
- tests/pcerebro1050.test.ts: la ejecución simulada tiene un turno de conversación autorizado mediante el helper existente. No se modifica pcerebro.ts ni pcerebroControl.ts. Se comprueba que sin turno no hay ejecución, que no se sobrescribe un destino existente, que el registro precede a la escritura y que termina completado. Se verifica el recorrido actual con dos consultas de información PC, listado, escritura y lectura simuladas.
- tests/respuestaDirectaLocal1050.test.ts: conserva la prueba original de identidad y añade JSON espaciado e imposición de dos hilos/residencia con think:false.
- MANIFIESTO-LIMPIEZA.md: se restaura íntegro el registro histórico original, separado de un inventario actual con 543 archivos excluidos y 20 documentos reubicados. La frase histórica «Nada fue borrado» NO describe L2: la papelera y los excluidos no viajan en este ZIP.
- tests/puertosCableados.test.ts: se conservan las comprobaciones históricas, con nombre explícito, y se añaden comprobaciones de inventario actual y ausencia de los 543 archivos excluidos.
- dist reconstruido desde las fuentes corregidas. Manifiesto SHA-256 actualizado.

## Verificación local
- PCerebro: 34 correctas, 0 fallos.
- Respuesta directa local: 25 correctas, 0 fallos.
- Puertos cableados: 98 correctas, 0 fallos.
- 291 suites locales ejecutadas: salida 0 en todas. Se conserva el conjunto que pasó en L1 y se añaden las pruebas de los fallos señalados y residencia. No es la validación general completa.
- TypeScript --noEmit, compilación Vite y bundle del servidor: salida 0. Vite imprime advertencias de tamaño/importaciones, no errores de compilación.
- Archivo final: CRC, manifiesto de hashes y comparación de fuentes originales salvo las modificaciones declaradas. Las suites señaladas se repiten desde el ZIP descomprimido.

## Límites pendientes
No se ejecutó el veredicto completo de Windows, inferencia real ni todas las suites de integración. Las tres suites que el extracto del usuario dice que no se ejecutaron NO están identificadas; el informe local no prueba que ese problema desapareció. Se necesita su nombre y error del informe completo. No se declara aprobada la app mientras ese veredicto siga en rojo.

## Paquete y uso
Sólo la app bajo una carpeta raíz: fuentes, pruebas, documentación, recursos, componentes originales y dist. Sin copias de parches, diagnósticos de sesión, node_modules ni herramientas internas del asistente. El catálogo skills de la app es exclusivamente el que aportó el usuario en el ZIP original.

Descomprimir y usar iniciar_todo_windows.bat. Ejecutar npm ci si faltan dependencias; se conserva la corrección de integridad del lockfile de L1. No se modifica la política de ejecución PowerShell. No ejecutar dos instancias en los mismos puertos. Los modelos Ollama y datos de la instalación del usuario no se incluyen ni se borran.

La conservación de dos hilos y la política de residencia se verifican en las pruebas locales; no equivalen a medición de ambos modelos residentes en el equipo Windows.
