# Guía vigente — CerebroNico PC 1.0.50

Actualización: 1 de diciembre de 2026. Parche GUARDIA-PLAN, sin cambio de versión.

## Qué documentación utilizar

La versión instalada se comprueba en `package.json`, no por el número de un informe antiguo. Esta página es la entrada operativa para este parche. `INDICE_MAESTRO.md` conserva el catálogo histórico; sus fechas y afirmaciones antiguas no certifican el estado de la entrega actual.

Los archivos con otras versiones pueden ser historia, especificaciones o versiones de componentes, no necesariamente versiones de la aplicación. Se conservan por trazabilidad. No se elimina ni se mueve documentación en este parche: podría haber enlaces o referencias que dependan de ella. El contenido no revisado se considera referencia histórica, no una instrucción de instalación vigente ni una prueba de validación actual.

## Guardia independiente por hilo y proyecto

- La guardia usa la misma identidad estable del hilo y raíz de proyecto que la hoja persistente. La raíz normaliza barras, mayúsculas y barra final como la hoja existente.
- Ollama, Gemini y OpenAI-compatible obtienen la guardia del contexto de su petición. El nombre del modelo no forma parte de la clave.
- Dos hilos o dos raíces no comparten la secuencia de sospecha. Peticiones concurrentes de hilos distintos se aíslan; dos turnos simultáneos del mismo hilo/proyecto se rechazan.
- La sospecha legítima se conserva entre continuaciones del mismo hilo/proyecto, incluso al cambiar de modelo. Este parche no convierte cambiar de modelo en una forma de eludir la guardia.
- Sin identidad de petición se crea una guardia nueva, nunca un estado global de respaldo.
- La caché tiene como máximo 256 entradas. Las inactivas caducan tras 24 horas o se expulsan por antigüedad cuando falta espacio. Nunca se expulsa una activa. Al reiniciar el servidor la sospecha en RAM se reinicia; el plan, su historial y evidencia siguen en disco.
- Se mantienen los umbrales de repetición, los controles de escritura, el techo de pasos y los permisos. No garantiza que todo turno largo termine ni resuelve todos los cortes legítimos.

## Plan activo y revisiones

Cada tarea tiene un ID estable. Repetir el mismo plan conserva estados y evidencia. Cambiar espacios en la descripción no crea otra versión semántica.

Al cambiar una descripción o criterio se conserva el mismo ID activo y se archiva la versión anterior, con su estado y acciones. La versión nueva queda pendiente y exige evidencia nueva: no hereda un completed anterior. El historial no se cuenta entre pendientes activos.

Omitir una tarea del nuevo plan no la cancela: un pendiente independiente sigue activo. Si otra tarea la sustituye, debe declararse explícitamente, por ejemplo:

```json
{"tasks":[{"id":"corregir-colision","description":"Corregir el obstáculo fantasma","reemplaza":["corregir-muros"]}]}
```

La tarea sustituida se archiva, no se marca completada. Se rechazan IDs inexistentes, sustituciones múltiples o incluir a la vez una tarea y su sustitución.

### Planes ya duplicados

Las tareas antiguas con sufijos de revisión se archivan automáticamente sólo si el registro de cambios de la hoja prueba que eran una versión anterior de una ID todavía activa. El nombre parecido o el sufijo `-r2` no bastan. Si falta esa procedencia, la tarea se conserva; necesita una sustitución explícita. La migración es idempotente. Antes de devolver una hoja que requiere migración se crea una copia íntegra del JSON original con sufijo `.pre-guardia-plan.bak`; la hoja no se sobrescribe en esa lectura. Su vista se aplica al leer la hoja y se guarda junto con la siguiente acción registrada.

El historial completo de revisiones se conserva en la hoja; el registro breve de acciones activas mantiene el límite existente. Las acciones archivadas no autorizan el cierre de un requisito redefinido.

## Aplicar y comprobar

Este es un parche delta únicamente para el paquete CN-PC1050-PLAN. No es una instalación completa ni un instalador EXE. Cierra el servidor y usa el aplicador de la entrega: verifica los hashes de la base, respalda los archivos que modifica, copia únicamente los archivos previstos y comprueba los hashes finales. No toca RACER-3D ni reinstala dependencias.

Después, desde la carpeta que contiene `package.json`:

```bat
node VERIFICAR-PLAN.cjs
npm run validar
npm run build
```

Conserva el respaldo hasta obtener tu veredicto Windows. La reversión de fuentes no restaura automáticamente hojas: su historial y las copias previas de migración se conservan. Después de construir, `dist` es un artefacto nuevo; el manifiesto de entrega sirve para comprobar los archivos recibidos antes de construir, no para declarar idéntico un build posterior. El diseño incluye pruebas de aislamiento y revisión; consulta RESULTADOS-GUARDIA-PLAN.txt para los resultados realmente ejecutados y lo que permanece sin verificar.

## Fuera de alcance

No cambia el reconocimiento de pruebas negativas, el falso aviso de completitud para archivos sólo leídos, otras guardias globales como la de reescritura, el renderizado de todos los paneles ni la política de pasos. No se certifican inferencia real, RAM física, ACL, EXE ni finalización automática de RACER-3D. Una validación local no sustituye el veredicto Windows.
