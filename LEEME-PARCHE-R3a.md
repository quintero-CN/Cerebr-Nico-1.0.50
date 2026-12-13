# CerebroNico PC 1.0.50 — PARCHE GENERAL R3a

R3a incorpora la base `engine.ts` aportada después del rechazo de R3. Sustituye al ZIP R3 completo; los nombres de los BAT y del respaldo se mantienen. Ver CAMBIO-R3a.md.

## Instalación con doble clic

1. Cerrá CerebroNico y sus procesos de desarrollo antes de aplicar. El parche no los mata ni los reinicia.
2. Extraé este ZIP en una subcarpeta de la raíz del proyecto, por ejemplo `PARCHE-GENERAL-R3`. La raíz es la carpeta que contiene `package.json`, `server.ts`, `src`, `server` y `tests`.
3. Abrí esa subcarpeta y ejecutá **APLICAR-GENERAL-R3.bat**. Comprueba toda la base antes de escribir y crea respaldo dentro del proyecto.
4. Si termina correctamente, ejecutá **COMPROBAR-GENERAL-R3.bat**. Ejecuta tipos, build, regresiones R3, nueve suites específicas y el veredicto completo. No instala dependencias.
5. Subí el ZIP **DIAGNOSTICO-GENERAL-R3…** creado en la raíz del proyecto. Si falla el empaquetado, los registros permanecen en la carpeta del mismo nombre. Revisalos antes de compartir por si contienen información privada.

También puede extraerse directamente en la raíz: los BAT contemplan ambos casos. No hace falta aplicar antes los ZIP de R1, R2 o capacidades. No uses después los aplicadores anteriores: pueden rechazar la base o reponer código antiguo.

## Alcance consolidado

- Chat PCerebro R2: despacho directo, herramientas PC limitadas, bloqueo de adjuntos en Chat con manos, controles por conversación, cancelación y comprobación de raíz.
- Capacidades R1: parser, ejecutor PCerebro y apoyo web. Conserva permisos y comprobaciones existentes.
- Cola y trabajo de fondo PC 1.0.50: integración de servidor, cliente, tipos y pruebas ya entregadas. Las propuestas se preparan sin efectos y se integran posteriormente; no se mezcla una propuesta de otro hilo o raíz.
- Corrección de pensamiento Ollama: se integra en el servidor y en el cliente consolidados, sin sobrescribirlos con la base antigua.
- Los 14 Modelfiles corregidos se incluyen en `modelos-opcionales`. **No se ejecutan ni se crean modelos al instalar el parche.** Su script original es una acción aparte y opcional; puede descargar bases y consumir disco/RAM. Estos perfiles sustituyen los perfiles iniciales anteriores.
- Documento de diseño de aprendizaje/híbrido. Se conserva como diseño: **no se implementa aquí RAG/LoRA nuevo, aprendizaje automático nuevo ni un selector híbrido nuevo**.
- Mantiene la versión de aplicación **1.0.50**, los ajustes existentes de inferencia y la política existente de residencia de LLM/embeddings. No se añade expulsión de modelos ni se desactiva el embedder.

## Reparaciones de los rojos observados

1. **Monolito:** `server.ts` queda en 11.716 elementos al dividir por salto de línea (11.715 líneas con el otro contador), debajo del contrato 11.718. No se sube el presupuesto ni se edita el contrato. El bloque de escritura segura de Chat sale al módulo ya existente `pcerebroControl.ts`; no se comprimen artificialmente comentarios para satisfacer la valla.
2. **JavaScript extraído por la prueba:** el `case pc_write_file` vuelve a ser el bloque original, ejecutable con sus dos dependencias `args` y `bridgeFetch`. La política específica de Chat se aplica en el envoltorio común y conserva registro de plan, raíz y evidencia. No se modifica la prueba para aceptar sintaxis TypeScript.
3. **Guardia Chat OFF:** identifica tanto Modo Chat como Puente PC OFF. Continúa denegando acceso; no se afloja la autorización.
4. **Cambio de modo:** el botón de cabecera y el selector general reinician la autorización PC a OFF al cambiar de modo. El botón Puente PC sigue permitiendo autorizar explícitamente Chat o Agente. Se mantiene el callback único y la cancelación del turno anterior. No se modifica Header.tsx: los registros aportados ya confirman las pruebas de ese componente, y no se recibió su fuente completo.
5. Las suites `escena3dCableada`, `puertosCableados` y `permisos` se incluyen en la ejecución individual para obtener sus salidas completas. Las otras tres incompletas observadas eran `pcerebro1050`, `herramientasPequenasVacio1050` y `cabeceraModoSinIdiomas1050`. No se las declara aprobadas sin ejecutar el veredicto real.

## Evidencia y límites

- **27 comprobaciones R3 locales**: sintaxis de 14 fuentes modificadas, límites de líneas, ejecución JS del case original, guardias, cancelación, cambio viejo rechazado, escritura vacía y relectura, no sobrescritura, fallos de listado/escritura/lectura y cableado de cola/pensamiento.
- **colaFondo: 21/21** y **trabajoFondo: 13/13**, ejecutadas sobre una copia con el parche instalado.
- Aplicador probado localmente: comprobación, aplicación, relectura, idempotencia, rechazo de una base modificada, reversión byte por byte y reaplicación.
- Estas **61 comprobaciones locales no equivalen a las 13.969 del usuario**. No se ejecutó el build ni el TypeScript completo ni todas las suites: los fuentes recibidos no incluyen `src` completo, `scripts` ni el contrato. Los BAT no fueron ejecutados en Windows en este entorno.
- No se afirma que los 16 rojos o las seis suites estén cerrados. El resultado de COMPROBAR-GENERAL-R3 en tu instalación es la siguiente evidencia necesaria.
- La comprobación de destino inexistente antes de escribir no es una creación atómica: se conserva la limitación del puente actual frente a otro proceso que cree el mismo archivo entre el listado y la escritura. No se promete resolver esa carrera en este parche.
- La visualización real de la interfaz y la inferencia en el equipo del usuario siguen pendientes.

## Base compatible y reversión

El aplicador admite únicamente contenidos conocidos de los fuentes aportados y de entregas previas enumeradas por hashes en MANIFIESTO.json. Acepta diferencias de finales de línea Windows/Linux. Si encuentra otro contenido, se detiene antes de escribir código: no fuerces su aplicación ni copies el payload manualmente.

Respaldo: `.parches/GENERAL-R3`. Para revertir, desde la raíz del proyecto:

```bat
node PARCHE-GENERAL-R3\APLICAR-GENERAL-R3.cjs --revertir
```

Si elegiste otro nombre para la subcarpeta, usá ese nombre. La reversión rechaza archivos cambiados después de aplicar: no elimina trabajo posterior en silencio. No restaura un build anterior; después de revertir hay que recompilar.

## d1-omni

La descarga reportada terminó correctamente. La consola aportada todavía no muestra una decisión completada. No se configura como modelo principal ni se conecta aquí `/v1/systemone`; eso sería una integración adicional. No es necesario para corregir estos rojos. Un clasificador nunca sustituye las comprobaciones deterministas de permiso, destino, cancelación y evidencia.
