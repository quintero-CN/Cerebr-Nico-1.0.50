# Parche de comunicación local R2 — CerebroNico 1.0.50

Esta versión **no reemplaza archivos completos**: aplica 16 ediciones puntuales verificadas. Por eso funciona tanto con la copia que audité como con la que tienes instalada, aunque difieran en bloques R83.

## Qué corrige

1. **Los ajustes explícitos dejan de ser sobrescritos.** `num_thread`, `keep_alive` y `think` se respetan; los valores históricos quedan sólo como respaldo. `CN_OLLAMA_HILOS` sigue mandando cuando se define.
2. **La capa de autenticación ya no impone residencia** sobre un `keep_alive` explícito.
3. **Diagnóstico de respuestas vacías:** el chat acumula texto, razonamiento y llamadas por separado. Si aparece una herramienta en el carril sin herramientas, se informa y **no se ejecuta**.
4. **Presupuesto visible:** el chat comprueba el tamaño del turno antes de inferir. Si se excede, lo informa con las cifras estimadas en lugar de fallar sin explicación.
5. **Empaquetado con causa legible:** preflight de Node 22.12+ y de herramientas antes de `predist`; el guardián acepta el binario Electron de la plataforma anfitriona.
6. **Generador de Modelfiles:** la comprobación de entrada funciona en Windows (`pathToFileURL`).

No se tocan permisos, validación de argumentos, acceso PC/editor, modelos ni Modelfiles existentes.

## Aplicar

1. Cierra CerebroNico y sus servicios.
2. Arrastra la carpeta raíz del proyecto sobre **APLICAR.cmd** (o pasa la ruta como argumento).
3. `npm run build` y después `npm start`.

Si una edición no encuentra su ancla, **no se escribe nada en ese archivo** y se indica cuál es. Envía ese archivo y se adapta; el parche nunca adivina.

## Verificar

- **VERIFICAR.cmd**: sólo informa; no escribe.
- `npm run test:parche-ollama`: 19 comprobaciones del parche.
- `npx tsx tests/estabilidadOllamaR26.test.ts`
- `npx tsx tests/normalizarOllama.test.ts`
- `npx tsx tests/empaquetadoDist.test.ts`

## Revertir

**REVERTIR.cmd**. Restaura los originales exactos guardados en `.cn-parche-comunicacion-1050-r2` y se niega si detecta cambios posteriores tuyos. Después, recompila.

## Sobre los nombres con sufijos

En `server/` hay copias como `perfilLocal (2).ts`, `*.antes-rendimiento-2026…` y `*.antes-r45-….bak`.

- Los `.bak` y `.antes-*` **no se compilan**: son inertes.
- Los duplicados que **terminan en `.ts`** (por ejemplo `perfilLocal (2).ts`) pueden entrar en la revisión TypeScript y pueden confundir diagnósticos.
- Este parche **no los borra ni los mueve**. Ejecuta **REVISAR-COPIAS.cmd** para ver la lista y decide tú. Conviene sacarlos de `server/` a una carpeta de respaldos fuera del proyecto.

## Límites

- No acelera el modelo por sí solo: hace que la configuración elegida llegue de verdad al motor y sea medible.
- No convierte el chat ligero en agente: eso sigue siendo una decisión explícita y autorizada.
- Probado con TypeScript, build y 259 comprobaciones usando tu `perfilLocal.ts`. También verifiqué aplicación, TypeScript y las 19 pruebas nuevas con la variante original auditada. No probado con tu Ollama ni en tu Windows.
