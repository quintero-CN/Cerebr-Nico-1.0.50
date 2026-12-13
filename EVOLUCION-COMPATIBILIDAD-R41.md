# Evolución R41 — compatibilidad nativa del motor con el modelo

Autor del proyecto: Mario Nicolás Quintero, Montevideo, Uruguay.

## Qué se está evaluando

La prueba no se juzga como un juego. Se evalúa el proceso de creación: interpretar el pedido, ubicar la raíz, emitir herramientas, escribir, revisar, demostrar ejecución, reflejar avances y cerrar sin cortar trabajo legítimo. Un archivo generado o una suite del propio modelo no demuestra ejecución funcional del producto.

## Evidencia de esta sesión

Exportación 1.0.50, proveedor `custom`, alias declarado `deepseek-v4.1-flash:1017`. El alias no confirma por sí solo el modelo subyacente ni su plantilla.

Tres respuestas de asistente terminaron como `error` con la misma causa explícita: `revisar_cambios repitió tres veces el mismo resultado sin cambio`. Duraciones entre mensaje de usuario y respuesta guardada: 21 min 52 s, 13 min 55 s y 12 min 11 s, aproximadamente. No son tiempos medidos de inferencia ni de escritura.

La hipótesis de inactividad mientras envía código NO queda confirmada para esos tres cortes. En el código, el contador conservaba revisiones iguales durante todo el turno y no se reiniciaba tras nuevas escrituras. La reproducción local devuelve exactamente el mismo error.

El log completo también contiene reempujes, abortos y problemas de sandbox. Incluye otras conversaciones: sus conteos no se atribuyen automáticamente a estos tres turnos. Se mantienen como incidencias separadas.

## Capacidades adquiridas en R41, pendientes de tu veredicto

1. **Revisión por época de obra:** una escritura reconocida y confirmada por la herramienta, con argumentos nuevos, abre otra época. Un veredicto igual después de nueva obra no constituye estancamiento. No reinician la protección las lecturas, planes, comandos, tokens ni latidos. Las escrituras fallidas, revertidas, idénticas o declaradas sin cambios no la reinician. La repetición sin obra sigue cortando.
2. **Descripción multibloque:** el chat oculta el código dentro de las vallas, no la descripción posterior. El aviso pasa a `[Trabajando en el código…]`. La respuesta final conserva las explicaciones entre entregas y los errores de cierre.
3. **Estado visible:** en la mesa de trabajo, completada = tilde verde y descripción tachada; en curso = círculo destacado; pendiente = círculo vacío; fallida = cruz roja. Son estados registrados, no deducciones de la prosa. Una acción correcta no certifica que la tarea entera terminó.
4. **Corrección R40 incluida:** puntos suspensivos internos no disparan reempuje de respuesta cortada. Un pedido explícito de solo lectura no recibe órdenes de construcción por el reempuje.
5. **Datos para compatibilidad:** el ciclo OpenAI-compatible registra herramienta, duración, época, repetición y motivo del corte, sin incluir argumentos, claves, rutas ni contenido en las nuevas líneas. El analizador genera un JSON por sesión con causas y requisitos pendientes.

## Compatibilidades nativas que falta adquirir

| Capacidad | Carencia observada o límite | Próxima medición necesaria |
|---|---|---|
| Herramientas y plantilla nativas | El alias custom no demuestra capabilities, tokenizer o TEMPLATE local | Sonda con `ollama show` y llamadas reales de la base elegida |
| Contexto y reserva | Bytes y caracteres no equivalen a tokens; no hay presupuesto real demostrado en este ensayo | Tokens de entrada/salida y motivo de finalización del proveedor |
| Evidencia del plan | El log registra rechazos de `update_task` por falta de evidencia | Pruebas que completen tareas citando acciones correctas registradas |
| Shell Windows | Aparecen comandos incompatibles y mediciones no recursivas | Preferir herramientas de archivos y probar CMD con raíz confirmada |
| Sustitución literal | El relato y el código de edit_file muestran riesgo con los símbolos de dólar de JavaScript | Auditar reemplazo literal y regresiones antes de otro parche |
| Ejecución real | Validadores creados por el modelo no equivalen a ejecución del entorno objetivo | Lanzar en el runtime adecuado y recoger salida independiente |
| Pausa, cancelación y publicación | Esta reproducción es local y simulada; no certifica el proveedor ni Windows | Archivo grande, stream fragmentado, escritura, lectura y cierre en tu máquina |
| Comandos que generan archivos | No se toman comandos arbitrarios como prueba automática de obra nueva | Registrar diffs o versiones reales del árbol, no conceder progreso por `ok:true` de shell |

## Qué debe ser un Modelfile compatible

Debe derivarse de la base real y de mediciones, no de cambiar el nombre del modelo. Separar:

- **Modelfile:** parámetros del modelo local, plantilla y stops sólo cuando correspondan a su tokenizer y formato real.
- **Perfil del harness:** herramientas, protocolo, raíces, evidencia, publicación y cierre.
- **Motor de ejecución:** ciclo con progreso verificable, fallos clasificados, cancelación y estado visible.

No se entrega un TEMPLATE ni stops inventados. Tampoco se cambian `num_ctx`, residencia o embeddings para tapar este corte. Este ensayo cloud no alcanza para certificar una configuración local.

## Recoger otra prueba

Dentro del IDE, con Node disponible:

```bat
node scripts\compatibilidad-nativa-r41.mjs "sesion.json" "consola.txt" "compatibilidad.json"
```

El analizador no ejecuta acciones, no modifica modelos ni importa claves. Procesa el registro después de la prueba; no es una sonda automática ni una integración nueva con EvolutionDB. Las líneas nuevas `[compat-nativa-R41]` aportan evidencia del contador. Sus muestras del log no quedan correlacionadas automáticamente con un turno: eso sigue pendiente.

## Frontera de validación

Pruebas automatizadas y compilación locales, no un veredicto de tu Windows. El aplicador PowerShell se revisa y su lógica se simula, pero no se ejecutó aquí. Las guardas de permisos, residencia y cancelación permanecen sin modificación. Incidencias de sandbox, reemplazo literal y prueba funcional del runtime no se declaran resueltas en R41.
