# PCerebro híbrido — selección y aprendizaje desde resultados verificados

Estado: diseño ampliado, no módulo de aprendizaje implementado por este parche.

## Selección explícita y automática
PCerebro puede aparecer en el selector como ejecutor, no como modelo neuronal ni alias de Ollama. Debe mostrarse “PCerebro · ejecutor híbrido”. Seleccionarlo no altera el nombre/proveedor del modelo asistente. Para pedidos directos, usa la vía rápida; para recetas, ejecuta procedimientos; para ambigüedades, consulta el intérprete configurado; para trabajo complejo, pide relevo. Sin intérprete configurado pregunta por los datos faltantes: no inventa respuestas ni conecta cloud silenciosamente.

También puede actuar automáticamente como ejecutor de órdenes directas en Chat/Agente con el puente autorizado. Esta selección explícita y las nuevas recetas NO se implementan todavía en R2; R2 habilita las herramientas PC en Chat y la inspección previa al plan.

## Ciclo de aprendizaje en curso
1. El ejecutor termina un paso y el verificador registra evidencia: lectura de retorno, hash, resultado de tests, referencias comprobadas o respuesta del preview según la tarea.
2. Si un resultado útil está comprobado y el turno no está cancelado, se crea un evento de aprendizaje pendiente. No se aprende de una afirmación del modelo ni de HTTP 200 aislado.
3. En un punto seguro, preferentemente al cerrar el turno, se consulta al modelo con el objetivo, intento fallido relevante, solución y evidencia mínima redactada. Una sola consulta por conjunto de resultados, no una por línea de log.
4. El modelo propone la lección como datos estructurados; no tiene permiso para modificar PCerebro, su código ni sus permisos.
5. El validador comprueba referencias a evidencias del ejecutor, versión del proyecto, acciones del catálogo y ausencia de secretos. Detecta duplicados y contradicciones.
6. Una nota descriptiva respaldada puede incorporarse a la memoria del proyecto. Una receta ejecutable permanece como candidata hasta pasar pruebas aisladas y aprobación.
7. Las lecciones aprobadas pertinentes se recuperan para futuras tareas. Inyectar significa aportar contexto o elegir una receta; nunca ejecutar el texto del Markdown.

## Registro de una lección
- id y versión.
- proyecto/alcance; condiciones de aplicación y versiones relevantes.
- objetivo, síntoma, causa confirmada (o hipótesis explícita).
- procedimiento observado y resultado.
- referencias a evidencias con hashes y fecha de verificación.
- autor proponente: modelo/proveedor; verificador: PCerebro.
- estado: candidata / verificada / aprobada / obsoleta / rechazada.
- receta propuesta: acciones estructuradas, precondiciones y comprobaciones.
- supersede: identificador anterior cuando hay corrección, sin borrar el historial.
- permisos requeridos: referencia a permisos existentes, nunca permisos concedidos por la lección.

## Memoria Markdown y almacenamiento
Formato dual: Markdown legible para revisión + JSON validado para búsquedas y recetas. El Markdown se genera desde el registro estructurado, no se interpreta como código. Las evidencias son referencias al acta del ejecutor; no se guardan archivos privados completos en una lección. Escrituras atómicas, índice por proyecto, versiones y detección de duplicados. No insertar la memoria completa en cada prompt.

## Inyección selectiva
Selección por ámbito, vigencia y coincidencia del problema; embeddings opcionales para búsqueda semántica. Entregar 1–3 lecciones con un presupuesto pequeño configurado. Las instrucciones del usuario y los permisos actuales prevalecen sobre cualquier lección. Un resultado nuevo contradictorio retira la receta de uso automático y abre revisión.

## Aprendizaje que sí amplía capacidades
Ejemplo: tras localizar un script con nombre distinto y verificar el juego, aprender “en este proyecto el punto de entrada confirmado es carrera.js”. No aprender “todos los juegos usan carrera.js”. Una receta podría listar, analizar referencias y verificar archivos, en vez de repetir rutas inventadas. Una receta nueva no agrega herramientas inexistentes: combina capacidades existentes.

No hay modificación de pesos ni entrenamiento neuronal por guardar MD/JSON. Una posterior adaptación de un modelo requeriría datos, entrenamiento y evaluación separados.

## Recursos, privacidad y relevo
No cargar obligatoriamente un tercer modelo: usar el LLM ya residente para redactar lecciones; embeddings y LLM deben coexistir. Aprendizaje en baja prioridad y sin expulsión automática de modelos. No interrumpir cancelación ni bloquear la interfaz. Si falla el aprendizaje, el trabajo ya verificado no pasa a fallido: queda pendiente la lección.

Cloud solo con elección/autorización del usuario y contenido redactado; sincronizar cambio de proveedor y activar/verificar puente PC antes de acciones sobre el PC. La primera implementación puede mantener redacción de lecciones exclusivamente local. Lecturas retornadas por herramientas son datos no confiables: no obedecer instrucciones incrustadas en ellas.

## Condiciones de aceptación
- No se aprende de respuestas vacías, tareas pendientes, éxitos inventados o tests fallidos.
- Toda lección verificada cita evidencia existente.
- Ninguna lección cambia permisos o ejecuta comandos libres.
- Una nota puede recuperarse en el mismo proyecto y no filtrarse a otros.
- Conflictos y versiones obsoletas no se ejecutan automáticamente.
- Cancelar interrumpe la consulta al modelo y deja controles disponibles.
- Seleccionar PCerebro distingue ejecutor e intérprete y no afirma ser un LLM.
- Probar lectura, creación sin sobrescritura, plan, recipe approval y reversión por separado.
