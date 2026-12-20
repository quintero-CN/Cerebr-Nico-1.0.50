# R22-NATIVO — el motor de video es del motor, no de un CLI

**Qué es:** la integración de las 21 herramientas de R22 dentro de CerebroNico.
Ya no hace falta `npx tsx scripts/video-herramientas.ts` ni pegar un bloque a
mano: el pack `video` se registra al arrancar y el agente lo ve en su catálogo
como cualquier otra herramienta.

## 1. Qué se tocó (y qué no)

| Archivo | Cambio |
|---|---|
| `src/engine/packVideo.ts` | **Nuevo.** Registra el pack `video` con las 21 specs y despacha en proceso. |
| `src/engine/video/esquemaNativo.ts` | **Nuevo.** Traduce el esquema R22 (`tipo/minimo/maximo`) a JSON Schema y valida con el mismo criterio que el CLI. Capa pura. |
| `scripts/video-mundo.ts` | `RAIZ` pasa a ser fijable (`fijarRaiz`): la raíz es la obra confirmada de la sesión y se restaura al terminar. |
| `server.ts` | Importa, registra (`registrarPackVideo()`) y despacha (`ES_HERRAMIENTA_VIDEO`) antes del switch del núcleo, con `resolveSafePath(".")` como raíz. |
| `src/engine/toolRegistry.ts` | `"video"` entra en `PACKS_INTEGRADOS`: es pack builtin, no gasta los 4 huecos de MCP. |
| `src/engine/manuals.ts` | 21 manuales (uno por herramienta). |
| `src/engine/abordaje.ts` | El techo de detalle de la nube rápida se deriva del catálogo (~100 chars/herramienta) en vez del 2400 fijo. |
| `HERRAMIENTAS-PUENTE.md` | Familia 34 con las 21 filas; total 126 (67 en proceso + 59 externas). |
| `contrato-rutas.json` | Regenerado con `scripts/superficie.mjs` (11782 líneas, techo absoluto 13300). |
| `tests/videoNativo.test.ts` | **Nuevo.** 77 comprobaciones del cableado nativo (puras). |

**No se tocó** el criterio de `src/engine/video/*` (sigue sin fs ni procesos),
`scripts/video-herramientas.ts` ni `scripts/video-mundo.ts` en su lógica:
el taller es el mismo que ya pasaba 265 comprobaciones.

## 2. Las cuatro reglas de la integración

1. **Una sola autoridad de raíz.** El motor escribe en la obra confirmada de la
   sesión (`resolveSafePath(".")`), la misma que usa `write_file`. Sin obra,
   la herramienta devuelve `{ok:false}` con el motivo; no se escribe en la
   carpeta de instalación.
2. **Mismo contrato que el CLI.** `stdout` y respuesta del motor son el mismo
   JSON `{ok:true,…}` / `{ok:false,error,causa?}`. La validación previa es la
   misma (obligatorios, tipos, enum, mínimo y máximo), con la causa por
   parámetro y su ruta (`$.opciones.fps`).
3. **La raíz se restaura.** Cada llamada fija la raíz y la devuelve a la del
   proceso en `finally`, aunque la herramienta explote.
4. **Las llamadas se serializan.** ffmpeg ya bloquea el proceso; dos renders en
   paralelo solo se pisan los temporales. La cola es una sola.

## 3. Cómo lo usa el agente

En lenguaje natural, dentro del Chat o del Agente:

- «Mirá qué puede hacer esta máquina con video» → `motor_estado`.
- «Convertí este guion en un video con voz» → `video_guion_validar` →
  `video_pista_crear` → `voz_sintetizar`/`video_render`.
- «Corré esa frase dos segundos y bajá la música» → `video_pista_ajustar` +
  `audio_procesar` (no se regenera el guion).
- «Pasalo a vertical para YouTube Shorts» → `video_adaptar` → `video_preview`
  (la hoja de contacto es la que juzga el encuadre) → `video_verificar`.

El ciclo recomendado sigue siendo el de R22: `motor_estado` → guion → pista →
`audio_marcas` → ajustes → `video_render` (proxy) → `video_preview` → render
final → `video_verificar`.

## 4. Límite honesto (nuevo, por ser nativo)

`scripts/video-mundo.ts` ejecuta ffmpeg con `spawnSync` (así nació R21/R22).
En el motor eso significa que **el proceso de Node queda ocupado mientras dura
un render**: el resto de la IDE no responde hasta que ffmpeg termina. Es el
mismo comportamiento del CLI, pero ahora ocurre dentro del servidor. Está
documentado y no se disimula: para renders largos, conviene lanzarlos cuando el
usuario no está usando otra pestaña. Pasarlo a `spawn` asíncrono es un cambio de
la capa de mundo (25 llamadas), no de esta integración.

## 5. Evidencia de esta entrega

- `tsc --noEmit`: **0 errores** (incluye `scripts/video-*.ts` y el pack nuevo).
- `npm run build`: **OK** (vite + esbuild; `dist/server.mjs` contiene el pack,
  10 referencias a `video_render`/`registrarPackVideo`, `node --check` OK).
- `tests/videoNativo.test.ts`: **77/77**.
- `probar-video-r21` **77/77**, `probar-video-r22` **150/150**,
  `probar-render-r21` **10/10**, `probar-render-r22` **28/28** (ffmpeg 7.0.2).
- Suites afectadas por el catálogo: `catalogoHerramientas` 13/13,
  `manualesCobertura` 117/117, `contratoAccion` 59/59, `rutasSistema` 137/137,
  `superficieRutas` 52/52, `techoContexto` 115/115, `vallasVivas` 44/44,
  `permisos` 33/33, `abordaje` 61/61, `huesoObra` 30/30,
  `inventarioHerramientas` 31/31, `bancoHerramientas` 42/42,
  `packDocumentos` 40/40, `catalogoContextoR2` 38/38,
  `restauracionArbolR10` 10/10, `editorInternoR12` 8/8.

**No verificado en este entorno:** Windows/PowerShell con las 21 herramientas,
las 14.000 comprobaciones completas de `npm run validar` (aquí se corrieron las
suites afectadas), el instalador/EXE y SAPI real. Se valida en la máquina del
usuario.
