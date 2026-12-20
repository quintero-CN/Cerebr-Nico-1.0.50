# PCerebro — parche acumulativo R31R4 + raíz única

Edición PC **1.0.50**, sin subida de versión. Un solo paquete incorpora el parche PCerebro anterior y las correcciones de raíz de esta entrega. No modifica package.json/package-lock, ajustes persistidos, claves ni presets de permisos. No vacía ni copia juegos.

## Aplicar en Windows

1. Detén la IDE y sus tareas. Conserva tus archivos y respaldos.
2. Extrae la carpeta `PCEREBRO-R31R4-RAIZ` dentro de la raíz completa de tu instalación: `C:\Users\BirdBox\Downloads\CNpc 1050\CerebroNico-PC-v1.0.50-COMPLETO`.
3. Ejecuta `APLICAR-PCEREBRO.cmd` dentro de esa carpeta. También puedes hacerlo desde la raíz de la IDE:

```cmd
node PCEREBRO-R31R4-RAIZ\aplicar-pcerebro.mjs --comprobar
node PCEREBRO-R31R4-RAIZ\aplicar-pcerebro.mjs
npm run lint
npm run validar
npm run build
```

El aplicador admite únicamente las firmas conocidas de la base CN-PC1050-COMPLETO-R31R4 o del parche PCerebro R31R4 anterior. No pisa cambios desconocidos. Verifica todos los archivos antes de escribir; conserva un respaldo propio, distinto del respaldo anterior. Aplicarlo dos veces solo comprueba integridad. `REVERTIR-PCEREBRO.cmd` restaura los bytes que había antes de ESTA aplicación, y se niega si detecta modificaciones posteriores.

## Correcciones de esta entrega

- **Nuevo chat** archiva/limpia conversación sin crear carpetas ni cambiar la obra.
- **Crear trabajo nuevo** es la acción explícita que reserva otra carpeta; el proyecto anterior permanece intacto.
- En modo Agente, un plan de obra sin proyecto abierto se bloquea con explicación: no inventa `trabajo-nuevo-N`.
- El modo Chat y las acciones directas PCerebro reconocidas (como crear archivo en el Escritorio) no necesitan un proyecto: no se bloquean ni crean carpetas.
- El selector de carpetas adopta la ubicación existente en el registro, conservando su nombre y contenido: no la copia ni la siembra.
- Antes del plan se comprueban registro, carpeta vinculada y raíz del trabajo. Una contradicción bloquea el envío.
- La raíz se captura al comenzar el turno; el ejecutor comprueba que no haya cambiado antes de realizar cada herramienta.
- `abrir_proyecto` no permite que el agente sustituya una obra ya confirmada por otra durante el turno.
- Preview rechaza un destino distinto del registro **antes de matar o reiniciar procesos**. No se reinicia el puente PC para arreglar una contradicción de carpetas.
- **Traer los archivos del sandbox** permite confirmar explícitamente el cambio de proyecto en el editor y conserva su resguardo de buffers.
- Prueba de texto UTF-8 con `ñ`: lectura con codificación explícita, igual que la escritura del puente; evita depender de la codificación por defecto de Windows.
- Las dos suites que usan Python comparten detección por ejecución real: Python incluido, `py -3`, `python`, `python3`. Un alias de Microsoft Store no cuenta como intérprete operativo. Si falta Python siguen en rojo: no se omiten comprobaciones.

## Qué debes validar

1. Abre **RACER-3D** desde el selector y trae sus archivos al editor. Verifica que la raíz indicada sea exactamente la carpeta existente.
2. Abre un chat nuevo. No debe aparecer una carpeta `trabajo-nuevo-N` ni cambiar el proyecto abierto.
3. Envía el plan sobre RACER-3D. Plan, escritura, árbol y preview deben permanecer en esa raíz; si el agente intenta abrir `trabajo-nuevo-5`, debe recibir un bloqueo y no crearla.
4. Durante un turno, cambiar manualmente la obra debe impedir que las siguientes herramientas trabajen en la nueva raíz sin reenviar el turno.
5. Solo al pulsar **Crear trabajo nuevo** debe aparecer otra carpeta, con la obra anterior intacta.
6. Repite `npm run validar` y pega el veredicto completo, incluyendo suites que no llegaron a ejecutarse.

## Pendientes que NO se dan por resueltos

El rojo Windows de `bucleAutonomo` (18.361 ms frente a 4.000 ms) **no se reprodujo en este entorno**. No se elevó el umbral ni se desactivó su prueba. No se afirma que haya quedado corregido. Los reinicios reales del puente y los bucles de servicios siguen pendientes de evidencia de Windows; esta entrega solo evita reiniciar preview para un destino contradictorio.

Inferencia real, residencia física conjunta en RAM, ACL, instalador, EXE y flujo completo en Windows no quedan probados por el build local. **Falta tu veredicto.**
