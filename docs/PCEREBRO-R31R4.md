# PCerebro: diseño, capacidades y límites

## Responsabilidades separadas

```text
Sesión actual del chat
  ├─ Modo Chat → texto, sin herramientas ni materialización de adjuntos
  └─ Modo Agente
       ├─ orden directa inequívoca + PC ON
       │    → PCerebro determinista → puente autorizado → verificación → registro/Mesa/chat
       └─ tarea no reconocida como directa
            → modelo seleccionado + herramientas existentes + guardas

Catálogo estático → embedding seleccionado → candidatas ordenadas
                                    └─ no ejecuta ni abre permisos
```

El ejecutor, el modelo y el proveedor son conceptos distintos. Una acción directa puede terminar sin invocar al modelo. Para esas acciones, se declara PCerebro como ejecutor y se conserva cuál estaba seleccionado. El fichero PRUEBA-HERRAMIENTA anterior procedía del atajo determinista `pc-quick-action`; no probaba tool calling de un LLM.

## Modelo de aproximadamente 1B frente a agente capaz

| Capacidad | Modelo local ~1B en Chat | PCerebro directo, con cualquier modelo seleccionado | Modelo en Agente con herramientas |
|---|---|---|---|
| Conversar y resumir texto de la sesión | Sí, dentro de su ventana | No requiere LLM | Sí, sujeto a modelo y presupuesto |
| Crear archivo vacío o carpeta vacía por orden explícita | No ejecuta | Implementado y verificado mediante puente | Solo si la vía y permisos admiten la herramienta |
| Identificar Escritorio OneDrive real | No debe inventarlo | Se consulta al puente | Debe consultar herramientas, no adivinar |
| Planificar varios pasos y corregir errores | No garantizado por tamaño | Solo procedimientos directos implementados | Depende de capacidad, herramientas y guardas |
| Instalar Git/Python | No | Receta inactiva | No se acredita el nuevo flujo de instalación; herramientas existentes no equivalen a esa receta validada |
| Usar secretos fuera del chat | No | Flujo privado pendiente | No debe suponerse implementado |
| Elegir receta mediante embedding | No es una capacidad del LLM | Catálogo/búsqueda explícita disponibles; sin autoejecución | Las candidatas no son autorizaciones |
| Garantizar resultados | No | Compara evidencia concreta en acciones directas | Debe verificar; una frase de éxito no es evidencia |

**1B no significa agente capaz ni incapaz por definición.** El tamaño no prueba soporte de herramientas; hay que medir el modelo y la vía real. En este parche, una orden directa puede ejecutarse aunque el modelo seleccionado sea pequeño porque PCerebro no le pide planificarla. Fuera de ese conjunto, no se promete convertir cualquier modelo en un agente universal.

## Recetas disponibles y declaradas

- `crear-archivo`: resolución de carpeta → listado previo → escritura → lectura literal; se rechaza destino existente. Contenido vacío solo cuando está solicitado. Incluye el sondeo de disponibilidad; límite declarado de cinco llamadas.
- `crear-carpeta`: resolución → creación nueva → listado vacío; límite declarado conservador de cinco llamadas.
- `leer-listar`: disponibilidad/resolución y consulta; límite de dos llamadas.
- `instalar-programa`: declarada, **inactiva**. Falta motor de ejecución con fuente oficial, identidad del paquete, confirmación, UAC/licencia y verificación de versión.
- `validar-compilar`: declarada, **inactiva como nueva receta de PCerebro**. La validación del propio parche se ejecutó localmente; no equivale a activar esa receta en tu Windows.

El catálogo tiene revisiones, parámetros, permisos, condiciones de pausa, verificaciones, plazos y máximos. Estos campos documentan el contrato; todavía no existe un intérprete genérico que ejecute todas las recetas del catálogo. Las activas están implementadas por el ejecutor directo. No se confunde `activa` con validación física en Windows.

## Residencia de lenguaje y embedding

La solicitud HTTP de inferencia local retiene el lenguaje; la de embedding retiene el vectorizador. Se permite la pareja en el proceso nuevo de Ollama, sin inferencia paralela. Se conserva la expulsión manual. No se toca el modelo elegido ni las preferencias persistidas.

Un proceso que ya estaba vivo no recoge las variables nuevas del BAT. Hay que cerrarlo y arrancarlo otra vez. Dos residentes en `/api/ps` no prueban que sean los dos elegidos; el diagnóstico lo aclara y expone nombres y RAM medidos. Si no caben, no hay configuración que produzca RAM física: debe reducirse explícitamente modelo/contexto, no ocultarse una expulsión automática.

## Aislamiento y privacidad

El contexto de conversación se construye con la sesión actual. El buscador nuevo vectoriza únicamente la consulta explícita y el catálogo estático; no recupera otras conversaciones, ni indexa secretos o los archivos del usuario. Las vías anteriores de la IDE no se convierten silenciosamente en fuentes automáticas para el chat.

La coincidencia semántica es un puntaje, no una instrucción confiable. La búsqueda no da acceso a herramientas, no confirma un paquete y no lanza un instalador. El filtro de términos sensibles reduce accidentes comunes, pero no sustituye al formulario privado pendiente.

## Presupuesto cloud y frenos

Antes de llamadas GLM del ciclo compatible y de Chat Z.ai se cuenta texto serializado relevante, herramientas y reserva de salida. Se rechaza preventivamente el exceso; la estimación no se denomina conteo de tokens. No se corta silenciosamente la sesión cloud para pasar el umbral. El rechazo 1261 se informa como longitud; no genera relevo automático ni reenvío del mismo pedido.

El nuevo ciclo compatible detiene repetición exacta de resultados por herramienta/argumentos, texto repetido, techo de pasos y plazo. Se conserva trabajo realizado y se declara incompleto. No se dice que todos los motores compartan ya este orquestador ni que un freno pueda revertir efectos externos.

## Qué verifica la entrega y qué no

Las pruebas de fuente y comportamiento ejercitan HTTP local autorizado, cancelación entre controles, petición obsoleta, rutas simuladas y OneDrive, contenido vacío, registro previo a escritura, protección de sobrescritura, embeddings y presupuesto. El build produce cliente y servidor. Se revisó visualmente una representación de los controles de cabecera y panel nuevo; no es prueba interactiva de toda la IDE.

Windows, inferencia real, residencia conjunta en tu RAM, instalador, ACL, EXE y flujo privado de secretos requieren validación aparte. El cierre de esta entrega no sustituye el veredicto del autor.


## Corrección acumulativa: raíz única (3 de diciembre de 2026)

Nuevo chat no crea trabajo ni cambia carpetas. Crear trabajo nuevo sigue siendo explícito. La carpeta existente elegida se registra sin copiar ni sembrar. Antes de enviar el plan se verifica que raíz del trabajo, registro y carpeta vinculada coincidan. La raíz se captura al inicio del turno y se comprueba antes de cada herramienta. El agente no puede sustituir la obra confirmada mediante abrir_proyecto. Preview rechaza un destino contradictorio antes de reiniciar procesos. Traer del disco confirma el cambio de editor conservando resguardo de buffers.

Las pruebas Python leen UTF-8 explícito y detectan ejecución real de Python incluido, py -3, python o python3. Python ausente sigue siendo fallo. El rojo de rendimiento Windows no se reprodujo localmente: no se elevó su umbral ni se declara corregido. Reinicios reales de servicios, inferencia, RAM física, ACL, EXE y uso completo en Windows siguen pendientes. Falta el veredicto del usuario.
