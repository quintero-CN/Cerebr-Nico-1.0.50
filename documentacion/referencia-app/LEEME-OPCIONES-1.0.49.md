# Parche PC original 1.0.49 — Chat · Opciones · Previsualizador

No sube la versión y no incorpora cambios de GGUF ni de la edición servidor.
Se aplica sobre la edición PC original 1.0.49, no necesita el parche de interfaz anterior.

## Aplicar
1. Cerrá CerebroNico y sus procesos antes de reemplazar archivos.
2. Guardá una copia de tu carpeta PC original 1.0.49.
3. Extraé este ZIP y copiá su contenido sobre la carpeta de la IDE, aceptando reemplazos. No lo extraigas dentro de una subcarpeta adicional.
4. Si tenés una carpeta `VERIFICACION` dejada por el parche anterior, movela fuera de la IDE. No borres tus logs de funcionamiento ni tus datos: el residuo eran los `.log` de la verificación que yo había incluido en la entrega.
5. Desde esa carpeta ejecutá:

```bat
npm install
npm run validar
npm run build
```

Reiniciá con tu lanzador PC original y recargá con Ctrl+F5.

## Cambios
- Arriba a la izquierda: solo Chat · Opciones · Previsualizador. El chat comienza justo debajo de esa barra compacta, sin la barra de pestañas anterior.
- Opciones: Conversaciones, Archivos, Tareas, Editor, Motor, Superación e Interfaz.
- Tareas presenta la tarea y su entregable; la lista de puertos y Reconectar están en Motor, usando la misma muestra de telemetría.
- La superación del agente conserva su funcionamiento automático y el informe está accesible desde Opciones.
- El sandbox se prepara aunque no se abra su pestaña. El previsualizador se abre únicamente a petición del usuario; las ediciones no secuestran el chat.
- El espejo del disco se actualiza en segundo plano, omitiendo buffers modificados y evitando repetir actualizaciones sin cambios. No lee durante el streaming ni cuando la ventana está oculta.
- Las acciones manuales de sincronización/compilación se conservan en Interfaz, no como botones del editor. El registro de creación está disponible en el previsualizador y en el workbench.
- Se conservan los cuatro módulos de paleta/conversación omitidos por la base contaminada de la entrega anterior.

## Verificación y límites
Ver `VERIFICACION-RESULTADOS.json` y `VERIFICACION.md`. No se incluyen `.log` ni `node_modules`.
Las comprobaciones del navegador usan respuestas simuladas: comprueban interfaz y navegación, NO inferencia real de Ollama ni despliegue de un proyecto real en el sandbox de tu PC.
El funcionamiento real en Windows queda pendiente de tu veredicto.
