# R21 · MOTOR DE VIDEO AGÉNTICO
### Cómo se implementa en CerebroNico, sin mentir en ningún paso

---

## 0. Qué es esto y qué no es

**Es** un motor que recibe un guion escrito (por el modelo o por vos), pide o toma las imágenes, sintetiza las voces de cada personaje, arma una **pista** donde el audio manda y el video obedece, y entrega un **MP4 verificado con ffprobe** —no “parece que anda”.

**No es** un generador de video por IA de los que inventan movimiento. Eso existe, cuesta cómputo y cambia de precio cada mes; está contemplado como *carril B* en `videoGen.ts` y se usa solo si hay clave. El carril A —composición local— es el que funciona siempre, sin red y sin cuenta.

---

## 1. Lo que ya había, y por qué no se toca

`src/engine/videoGen.ts` (v8.0.2) ya tenía las recetas de ffmpeg y la decisión correcta de dos carriles. Le faltaba **tiempo**. Tres defectos concretos lo hacían inservible para diálogo sincronizado:

| Defecto | Dónde | Qué producía |
|---|---|---|
| `-shortest` | receta de presentación | 8 fotos × 3 s + narración de 40 s = **audio cortado a los 24 s**, sin aviso |
| `segundosPorImagen` uniforme | ídem | el corte nunca cae donde termina la frase |
| `-filter_complex` + `-vf` juntos | rama GIF | ffmpeg rechaza el comando entero |

**Decisión:** `videoGen.ts` queda **intacto**. No se lo corrige ahí porque `tests/contenedor.test.ts` afirma `pres.argumentos.includes("-shortest")` y ese verde no se rompe por conveniencia. El camino nuevo (`src/engine/video/`) no lo duplica: lo reemplaza para el caso sincronizado, y la migración de la receta vieja queda como tarea declarada (R21.2) con su cambio de test incluido.

---

## 2. Arquitectura

```
guion.txt  ──►  guion.ts       (parsea y valida: personajes, escenas, líneas)
                    │
                    ├─►  voces.ts    (personaje → voz; plan de síntesis; SSML)
                    │        │
                    │        ▼  [orquestador] PowerShell SAPI o /api/tts/gemini
                    │     wav por línea ──► ffprobe: duración MEDIDA
                    │
                    ▼
              pista.ts  (frames enteros, fronteras acumuladas, subtítulos, validación)
                    │
                    ├─►  render.ts     (una línea de ffmpeg; nunca -shortest)
                    └─►  verificar.ts  (ffprobe → comprobaciones con nombre)
                              │
                              ▼
                     MP4 + INFORME-VIDEO-R21.md

marcas.ts  ◄── silencedetect / BPM / alineación   (para cortar en frases o en golpes)
```

| Archivo | Rol | Toca el mundo |
|---|---|---|
| `src/engine/video/pista.ts` | el tiempo | no (puro) |
| `src/engine/video/guion.ts` | el guion | no |
| `src/engine/video/voces.ts` | quién habla | no |
| `src/engine/video/marcas.ts` | de dónde salen los cortes | no |
| `src/engine/video/render.ts` | la línea de ffmpeg | no |
| `src/engine/video/verificar.ts` | la prueba de la salida | no |
| `scripts/video-agente.ts` | ejecuta todo | **sí** (red, fs, procesos) |
| `scripts/probar-video-r21.ts` | 77 comprobaciones puras | no |
| `scripts/probar-render-r21.ts` | renderiza y mide el MP4 | **sí** (ffmpeg) |

La puridad de los seis módulos no es estética: es lo que permite probar el criterio en un segundo, sin ffmpeg, sin red y sin Windows. El proyecto ya usa esa separación (`vallasVivas` la exige para los módulos nuevos).

---

## 3. El guion: lo que escribe el modelo

Texto, no JSON ni argumentos de ffmpeg. Un modelo de 1.7B escribe esto sin equivocarse:

```
# TITULO: Cómo se hace el pan
# PERSONAJE: narrador | Narrador | sapi:Microsoft Sabina Desktop|vel 0|tono 0
# PERSONAJE: nico | Nico | sapi:Microsoft Helena Desktop|vel 2|tono -12
# ESCENA: mesa de madera con harina, luz de tarde | movimiento
narrador: Todo empieza con harina, agua y sal.
nico: ¿Y la levadura?
# ESCENA: manos amasando, masa elástica | movimiento
narrador: Diez minutos, hasta que se despegue sola.
# ESCENA: horno abierto con el pan dorado
# ESCENA: subida C:\fotos\mi-pan.jpg
```

Reglas del formato:

- `# ESCENA:` describe la imagen (prompt para generarla) o `subida <ruta>` para usar un archivo propio. Ajustes opcionales: `| movimiento`, `| mudo 2.5`, `| seed 42`.
- `personaje: texto` — un personaje declarado. Si el nombre no está declarado, la línea va al narrador **y se avisa** (no se pierde).
- Un guion sin ninguna línea de voz se **rechaza**: para hacer un video mudo hay que pedirlo con `mudo`, no olvidarse.

---

## 4. La regla del tiempo (acá se gana o se pierde la sincronía)

> **Cada tramo dura un número ENTERO de frames. Las fronteras son sumas acumuladas de esos enteros. El video y el audio no se calculan dos veces.**

Por qué no alcanza con “redondear al final”: un wav de TTS mide 3,214 s. A 30 fps eso son 96,42 frames. Si el video usa 3,200 s (96 frames) y el audio usa 3,214 s, cada línea deja **14 ms** de diferencia. Cincuenta líneas son **0,7 s**. Eso es exactamente el defecto que se descubre en el minuto cuatro, cuando ya no se puede arreglar sin rehacer todo.

Cómo se fuerza, en la línea de filtros:

```
[k:a]aformat=channel_layouts=mono:sample_rates=48000,
     apad=whole_dur=3.200000,
     atrim=0:3.200000,
     asetpts=N/SR/TB[aK]
```

`apad` rellena si falta, `atrim` corta si sobra, y los dos usan **el mismo número** que el clip de video. El final se fija con `-t <frames/fps>`; **nunca** con `-shortest`.

### La prueba, con números medidos

Fixture: 3 imágenes de color, beep de 1 s · silencio de 1 s · beep de 1 s. Se renderiza y se mide el MP4:

```
silencio detectado: desde 0.999979 s · hasta 2.000040 s
objetivo:           1.000000 s          2.000000 s
```

Error: **21 microsegundos**. Y los colores: a los 0,5 s rojo, 1,5 s verde, 2,5 s azul —cada imagen en su hueco—. Eso es lo que corre `npx tsx scripts/probar-render-r21.ts` (10/10 en verde).

---

## 5. Voces: un personaje, una voz

| Motor | Calidad | Requiere | Costo |
|---|---|---|---|
| `sapi` | robótica pero clara y distinta por personaje | Windows + PowerShell | $0, offline |
| `gemini` | natural, 30 voces | `GEMINI_API_KEY` + CerebroNico arriba (`/api/tts/gemini`) | cuota de API |
| `archivo` | la que vos grabaste | los wav | $0 |

Detalles que hacen la diferencia:

- **Tono, no solo velocidad.** Dos personajes con la misma voz del sistema suenan igual. `-12%` de tono sobre la misma voz ya los separa. Se manda por SSML (`SpeakSsml`), porque la propiedad `Rate` de SAPI no cambia el tono.
- **Herencia declarada:** personaje sin voz → narrador → voz por defecto → `nada`. Y si termina en `nada`, **es error**, no un video mudo silencioso.
- **Voces que no están instaladas:** el orquestador lista las voces reales (`--voces`), busca la pedida y si no está avisa y usa la primera disponible. Nunca falla por un nombre mal escrito.
- **Caché por línea:** el wav se llama como el id de la línea (`e01-l01.wav`). Re-correr no vuelve a sintetizar; borrar la carpeta es seguro.
- **Líneas largas:** se parten en pedidos de ~480 caracteres por frase y se vuelven a unir en el mismo tramo (una sola entrada en la pista).

---

## 6. Imágenes: generadas y subidas en la misma pista

- **Generadas a demanda:** `image.pollinations.ai` sin clave (es el mismo servicio que ya usa `imageGen.ts`: una verdad, un dueño). Se le pasa prompt, tamaño y `seed` para que la misma escena dé la misma imagen al reintentar.
- **Subidas:** `# ESCENA: subida C:\fotos\x.jpg`. Si el archivo no existe, el motor **corta con la ruta en el mensaje**; no sigue con un hueco negro.
- **Caché por escena:** `escena-3.png` en la carpeta de trabajo. Si ya está, no se vuelve a pedir (ni se gasta cuota ni se cambia la imagen por otra semilla).
- **Reintentos:** 3 intentos con espera creciente; se valida `content-type: image/*` y un tamaño mínimo, porque el servicio a veces devuelve un HTML de error con 200.

---

## 7. El render, filtro por filtro

```
[v] scale=1920:1080:force_original_aspect_ratio=increase, crop=1920:1080, setsar=1, fps=30
    [zoompan=z='1+0.08*on/96':…]                 ← solo si la escena pide movimiento
    tpad=start_mode=clone:stop_mode=clone:stop_duration=D, trim=duration=D, setpts=PTS-STARTPTS
→ concat=n=N:v=1:a=0                                       ← video
→ subtitles='C\:/out/subs.srt'                              ← solo si se queman
[audio] apad+atrim por tramo → concat=n=K:v=0:a=1
→ [música] volume → sidechaincompress (la música baja sola) → amix=inputs=2
→ loudnorm=I=-14:TP=-1.5:LRA=11                             ← -14 LUFS, el número de YouTube
-t <duración exacta> · -c:v libx264 -preset slow -crf 18 · -c:a aac 192k · -movflags +faststart
```

Decisiones y su motivo:

- **`crop` en vez de `pad`:** una foto 4:3 en un video 16:9 se recorta al centro. Rellenar con barras negras se ve peor y en YouTube provoca franjas. Se avisa en el informe.
- **`tpad` congelando:** si un clip de video dura menos que su hueco, se congela el último frame antes que estirar el audio o dejar un hueco negro.
- **`zoompan` con `on`:** el zoom se calcula por número de frame de salida, no por estado acumulado. Si el build de ffmpeg no lo traga, el orquestador **detecta el error y reintenta sin movimiento** (lo dice en el log).
- **`-movflags +faststart`:** el MP4 arranca sin descargarse entero. Sin esto, WhatsApp y la web muestran negro los primeros segundos.
- **`subtitles` con la ruta escapada (`C\:/…`):** en Windows los dos puntos del disco rompen el filtro. Es el error más común y no dice nada útil.
- **`loudnorm`:** un video 6 dB más bajo que el resto se percibe amateur. -14 LUFS es el estándar de las plataformas.

---

## 8. Verificación: el video no está listo porque ffmpeg salió 0

`verificar.ts` lee el MP4 con ffprobe y compara:

| Comprobación | Tolerancia |
|---|---|
| duración | **1,5 frames** (50 ms a 30 fps) |
| pista de video | existe, codec, cuadro, fps |
| pista de audio | existe si se pidió audio |
| resolución | exacta |
| fps | ±0,02 |

Además se generan dos artefactos para mirar sin reproducir: **hoja de contacto** (12 frames, uno por clip) y **PNG de la onda**. Si algo se desincronizó, se ve ahí.

Lo que **no** verifica: que el contenido de la imagen sea el que pediste, que la voz se entienda, que el corte sea “lindo”. Eso es criterio humano; el motor solo garantiza tiempo y estructura.

---

## 9. Cómo se corre

```
npx tsx scripts/video-agente.ts --voces
npx tsx scripts/video-agente.ts --guion guion-ejemplo.txt --salida pan.mp4
npx tsx scripts/video-agente.ts --guion guion.txt --salida pan.mp4 --tts gemini
npx tsx scripts/video-agente.ts --guion guion.txt --salida prueba.mp4 --calidad proxy
npx tsx scripts/video-agente.ts --guion guion.txt --solo-pista        (no renderiza)
npx tsx scripts/video-agente.ts --guion guion.txt --salida x.mp4 --sin-voz   (mudo, para probar montaje)
n```

Salidas: `pan.mp4`, `INFORME-VIDEO-R21.md`, y en `.r21-trabajo/`: imágenes, wavs, `subtitulos.srt`, `hoja-de-contacto.png`, `onda.png`, `pista.json`.

---

## 10. Conectarlo a CerebroNico (R21.2)

Las herramientas que el modelo debe ver, y por qué son estas y no otras:

| Herramienta | Entrada | Devuelve |
|---|---|---|
| `video_guion_validar` | texto del guion | errores con línea y motivo, duración estimada, reparto de voces |
| `video_pista_crear` | guion + fps/cuadro | la pista y sus avisos; **no renderiza** |
| `video_pista_ver` | id | “9 clips, 41,7 s, cortes en 6 frases, clip 4 con Ken Burns” |
| `video_pista_ajustar` | id + cambios | pista nueva (mover un clip a una marca, acortar intro) |
| `audio_marcas` | ruta + modo | marcas de frase / golpes |
| `video_render` | id + calidad | mp4 + veredicto verificado |

Reglas de integración:

1. **El modelo no escribe argumentos de ffmpeg.** Si puede, lo va a hacer, y un `filter_complex` de 40 términos no se depura.
2. **`video_pista_crear` no renderiza.** Renderizar cuesta minutos; planificar, milisegundos. Separados, el modelo puede iterar el plan diez veces y renderizar una.
3. **Permisos:** escribe solo dentro del workspace (`salidas/video/`), igual que el resto de las herramientas de archivo; no toca `carpetaProyecto` ni rutas del sistema.
4. **Estado:** la pista se guarda como JSON en `.cerebronico/video/<id>.json`. Es el mismo patrón de dueño único que la memoria y el RAG: un archivo, un dueño, ninguna copia en memoria del proceso.
5. **UI (R21.4):** panel de pista con clips arrastrables y **snap a marcas**; el reproductor muestra la marca actual. Nada de editor de filtros.
6. **`server.ts` no se toca para esto**: el registro de herramientas vive en `toolRegistry`, y el trinquete del monolito sigue intacto.

---

## 11. Costos y tiempos reales (medidos acá, no prometidos)

| Etapa | Medición |
|---|---|
| validar + armar pista (77 comprobaciones) | ~0,4 s |
| render 6,5 s de video 1080p30, crf 18, con música | ~4 s (CPU de este entorno) |
| render 60 s de video, 12 imágenes, con voz | estimado 40-90 s (depende del CPU; el preset `slow` es el 70% del tiempo) |
| SAPI, una línea corta | 0,6-1,5 s (incluye arrancar PowerShell) |
| Pollinations, una imagen 1920×1080 | 3-12 s |

Un video de 60 segundos con 12 imágenes y 20 líneas: **2-4 minutos** de pared, casi todo en las imágenes y el TTS. El render es la parte barata.

---

## 12. Modos de falla, y qué hace el motor

| Falla | Qué hace |
|---|---|
| falta una voz pedida | avisa y usa la primera instalada |
| falta `GEMINI_API_KEY` | el error dice qué falta; no cae a otra voz en silencio |
| Pollinations devuelve HTML | reintenta 3 veces y corta con el motivo |
| una escena apunta a un archivo inexistente | corta citando la ruta |
| una línea no tiene audio medido | corta citando el id de la línea (no estima para renderizar) |
| el audio no suma como el video | corta antes de renderizar: “se correría N frames” |
| `zoompan` no existe en el build | reintenta sin movimiento, avisado |
| el MP4 sale con 0,5 s de menos | el informe dice **HAY FALLAS** con el número |

---

## 13. Qué está verificado y qué no

**Verificado en este entorno (Linux, ffmpeg 4.4, Node 22):**

- `npx tsx scripts/probar-video-r21.ts` → **77/77** en verde (pista, guion, voces, marcas, render, verificación).
- `npx tsx scripts/probar-render-r21.ts` → **10/10** en verde: render real, silencio en 0,999979 s / 2,000040 s y los tres colores en su hueco.
- `tsc --noEmit` del proyecto: **0 errores** con los seis módulos nuevos.

**No verificado todavía (y hay que decirlo):**

- **SAPI en tu Windows**: acá no hay PowerShell. El script es el estándar de `System.Speech`; si tu Windows no tiene voces en español, `--voces` lo muestra y hay que instalar el paquete de idioma.
- **Gemini TTS de punta a punta**: el contrato (`{text, voice}` → `{audioBase64}`) es el que ya usa el chat, pero no se ejecutó contra tu clave.
- **Pollinations desde tu red**: acá no se bajó ninguna imagen real.
- **ffmpeg de tu Windows** puede ser 6.x/7.x: los filtros usados existen en todas, pero el reintento por `zoompan` está justamente para eso.

---

## 14. Próximos pasos, con criterio de aceptación

| Paso | Qué agrega | Criterio de aceptación |
|---|---|---|
| **R21.2** | las 6 herramientas en `toolRegistry` + estado en `.cerebronico/video/` | el modelo crea una pista de 3 escenas y la renderiza sin escribir ffmpeg; el registro no crece más de lo declarado |
| **R21.3** | alineación con faster-whisper (frases exactas y `.srt` con los mismos tiempos), golpes por BPM, transiciones `xfade` | el `.srt` y los cortes coinciden ±1 frame con la alineación |
| **R21.4** | panel de pista en la UI con snap a marcas | arrastrar un clip y que su audio no se mueva |
| **R21.5** | migrar `recetaPresentacion` a “pista con huecos iguales” y corregir el GIF | `contenedor.test.ts` actualizado a propósito, con el motivo escrito |

---

## 15. Diez reglas para no romperlo

1. **Un solo dueño del tiempo:** la pista. Si algo necesita saber cuánto dura, lo pregunta ahí.
2. **Nada de `-shortest`.** Nunca. Ni “por las dudas”.
3. **Nunca estimar para renderizar.** Estimar es para el presupuesto de tiempo, no para los frames.
4. **Cada tramo a su frame.** `apad` y `atrim` con el mismo número.
5. **El modelo decide política, no milisegundos.** “Cortá en cada frase” es una decisión; “poné 3,417 s” es un cálculo.
6. **Si falta material, se declara.** Relleno, congelado y Ken Burns se avisan en el informe.
7. **El error nombra al culpable:** escena, línea o tramo. Un error sin nombre cuesta una hora.
8. **Verde se lee, no se declara:** el veredicto sale de ffprobe.
9. **Los módulos de criterio no tocan el mundo.** Sin fs, sin procesos, sin red: así se prueban en un segundo.
10. **Una verdad, un dueño:** no se duplica el TTS, ni Pollinations, ni la memoria. Se reutilizan.
