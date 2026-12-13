# Parche de cola — CerebroNico PC 1.0.50 LIMPIO-L2

## Base y alcance
Este parche parte exclusivamente de CerebroNico-PC-v1.0.50-LIMPIO-L2 sin parches posteriores. No integra el paquete PCerebro aportado, HILOS3-R1, ROJOS-R2 ni COLA-L2-R1. Conserva la configuración de hilos de L2, los modelos y embeddings, los permisos y el servidor. Si la base no coincide por hashes, se detiene sin escribir código.

## Aplicar
1. Cerrá CerebroNico y sus servicios.
2. Extraé el ZIP fuera de la carpeta de la app.
3. Abrí APLICAR.bat y escribí la ruta de la app, la carpeta que contiene package.json.
4. Reiniciá CerebroNico. No hace falta instalar dependencias ni recompilar.

Node debe estar disponible, como para ejecutar la app. ESTADO.bat verifica los hashes. REVERTIR.bat restaura los archivos originales L2 y retira los archivos añadidos. No sobrescribe modificaciones posteriores del usuario: si encuentra una, se detiene.

## Corrección
- Un error del turno deja su error visible, libera el estado de streaming y solicita el siguiente mensaje ya encolado.
- Un cierre incompleto también admite el siguiente mensaje; no exige que el turno anterior haya terminado correctamente.
- El mensaje fallido no se reintenta, no se reencola y no cambia el modelo. Se conserva el orden FIFO y una sola reserva de despacho.
- Si el error llega mientras se prepara el envío, el finally libera la preparación y despacha la cola.
- Detener sigue pausando la cola, incluso si se pulsa entre el cierre y el despacho. No se elimina esa pausa explícita.
- Los trabajos retenidos con estado error no se lanzan solos. Un cierre incompleto apaga el autocorrector, sin ocultar su fallo.

La reparación está tanto en src/App.tsx como en el compilado y su referencia dist/index.html: no se pierde al recompilar. La suite nueva queda registrada en scripts/validar.mjs.

## Comprobaciones realizadas
Se reprodujo el defecto sobre el fuente original de L2: 4 de los 6 casos de regresión fallaron. Con el parche, los 6 pasan. La prueba usa el callback y el desencolador extraídos del fuente real; además, ejecuta el transporte real con HTTP rechazado y fin de flujo vacío simulados, sin levantar servicios ni necesitar Ollama.

292 archivos de suite seleccionados: todos con código de salida 0. TypeScript sin emisión y compilación de interfaz: correctos. No se ejecutó el ritual completo ni Electron/Windows en el equipo del usuario. Los resultados locales no sustituyen la prueba en vivo.

## Límites
Si la petición sigue abierta sin datos, sin error y sin cierre, este parche no impone un timeout nuevo ni adivina que una inferencia lenta falló. Ese caso requiere el log del transporte; no se declara arreglado. Se reparan los cierres por error, flujo vacío y turno incompleto.

## Prueba en vivo
Con una orden en cola, provocar un error del primer turno. Debe quedar el error visible y salir el siguiente mensaje sin tocar Lanzar ahora. Repetir con dos órdenes en cola y verificar el orden. Pulsar Detener y comprobar que los mensajes se conservan sin salir solos. Ejecutar probar_todo_windows.bat y conservar su resultado completo; cualquier rojo mantiene el veredicto pendiente.
