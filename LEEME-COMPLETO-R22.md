# CerebroNico-PC v1.0.50 · COMPLETO R22 — VIDEO Y AUDIO NATIVOS

**Qué es este paquete:** el CN1050 completo (base «SIN-VIDEO-R21») con el motor
de video y audio de R22 **integrado en el motor** y ya aplicado. No hay que
correr ningún aplicador: abrís, instalás dependencias y validás.

---

## 1. Qué quedó adentro

| Capa | Archivos | Qué hace |
|---|---|---|
| Criterio puro | `src/engine/video/*` (15) | Planes, tiempos, transiciones, audio, formatos, subtítulos. Sin fs ni procesos. |
| Mundo | `scripts/video-mundo.ts` | ffmpeg/ffprobe, disco, TTS. El único con `child_process`. |
| Taller | `scripts/video-herramientas.ts` | 21 herramientas JSON-in/JSON-out (también usables por CLI). |
| **Nativo** | `src/engine/packVideo.ts` + `video/esquemaNativo.ts` | Registra las 21 en el `toolRegistry` y las despacha en proceso. |
| Manuales | `src/engine/manuals.ts` | 21 fichas: cuándo usar cada una y el error típico. |

Las 21 herramientas: `motor_estado`, `video_guion_validar`, `video_pista_crear`,
`video_pista_ver`, `video_pista_listar`, `video_pista_ajustar`,
`video_pista_borrar`, `audio_marcas`, `audio_medir`, `audio_procesar`,
`audio_extraer`, `voz_sintetizar`, `voces_listar`, `imagen_obtener`,
`video_render`, `video_verificar`, `video_preview`, `video_adaptar`,
`video_recortar`, `video_gif`, `subtitulos_transformar`.

**Regla de oro:** la escritura va a la OBRA CONFIRMADA de la sesión (la misma
que `write_file`). Sin obra abierta, la herramienta dice que no hay raíz y no
escribe nada en la carpeta de instalación.

---

## 2. Instalar y validar (Windows)

```
npm install          (una vez; Node 22)
npm run validar      (la suite completa del CN1050)
PROBAR-R22.cmd       (las 5 pruebas del motor de video: 342 comprobaciones)
```

`PROBAR-R22.cmd` necesita `ffmpeg` y `ffprobe` en el PATH. Si no están, las dos
pruebas de render fallan con el motivo — no se simula el resultado.

Uso desde el agente, sin registrar nada:

```
«Mirá qué puede hacer esta máquina con video»        → motor_estado
«Convertí guion-ejemplo.txt en un video con voz»     → guion → pista → voz → render
«Pasalo a 9:16 y mostrame la hoja de contacto»       → video_adaptar → video_preview
```

---

## 3. Evidencia de esta entrega (Linux, ffmpeg 7.0.2, Node 22)

- `npx tsc --noEmit` → **0 errores**.
- `npm run build` → **OK**; `dist/server.mjs` incluye el pack y `node --check` pasa.
- Motor de video: **265/265** (77 + 150 + 10 + 28).
- Cableado nativo: **77/77** (`tests/videoNativo.test.ts`).
- Suites afectadas por el catálogo (16): **todas verdes**, detalle en
  `docs/R22-INTEGRACION-NATIVA.md` §5.

## 4. Lo que NO está verificado acá (se dice, no se disimula)

- Windows/PowerShell con las 21 herramientas y SAPI real (el lazo SAPI es el de R21).
- `npm run validar` completo: en este entorno se corrieron las suites afectadas y
  las del video; la corrida integral de 351 suites es la que hacés vos.
- Instalador/EXE y ACL.
- Detección de BPM (no existe: la grilla se declara), ni «entender» el encuadre:
  el recorte lo juzga la hoja de contacto.
- **El render bloquea el proceso mientras ffmpeg trabaja** (`spawnSync`, igual que
  el CLI de R22). Renders largos = IDE ocupada hasta que termina.

## 5. Si algo sale rojo

No se da nada por bueno con rojo. Mandá la salida completa de `npm run validar`
(y de `PROBAR-R22.cmd` si es video): con el nombre de la suite y las líneas del
fallo se reproduce con `npx tsx tests/<suite>.test.ts` antes de tocar nada.
