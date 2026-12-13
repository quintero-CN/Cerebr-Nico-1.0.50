# Restauración de archivos por turno (P2) — estado real

`server/restaurarTurno.ts` + `POST /api/turns/:id/restore`. Autor de CerebroNico: Mario Nicolas Quintero, Montevideo, Uruguay.

## Reglas

1. **Simulación primero**: `{"file":"x", "simulate":true}` devuelve el plan sin escribir.
2. **Precondición medida en disco**: el archivo tiene que estar exactamente como lo dejó el turno (hash posterior). Si cambió después, no se escribe nada.
3. **Sin inventarios parciales**: turnos con inventario recortado, secretos omitidos, cambio de raíz o turnos simultáneos no se restauran (no se puede afirmar el estado anterior).
4. **Solo texto**: de un binario se guardó hash y tamaño, no bytes; se rechaza en vez de inventar contenido.
5. **Respaldo y verificación**: lo actual se copia a `.cerebro-db/checkpoints/restore-backups/<turno>/`; al terminar se comprueba el hash y, si no coincide, se devuelve el respaldo.
6. **Raíz del turno**: si la raíz registrada no es la raíz actual, se niega.

## Qué NO revierte

Restaurar un archivo no revierte correos, red, paquetes instalados, procesos ni otros efectos externos. La UI solo ofrece «Deshacer» cuando el plan lo permite; no hay restauración masiva del turno.

## Cobertura

Solo cambios observados del ejecutor central durante `/api/ai/stream`. Escrituras por API, plugins, subagentes o procesos externos no están cubiertas por el checkpoint.

## Validación

`tests/restauracion.test.ts` (33 comprobaciones, filesystem real): sin confirmación no escribe, restaura y verifica, guarda respaldo, no deja `.tmp`, rechaza archivo cambiado, binario, inventario parcial, ruta con `..`, raíz ajena y turno abierto.
