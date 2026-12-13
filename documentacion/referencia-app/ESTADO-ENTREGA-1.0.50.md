# Estado vigente — CN PC 1.0.50 completo

R2 + R31 revisión 4 integrados. La validación de ESTA entrega está en COMPROBACION-CN1050.txt adjunto. Falta el veredicto Windows del usuario. No certifica inferencia real, EXE ni ACL.

---
## Historial de la base (no acredita esta entrega)

# CerebroNico PC 1.0.50 — alcance de la entrega

**Autor:** Mario Nicolas Quintero, Montevideo, Uruguay.

Proyecto fuente completo de la edición PC, manteniendo 1.0.50. No es la edición servidor ni una publicación nueva en GitHub. No incluye EXE/instalador verificados.

## Incluido

- Mesa de trabajo del editor y sincronización con raíz de obra coherente.
- Cerebro DB en Opciones → Motor: ruta declarada por el motor 5103 cuando responde, estado y apertura autorizada sin shell. Si no responde, muestra carpeta predeterminada sin afirmar sincronización.
- Estado privado del motor separado del árbol y de la restauración del workspace. Wipe preserva las carpetas de estado existentes. Sync no las escribe ni las retira aunque un manifiesto antiguo las incluyera.
- Ollama informa el cuerpo de errores HTTP. Ante rechazo explícito de herramientas hace un reintento único sin tools; otros errores no se ocultan. Respuesta textual no equivale a soporte de acciones nativas.
- Resumen en limpio editable/aprobado, archivo del hilo confirmado y sin limpiar proyecto. Interruptor persistente del creador. Medición de frames sin prometer rendimiento.
- Icono fuente NSIS, SDK vendor compilado, Python embebido para Windows, assets, código, documentación y pruebas. Se incluye dist compilado (frontend y backend). No se incluyen node_modules, modelos GGUF ni memoria de sesión.

## Verificación actual: Ollama / Editor

Catálogo completo ejecutado en la copia extraída: **13.449 comprobaciones / 0 fallos; 364 suites ejecutadas; 0 sin correr; tipos: 0 errores**. Build frontend y backend completado. Navegador Chromium: **14/14**, con APIs simuladas; endpoints HTTP/hash comprobados aparte con archivos y servidores de ensayo. Se mantiene la versión PC 1.0.50. No se modifica RACER-3D. La selección manual, el manual y el traductor se conservan. El cierre en Windows, la cuenta Cloud y la inferencia real no están certificados.

El primer ritual de la copia extraída detectó 1 fallo de entorno: node_modules era un enlace simbólico que la valla peluza trataba como residuo. Se reprodujo la suite, se reemplazó ese enlace por una carpeta real de dependencias y se repitió TODO el catálogo, sin cambiar ni desactivar la prueba: 0 fallos. Las dependencias no viajan en el ZIP.

## Verificación histórica

La ronda anterior ejecutó 356 entradas del catálogo oficial en cuatro tramos: **13.243 comprobaciones / 0 fallos**, tipos, frontend build y bundle backend sin errores. Chromium real: 12/12, con APIs simuladas.

Para cerrar el transporte se corrigieron dos rutas temporales no portables de pruebas, se conservó el icono en la receta y se excluyeron memoria_history y el pin de proyecto. El paquete se vuelve a extraer y se repite el catálogo, tipos y build sobre esa copia; los resultados efectivos se entregan en el mensaje de cierre y en COMPROBACION-PAQUETE-1.0.50.txt que acompaña las partes.

Las pruebas HTTP y de disco son reales en carpetas de ensayo. La autorización y el explorador se inyectan en las pruebas. Las respuestas de Ollama son simuladas: no hay inferencia real de tus modelos en este entorno.

## Limitaciones abiertas

- Apertura visible en el Explorador de Windows y coincidencia con la carpeta del motor 5103 de tu instalación.
- Inferencia real de modelos 1.2b/2b, instalador/EXE y ACL en Windows.
- El log anterior guardó solo HTTP 400: no prueba por sí solo que el motivo fuera falta de tools. El nuevo código conserva el motivo para confirmarlo.
- Exceso de contexto y errores Gemini 404/429 son independientes y no se declaran resueltos.
- Se protegió la respuesta tardía del sync; no se afirma que todos los ERR_HTTP_HEADERS_SENT del log queden solucionados.
- El build mantiene advertencias de tamaño de chunks. El preflight del instalador requiere el binario Electron de Windows, no disponible en la instalación de dependencias de este entorno; eso no se reemplaza con un archivo ficticio.

## Validación en Windows

En carpeta nueva: `npm install` → `npm run validar` → `npm run build`; después `iniciar_todo_windows.bat`. No mezclar partes de otra entrega aunque tengan el mismo número de versión.

**Falta el veredicto del usuario.**
