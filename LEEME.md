# CerebroNico PC 1.0.50 — LEEME · CN1050 con motor de VIDEO y AUDIO NATIVO

> Esta es la puerta de entrada de la raíz. Lo que hay en esta carpeta es el
> CN1050 (CerebroNico PC v1.0.50) con el motor de video y audio de R21/R22
> **ya integrado en el motor**: las 21 herramientas se registran solas (pack
> `video`) y el agente las ve en su catálogo. No hay que correr ningún
> aplicador ni `npx tsx`.
>
> ¿Buscabas el texto del parche general anterior? Vive en `LEEME-PARCHE-R3a.md`
> (era el contenido de este archivo hasta la entrega R22). Las variantes del
> paquete están en `LEEME-COMPLETO-R22.md` (con video) y
> `LEEME-COMPLETO-SIN-VIDEO.md` (sin video, base R21).

---

## 1 · Arranque (Windows)

```bat
npm install      (una vez, Node 22)
npm run dev      →  http://127.0.0.1:3000
```

Hay atajos de doble clic en la raíz: `iniciar_todo_windows.bat` (arranca todo),
`instalar_build_validar_windows.bat` (instala, compila y valida),
`PROBAR-R22.cmd` (pruebas del motor de video). Para la letra chica del arranque
en humanos, `LEEME-PRIMERO.txt`.

Validación de todo el proyecto:

```bat
npm run validar
```

---

## 2 · Qué hay en esta entrega

| Capa | Dónde | Qué hace |
|---|---|---|
| Criterio puro de video | `src/engine/video/*` (16 módulos) | Planes, tiempos, transiciones, audio, formatos, subtítulos. Sin fs ni procesos. |
| Mundo | `scripts/video-mundo.ts` | ffmpeg/ffprobe, disco y TTS. El único con `child_process`. |
| Taller | `scripts/video-herramientas.ts` | 21 herramientas JSON-in/JSON-out, también por CLI. |
| **Nativo** | `src/engine/packVideo.ts` + `src/engine/video/esquemaNativo.ts` | Registra las 21 en el `toolRegistry` y las despacha en proceso. |
| Manuales | `src/engine/manuals.ts` | Una ficha por herramienta: cuándo usarla y el error típico. |
| Plantillas | `manual-motor/plantillas-video/*.json` (10) | Transiciones y efectos listos, con "cuándo" y "qué mirar". |
| Pruebas | `tests/videoNativo.test.ts`, `scripts/probar-video-r21.ts`, `probar-video-r22.ts` | 342 comprobaciones del motor de video. |

El resto del CN1050 sigue igual: memoria híbrida, creador web, PCerebro/PC,
BCD y discos externos, skills, autonomía.

---

## 3 · Las 21 herramientas de video y audio

`motor_estado` · `video_guion_validar` · `video_pista_crear` · `video_pista_ver` ·
`video_pista_listar` · `video_pista_ajustar` · `video_pista_borrar` ·
`audio_marcas` · `audio_medir` · `audio_procesar` · `audio_extraer` ·
`voz_sintetizar` · `voces_listar` · `imagen_obtener` · `video_render` ·
`video_verificar` · `video_preview` · `video_adaptar` · `video_recortar` ·
`video_gif` · `subtitulos_transformar`.

La regla de oro de R21/R22 sigue intacta: **el audio manda, la pista es la dueña
del tiempo, y nada se declara verificado sin ffprobe**.

Dos cosas que el motor hace distinto a "generar un video":

- **La pista se edita sin regenerar el guion**: `video_pista_ajustar` tiene 12
  operaciones (mover, quitar, reordenar, insertar escena, recortar silencio,
  pausas, snap a marcas, cambiar fps…) y guarda historial.
- **Las transiciones solo se pagan con silencio**: un fundido que comería voz no
  se aplica y la herramienta dice por qué.

**Autoridad de raíz:** las herramientas escriben en la OBRA CONFIRMADA de la
sesión (la misma que `write_file`). Sin obra abierta devuelven `{ok:false}` con
el motivo y no escriben nada en la carpeta de instalación.

---

## 4 · Requisitos de la parte de video

- **ffmpeg y ffprobe en el PATH** (los pide el render, la medición y la
  verificación). Para transiciones `xfade`: **ffmpeg ≥ 6**.
- **Node 22**.
- Voces Windows (SAPI): en Windows. Voces Gemini TTS: `GEMINI_API_KEY`.
- Música y efectos (`sfx`) son archivos tuyos: el motor no inventa audio.

Comprobar la máquina antes de prometer un render:

```
motor_estado
```

---

## 5 · Cómo lo usa el agente

En lenguaje natural, en el Chat o en el Agente:

- «Mirá qué puede hacer esta máquina con video» → `motor_estado`
- «Convertí `guion-ejemplo.txt` en un video con voz» → `video_guion_validar` →
  `video_pista_crear` → `voz_sintetizar` → `video_render`
- «Corré esa frase dos segundos y bajá la música» → `video_pista_ajustar` +
  `audio_procesar` (no se regenera el guion)
- «Pasalo a 9:16 y mostrame la hoja de contacto» → `video_adaptar` →
  `video_preview` → `video_verificar`

Ciclo recomendado: `motor_estado` → guion → pista → `audio_marcas` → ajustes →
`video_render` en calidad **proxy** → `video_preview` (hoja de contacto) →
ajustes → render **final** → `video_verificar`.

También por consola, con la misma respuesta JSON:

```bat
npx tsx scripts/video-herramientas.ts --listar
npx tsx scripts/video-herramientas.ts --esquema video_render
npx tsx scripts/video-herramientas.ts --ejecutar video_pista_crear --json "{\"archivo\":\"guion-ejemplo.txt\"}"
```

---

## 6 · Pruebas de video

```bat
PROBAR-R22.cmd                  → 342 comprobaciones (265 motor + 77 cableado nativo)
PROBAR-PLANTILLAS-VIDEO.cmd     → las 10 plantillas de transición/efectos
npx tsx tests/videoNativo.test.ts
```

Evidencia medida al entregar R22 (Linux, ffmpeg 7.0.2, Node 22):
`tsc --noEmit` 0 errores, `npm run build` OK, motor de video 265/265, cableado
nativo 77/77, y las 16 suites afectadas por el catálogo en verde (detalle en
`docs/R22-INTEGRACION-NATIVA.md` §5).

---

## 7 · Límite honesto (lo que NO está verificado)

- **El render bloquea el proceso**: `scripts/video-mundo.ts` ejecuta ffmpeg con
  `spawnSync`. Mientras dura un render, el servidor no atiende otra cosa. Es el
  mismo comportamiento del CLI, pero ahora ocurre dentro del motor: para renders
  largos conviene lanzarlos cuando no estás usando otra pestaña.
- **No hay detección automática de BPM**: la grilla de golpes se declara con
  `bpm`.
- **`video_adaptar` verifica resolución y duración**, no "que el recorte haya
  cortado lo correcto": eso lo juzga la hoja de contacto (`video_preview`).
- **Transiciones**: se probaron con `fade`; los otros nombres de `xfade` validan
  contra la lista pero no se renderizaron uno por uno.
- **Windows/PowerShell con las 21 herramientas y SAPI real**: no corrido en este
  entorno (el lazo SAPI es el de R21). El `npm run validar` completo se corre en
  tu máquina; acá se corrieron las suites afectadas y las de video.
- **ffprobe 4.x**: con un ffprobe 4.x la duración de un GIF se informa `N/A` y
  `video_gif` cae al valor esperado en vez de medirlo (en la prueba de render:
  27/28, ese único punto). Con la versión emparejada a ffmpeg 6/7 mide bien.
- Instalador/EXE y ACL: fuera de lo verificado.
- Nada se da por bueno con rojo: si algo falla, mandá la salida completa de
  `npm run validar` (o de `PROBAR-R22.cmd`) antes de tocar código.

---

## 8 · Documentación de video

| Documento | Qué trae |
|---|---|
| `LEEME-COMPLETO-R22.md` | El paquete R22 explicado: capas, instalación, evidencia. |
| `docs/R22-MOTOR-VIDEO-AGENTICO.md` | El taller de 21 herramientas: contratos y ciclo. |
| `docs/R22-INTEGRACION-NATIVA.md` | Cómo quedó cableado en el motor (archivos tocados, reglas, evidencia). |
| `docs/R21-MOTOR-VIDEO-AGENTICO.md` | La base R21: guion → pista → voz → render verificado. |
| `docs/INTEGRACION-R22.md` | El bloque de registro para el `toolRegistry`. |
| `manual-motor/MANUAL-VIDEO-TRANSICIONES-Y-EFECTOS.md` | Manual con plantillas verificables de transiciones y efectos. |
| `manual-motor/plantillas-video/LEEME.txt` | Orden sugerido para las 10 plantillas. |
| `docs/pruebas-r22/` | Salidas de las pruebas de R22. |

---

## 9 · Publicación

El repositorio es **https://github.com/quintero-CN/Cerebr-Nico-1.0.50** (rama
`main`). El `.gitignore` de la casa excluye a propósito el material privado y de
trabajo — `assets/subidas/`, `memoria.md`, `temp/`, `runtime/`,
`documentacion/_archivo-consolidado/`, `*.bak` — así que la raíz publicada no
lleva tus datos. No subas el repo con otro `.gitignore`: se pondría en línea
todo eso.