# Manual · Transiciones y efectos del motor de video
### CerebroNico · pack `video` (R22) · tutorial con plantillas verificables

---

## 0 · Qué vas a aprender y qué necesitás

Este manual es de **transiciones y efectos**: lo que hace que un video no parezca una presentación de diapositivas. No explica cómo escribir un guion (eso está en `manual-motor/manual-completo.md`), sino cómo cruzar dos clips sin correr el audio, cómo dar color y textura, cómo poner marca de agua sin romper el parser de ffmpeg, y cómo arreglar la voz sin desafinarla.

Necesitás:

- CerebroNico con el pack `video` (21 herramientas). Se llaman como cualquier otra herramienta del motor, o por CLI:
  ```
  npx tsx scripts/video-herramientas.ts --ejecutar video_render --json '{"pista_id":"p-…"}'
  ```
- `ffmpeg` 7.x en el PATH (o el embebido). Si falta, `motor_estado` lo dice y no finge.
- Una **obra** abierta si trabajás desde el chat: las rutas se resuelven contra la obra confirmada, no contra la carpeta de instalación.

Regla de oro de este manual: **el audio manda**. Todo lo que se te ocurra hacer con la imagen se paga con silencio, nunca con voz.

---

## 1 · El modelo mental en 60 segundos

```
guion  →  video_pista_crear  →  pista (clips + frames + audio estimado)
                                     ↓
                    video_render (transición, efectos, sfx, música)
                                     ↓
                         MP4  →  video_verificar (ffprobe)
```

- **Pista**: el plan. Tiene clips, cada uno con `frames` enteros, y tramos de audio marcados como `silencio` o con voz. Nada se renderiza al crearla: planificar cuesta milisegundos.
- **Render**: aplica el plan. Acá entran transiciones, efectos, sfx, música y subtítulos.
- **Verificación**: `ffprobe` mide el MP4 y lo compara con la pista. Si la duración se va más de **±1,5 frames**, es HAY FALLAS, no "parece que anda".

Todo lo que sigue son parámetros de esas tres herramientas. No hay una herramienta aparte para "transiciones": es un objeto dentro de `video_render`.

---

## 2 · Transiciones

### 2.1 · Cómo se piden

```json
{
  "pista_id": "p-abc123",
  "transicion": { "nombre": "fade", "duracion": 0.5, "modo": "auto", "fronteras": [0, 1] }
}
```

| Campo | Tipo | Rango | Qué hace |
|---|---|---|---|
| `nombre` | texto | ver catálogo | El `xfade` de ffmpeg. Se valida contra la lista: un nombre inventado se rechaza antes de renderizar. |
| `duracion` | número | 0.03 – 3 s | Duración del cruce. Se cuantiza a frames enteros (`round(duracion × fps)`). |
| `modo` | texto | `auto` \| `estricto` | `auto`: omite la frontera impagable y sigue, con aviso. `estricto`: falla y dice cuál. |
| `fronteras` | números | 0-based | Índices de frontera a tocar. `0` = entre el clip 0 y el 1. Sin este campo, intenta todas. |

### 2.2 · Catálogo (31 nombres válidos)

| Familia | Nombres | Cuándo usarla |
|---|---|---|
| Fundidos | `fade`, `dissolve`, `fadeblack`, `fadewhite` | Lo seguro. `fade` para casi todo; `fadeblack` para cerrar capítulo; `fadewhite` para recuerdo/flash. |
| Barridos duros | `wipeleft`, `wiperight`, `wipeup`, `wipedown` | Ritmo alto, tutoriales, listas. |
| Deslizados | `slideleft`, `slideright`, `slideup`, `slidedown`, `smoothleft`, `smoothright` | Más suave que el barrido; bueno para "antes/después". |
| Geométricos | `circlecrop`, `rectcrop`, `radial`, `diagtl`, `diagtr`, `diagbl`, `diagbr` | Presentaciones, intros, transición a un detalle. |
| Cortinillas | `hlslice`, `hrslice`, `vuslice`, `vduslice`, `squeezeh`, `squeezev` | Estilo "glitch elegante" sin llegar a efectos de canal. |
| Especiales | `distance`, `pixelize`, `hblur`, `zoomin` | `pixelize` para salto temporal, `hblur` para cambio de escena onírico, `zoomin` para énfasis. |

> Si tu ffmpeg es anterior a 6.0, `motor_estado` avisa: algunas de estas no existen y conviene quedarse en `fade`/`dissolve`.

### 2.3 · La regla que evita el "quedó dos décimas corrido"

Un `xfade` **acorta el video**: dos clips que se cruzan N frames hacen que la línea de tiempo pierda N frames en esa frontera. Si el audio no pierde exactamente los mismos N, todo lo que viene después se corre.

Por eso una transición **solo se aplica donde hay silencio que la pague**:

1. Se busca un tramo silencioso que **termine** o **empiece** exactamente en la frontera (tolerancia de medio frame).
2. Ese silencio cede los frames del cruce. Nunca se toca un tramo con voz.
3. Si el silencio no alcanza, o algún clip dura menos frames que el cruce:
   - `modo: auto` → esa frontera queda con **corte duro** y aparece en `omitidas` con el motivo.
   - `modo: estricto` → el plan falla y te dice qué frontera y por qué.
4. La duración final se recalcula: `suma de clips − (fronteras aplicadas × frames de cruce)`. Ese número va al `-t` del render y a la verificación.

**Consecuencia práctica:** si querés fundidos y tu guion no tiene aire entre escenas, agregá pausas. `video_pista_ajustar` puede insertar silencio o acortar una pausa sin reescribir el guion.

### 2.4 · Recetas de transición

**Fundido clásico, 0,5 s, en todas las fronteras**
```json
{ "pista_id": "p-…", "transicion": { "nombre": "fade", "duracion": 0.5 } }
```

**Corte seco en todo menos en la primera frontera**
```json
{ "pista_id": "p-…", "transicion": { "nombre": "dissolve", "duracion": 0.3, "fronteras": [0] } }
```

**Cierre de capítulo (negro) y arranque de tema nuevo**
```json
{ "pista_id": "p-…", "transicion": { "nombre": "fadeblack", "duracion": 0.8, "fronteras": [2] } }
```

**Ritmo de tutorial, barrido corto**
```json
{ "pista_id": "p-…", "transicion": { "nombre": "wipeleft", "duracion": 0.25, "modo": "estricto" } }
```

Con `estricto` sabés enseguida si el guion no tiene aire suficiente: es el modo que conviene mientras se diseña, y `auto` para la entrega.

### 2.5 · Errores típicos y qué significan

| Síntoma | Causa | Arreglo |
|---|---|---|
| `transición omitida: sin silencio en la frontera` | El clip anterior termina hablando y el siguiente empieza hablando | Pausa de cierre de escena, o bajar `duracion` |
| `el clip «e03» dura 12 frame(s) y el fundido necesita 15 o menos` | Clip más corto que el cruce | Acortar la transición o alargar la escena |
| Video 0,4 s más corto que la pista | Se aplicaron 8 fronteras de 0,5 s a 30 fps y el verificador no lo esperaba | Es correcto: la duración final la calcula el plan. Verificá contra la pista, no a ojo |
| Audio corrido después de la transición | Alguien metió un `xfade` a mano sin pagar los frames | No se hace a mano: usá el parámetro y mirá `tramosAjustados` |

---

## 3 · Efectos de video

Se piden en el mismo `video_render`, en el objeto `efectos`. Se aplican **después** del concat y **después** de los subtítulos quemados: un subtítulo no se tiñe con el color del efecto.

```json
{
  "pista_id": "p-…",
  "efectos": {
    "fundidoEntrada": 0.6,
    "fundidoSalida": 0.8,
    "contraste": 1.08,
    "saturacion": 1.15,
    "vineta": 0.45
  }
}
```

### 3.1 · Tabla completa

| Campo | Rango | Qué hace | Ojo con |
|---|---|---|---|
| `fundidoEntrada` | segundos > 0 | Desde negro al empezar | Muy largo en Shorts = se van los primeros 1,5 s |
| `fundidoSalida` | segundos > 0 | Hacia negro al terminar | **Necesita duración total**; si no se conoce, error con nombre |
| `brillo` | −1 … 1 | `eq=brightness` | 0,1 ya se nota; más de 0,3 lava la imagen |
| `contraste` | 0 … 2 | `eq=contrast` | 1 es neutro; 1,05–1,15 es el rango "se ve mejor sin verse raro" |
| `saturacion` | 0 … 3 | `eq=saturation` | 1 neutro; 1,1–1,2 para redes; 0 para blanco y negro |
| `gamma` | 0,1 … 10 | `eq=gamma` | >1 aclara sombras; se combina mal con brillo alto |
| `vineta` | 0 … 1 | Oscurece bordes: `PI/(5 − 3,6×v)` | 0,4–0,6 es sutil; 1 es un túnel |
| `recuadro` | `{grosor, color}` | Marco de `drawbox` | Grosor máximo `min(ancho,alto)/4`; colores `#RRGGBB`, `0xRRGGBBAA` o `nombre@0.6` |
| `marcaDeAgua` | objeto | Texto o imagen superpuesta | Ver 3.2 |

### 3.2 · Marca de agua sin romper nada

**Texto** (necesita fuente en Windows; sin `fuente` depende de fontconfig y puede fallar):
```json
{ "marcaDeAgua": { "texto": "@tucanal", "fuente": "C:/Windows/Fonts/arialbd.ttf", "tamano": 34, "opacidad": 0.55, "posicion": "abajo-derecha", "margen": 28, "color": "white" } }
```

**Imagen** (PNG con transparencia funciona mejor):
```json
{ "marcaDeAgua": { "archivo": "assets/logo.png", "tamano": 140, "opacidad": 0.8, "posicion": "arriba-derecha", "margen": 24 } }
```

Posiciones válidas (9): `arriba-izquierda`, `arriba`, `arriba-derecha`, `izquierda`, `centro`, `derecha`, `abajo-izquierda`, `abajo`, `abajo-derecha`.

Lo que este módulo hace por vos y que a mano se paga caro:

- Escapa `\`, `:`, `'` y `%` del texto (`drawtext` se rompe con dos puntos sin escapar).
- Convierte rutas de Windows a `C\:/...` para el filtergraph.
- Rechaza `opacidad` fuera de 0–1 (un `50` de "50 %" es error, no 50 veces).

### 3.3 · Tres looks listos

| Look | Efectos |
|---|---|
| **Documental limpio** | `contraste 1.04`, `saturacion 1.06`, `vineta 0.25`, fundidos 0,4 s |
| **Cine nocturno** | `brillo −0,03`, `contraste 1,18`, `saturacion 1,1`, `gamma 0,95`, `vineta 0,55` |
| **Red social con energía** | `contraste 1,1`, `saturacion 1,22`, `vineta 0,35`, `fundidoEntrada 0,25`, marca de agua arriba-derecha |

---

## 4 · Efectos de audio

Herramienta aparte: `audio_procesar` (archivo → archivo). No toca la pista; sirve para dejar limpio el WAV antes de armar el video.

```json
{ "archivo": "voz/e01-l01.wav", "fx": { "altaPasada": 90, "bajaPasada": 12000, "compresor": { "umbralDb": -18, "ratio": 3 }, "normalizacion": { "iLufs": -16 } } }
```

| Campo | Rango | Para qué |
|---|---|---|
| `gananciaDb` | ± dB | Subir/bajar parejo |
| `altaPasada` | Hz | Corta ronquido de mesa y retumbe (80–120 Hz) |
| `bajaPasada` | Hz | Corta siseo (10–13 kHz en voz) |
| `ecualizacion` | `[{frecuencia, gananciaDb, ancho}]` | Presencia (2–4 kHz), cuerpo (150–250 Hz) |
| `compresor` | `{umbralDb, ratio 2–20, ataqueMs, releaseMs, gananciaMakeUpDb}` | Empareja tomas distintas |
| `puerta` | `{umbralDb, cierreMs}` | Baja el ruido entre frases (no en música) |
| `eco` | `{retardosMs: [], mezcla: [], realce}` | Dobles y slap |
| `reverberacion` | 0 … 1 | Es un `aecho`: suena a sala chica, no a catedral |
| `tono` | ±12 semitonos | **Conserva la duración** (`asetrate` + `atempo` inverso) |
| `velocidad` | 0,25 … 4 | **Cambia la duración**: devuelve `duracionRelativa = 1/v` y avisa |
| `normalizacion` | `{iLufs, tpDb, lra}` | Loudness de entrega (−16 LUFS voz sola, −14 para redes) |
| `fundidoEntrada` / `fundidoSalida` | segundos | Sin chasquido al entrar/salir |
| `radio` | true | Pasa-banda + distorsión leve: voz de radio AM / walkie |

**Dos verdades que conviene tener claras:**

1. `tono` y `velocidad` no son lo mismo. `tono: −3` da voz más grave **sin** cambiar el tiempo; `velocidad: 0.9` alarga **todo** un 11 %.
2. Si cambiás `velocidad`, la pista tiene que recalcularse. El render no adivina: el aviso lo dice con el factor exacto.

---

## 5 · Sonido puesto: `sfx` y música

```json
{
  "pista_id": "p-…",
  "musica": { "archivo": "audio/tema.mp3", "volumen": 0.22, "ducking": { "umbralDb": -22, "ratio": 4 } },
  "sfx": [
    { "archivo": "audio/whoosh.wav", "desde": 4.2, "gananciaDb": -6 },
    { "archivo": "audio/click.wav", "desde": 11.8 }
  ]
}
```

- `musica.volumen` va de 0 a 1 y el **ducking** baja la música cuando hay voz, sin que tengas que dibujar automatización.
- `sfx[].desde` es en segundos de la **línea de tiempo final** (ya con transiciones pagadas).
- Un sfx no sube el pico: se mezcla, no se suma a lo bruto.

---

## 6 · Las 10 plantillas

Están en `manual-motor/plantillas-video/` como JSON listos para copiar. Cada archivo trae `herramienta`, `argumentos`, `cuando` y `mirar` (qué comprobar después).

| # | Archivo | Qué hace |
|---|---|---|
| 01 | `01-fundido-clasico.json` | `fade` 0,5 s en todas las fronteras |
| 02 | `02-corte-ritmico.json` | `dissolve` 0,25 s solo en las fronteras indicadas |
| 03 | `03-capitulos-negro.json` | `fadeblack` 0,8 s para cerrar bloque |
| 04 | `04-tutorial-barrido.json` | `wipeleft` 0,22 s en modo estricto |
| 05 | `05-zoom-enfasis.json` | `zoomin` 0,4 s en una sola frontera |
| 06 | `06-look-documental.json` | color limpio + viñeta + fundidos |
| 07 | `07-marca-agua-short.json` | logo arriba-derecha pensado para vertical |
| 08 | `08-voz-radio.json` | `audio_procesar` con pasa-banda + compresor + radio |
| 09 | `09-voz-gigante.json` | `tono −4` conservando duración |
| 10 | `10-limpieza-voz.json` | HPF + LPF + puerta + normalización −16 LUFS |

### Cómo usar una plantilla, paso a paso

1. Copiá el `argumentos` del JSON.
2. Reemplazá `p-REEMPLAZAR` por el `pista_id` real (lo devuelve `video_pista_crear` o lo lista `video_pista_listar`).
3. Primer intento con `"calidad": "proxy"` (854×480): 4 veces más rápido, mismo criterio de verificación.
4. Mirá el resultado con `video_preview` (hoja de contacto + onda) **antes** de gastar el render final.
5. Render final, y `video_verificar` con `medir_audio: true` si te importa el loudness.

---

## 7 · Diagnóstico rápido

| Lo que ves | Qué es | Qué hacer |
|---|---|---|
| `HTTP 402` de Pollinations en `imagen_obtener` | Cuota agotada (1 imagen/45 s anónimo) o falta clave | Poner `POLLINATIONS_TOKEN` (`sk_...`) por cabecera, o esperar la ventana. **No** reintentar en bucle |
| `fundidoSalida de 1 s sin duración total conocida` | Efecto de salida en un render sin `-t` calculado | Es un error real: sin duración no se puede programar el fundido |
| Texto de marca de agua vacío o corrido | `drawtext` con `:` o `%` sin escapar | Pasá el texto por el parámetro, no escribas el filtro |
| `Color de recuadro inválido` | `"rojo"` no es un color válido para `drawbox` en este contexto | `red`, `#C0392B` o `0x000000AA` |
| `velocidad 1.4× deja el audio en 0.714× …` | Aviso esperado | Recalcular la pista o no usar velocidad |
| Verificación `HAY FALLAS` por 2 frames | Transición aplicada que el verificador no esperaba | Verificá con `pista_id`; a ojo no se mide |

---

## 8 · Verificación: cómo saber que quedó bien

```json
{ "archivo": "salidas/video-p-abc.mp4", "pista_id": "p-abc", "medir_audio": true }
```

- **Duración**: ±1,5 frames contra la pista.
- **Cuadro**: ancho×alto y fps declarados.
- **Pistas**: video + audio, sin pistas fantasma.
- **Loudness** (si `medir_audio`): ebur128; es lento, usalo en la entrega, no en cada iteración.

Y para mirar sin reproducir:

```json
{ "archivo": "salidas/video-p-abc.mp4", "pista_id": "p-abc" }
```

Devuelve hoja de contacto (un frame por clip) y onda de audio en PNG: se detecta un clip negro, un corte mal puesto o un silencio raro de un vistazo.

---

## 9 · Chuleta

```bash
# estado del taller (ffmpeg, xfade, voces)
npx tsx scripts/video-herramientas.ts --ejecutar motor_estado --json '{}'

# pista desde un guion
npx tsx scripts/video-herramientas.ts --ejecutar video_pista_crear --json '{"archivo":"guion-ejemplo.txt"}'

# render proxy con transición
npx tsx scripts/video-herramientas.ts --ejecutar video_render --json '{"pista_id":"p-…","calidad":"proxy","transicion":{"nombre":"fade","duracion":0.5}}'

# verificar
npx tsx scripts/video-herramientas.ts --ejecutar video_verificar --json '{"archivo":"salidas/video-p-….mp4","pista_id":"p-…"}'
```

---

## 10 · Límites declarados (sin maquillar)

- **El render bloquea**: ffmpeg corre con `spawnSync`; mientras dura, ese proceso de Node no atiende otra cosa. Un proxy de 30 s tarda segundos; un final de 10 minutos, minutos.
- **La transición no es magia**: sin silencio en la frontera, no hay fundido. El motor prefiere un corte duro honesto a un audio corrido.
- **`reverberacion` es un eco**, no una reverb de sala: para eso hay que pasar un impulso y no está expuesto.
- **Los efectos son fijos en el tiempo**: fundidos de entrada/salida y color global. No hay keyframes por escena todavía (sería otra fase).
- **Windows/SAPI**: la voz por SAPI solo se probó en Windows; en Linux cae a lo que haya y lo dice.
