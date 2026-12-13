# Parche reversible PC1050-L2-HILOS3-R1

Base admitida: CerebroNico PC 1.0.50, edición limpia L2 exacta. Cambia a 3 hilos los defaults locales de Chat, fondo y construcción de opciones, y la barrera final de chat/generate local. No cambia embeddings, cloud, permisos, cancelación, think:false, keep_alive:-1 ni la expulsión explícita. No cambia el interruptor reversible CN_OLLAMA_RESPUESTA_DIRECTA heredado: con ese interruptor desactivado se conserva el comportamiento anterior de la barrera.

Incluye fuentes, pruebas adaptadas al nuevo número y dist reconstruido. Las opciones explícitas de UI conservan el contrato del preparador; la barrera final normaliza inferencia local a 3. No se crean tres procesos ni se cambian los hilos de embeddings. No se promete mejora de velocidad en Windows.

Verificación local: 291 suites pasaron con 3 hilos; TypeScript, compilación UI y bundle de servidor correctos. Se comprueban peticiones heredadas de 1, 2, 4 y 8 hilos, idempotencia, señal intacta, herramientas y residencia; embeddings y expulsión quedan intactos. Esto no sustituye el veredicto completo de Windows ni demuestra residencia simultánea real.

APLICAR.bat aplica desde el paquete externo y pide la carpeta raíz de la app L2; no requiere npm ni recompilar. REVERTIR.bat restaura exactamente los archivos originales afectados, incluidos compilación, pruebas y manifiesto. ESTADO.bat informa si los archivos coinciden. Cerrar la app y todos sus servicios antes de cualquiera de las dos operaciones. El usuario debe conservar el paquete del parche y el respaldo .parches/PC1050-L2-HILOS3-R1 dentro de su app.

Antes de tocar código se comprueban SHA-256 de todos los archivos afectados. Si la base no coincide, se rechaza sin escribir código. Si un archivo fue editado después del parche, se rechaza la reversión para no pisar ese trabajo. Los respaldos se verifican por hash. Las operaciones interrumpidas pueden recuperarse con REVERTIR.bat, si los archivos y respaldos conservan los estados esperados. No aplicar encima de otra versión ni borrar el respaldo antes de revertir.

Después de aplicar, reiniciar CerebroNico y ejecutar npm run validar en Windows. Este parche no corrige por sí solo las tres suites sin ejecutar que aún no se identificaron en el informe anterior.
