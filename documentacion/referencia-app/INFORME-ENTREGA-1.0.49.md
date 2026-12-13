# Informe de la entrega — PC 1.0.49 (28/11/2026)

Autor de CerebroNico: Mario Nicolas Quintero, Montevideo, Uruguay.

## 1. Por qué no arrancó y por qué el veredicto dio 9 tipos y 11 fallos

Dos causas, ninguna del motor:

1. **Base equivocada.** La entrega anterior era un diff para la base COMPLETO-UI. Se aplicó sobre la carpeta del repo original, que no tiene `src/components/PaletaComandos.tsx`, `src/components/Previsualizador.tsx`, `src/components/MesaConversacion.tsx` ni `src/engine/paletaComandos.ts`; el `App.tsx` nuevo los importa. De ahí los `TS2307`, los 5 suites que no llegaron a correr y los 2 tests del catálogo que no estaban en disco (`opcionesInterfaz`, `telonPrevio`).
2. **`dist/server.mjs` sirviendo Vite.** El log dice `NODE_ENV=development`; con un `.env` así, el bundle servía `/src/*`, que no está compilado en la carpeta publicada, y el proceso moría. 

Esta entrega es **completa** (1064 archivos: todo `src/`, `server/`, `tests/`, `scripts/`, `docs/`, `public/` y `dist/` compilado). No es un diff: no depende de qué base tenga la carpeta.

## 2. Arreglo de raíz del arranque

`src/engine/modoArranque.ts → elegirCliente()` (puro, probado): si corre el bundle y existe `dist/index.html`, se sirve `dist/` y NODE_ENV se ignora (el log lo dice). `npm run dev` (tsx) mantiene Vite; `CN_USAR_VITE=1` lo fuerza.

## 3. Lo que se continuó (pendientes de la tanda anterior)

- **Restauración (P2) cableada**: `POST /api/turns/:id/restore`, simulación previa, precondición de hash, respaldo, verificación final, vuelta atrás, negativa con inventario parcial/binario/raíz ajena. 33 comprobaciones con filesystem real.
- **Broker ACL de Windows**: `server/sandboxAcl.ts` + `scripts/sandbox-acl.ps1` (token restringido con SID `S-1-5-12`, Job Object con `KILL_ON_JOB_CLOSE`, ACL acotada con retirada, probe dentro/fuera), apagado por defecto (`CN_SANDBOX_ACL=1`), 41 comprobaciones de política y de script. **No probado en Windows y no conectado al ejecutor de herramientas**: no se declara confinamiento activo.

## 4. Verificación ejecutada

- `tsc --noEmit`: 0 errores.
- Validación completa: **13.038 comprobaciones, 0 fallos, 348 suites, 0 sin correr** (árbol de trabajo con `node_modules` real).
- Paquete final extraído sobre una copia de la base original que falló: `tsc` 0, 13.038 comprobaciones, y el único fallo fue la valla `peluza` tomando mi enlace de `node_modules` como archivo; aislada con defecto real da 26/0.
- Las 11 suites que fallaron en tu máquina pasan una por una en esa misma base con este paquete encima.

## 5. Límites (no se disimulan)

- No se ejecutó Windows: BAT, ACL e inferencia real con Ollama quedan a tu veredicto.
- Checkpoints: solo ejecutor central de `/api/ai/stream`; no cubren escrituras por API, plugins ni procesos externos.
- La restauración no revierte correos, red ni paquetes instalados.
- `full` en ACL no existe como repliegue: si el probe falla, el ejecutor queda apagado.
