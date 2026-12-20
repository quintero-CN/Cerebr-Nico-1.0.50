# R22 · MOTOR DE VIDEO Y AUDIO AGÉNTICO — arquitectura

Cómo está armado, sin mentir en ningún paso. (Para aplicar: `LEEME-R22.md`.
Para conectar al IDE: `docs/INTEGRACION-R22.md`. La base R21 sigue documentada
en `docs/R21-MOTOR-VIDEO-AGENTICO.md`.)

## 1. Las tres capas (invariante de R21, ahora con manos)

| Capa | Archivos | Toca el mundo |
|---|---|---|
| **Criterio puro** | `src/engine/video/` (6 de R21 + 9 nuevos de R22) | No. Nunca. Las vallas siguen. |
| **Mundo** | `scripts/video-mundo.ts` | Sí: procesos, disco, red. El único lugar con `child_process`. |
| **Herramientas** | `scripts/video-herramientas.ts` | Sí, a través de las dos de arriba. JSON in, JSON out. |

`scripts/video-agente.ts` (R21) sigue existiendo e intacto: es la receta de una
sola corrida. Las 21 herramientas son el taller para trabajar de a pasos.

## 2. Qué aporta cada módulo nuevo (y qué defecto mata)

- **`transiciones.ts`** — el defecto que mata: un `xfade` acorta el video N
  frames y el agente que no lo descuenta del audio queda corrido para siempre.
  Regla: el cruce **solo se paga con silencio de frontera**; sin aire suficiente
  la frontera queda con corte duro y motivo nombrado (o error, en estricto).
  Devuelve offsets en frames enteros; el render no recalcula nada.
- **`audiofx.ts`** — cadenas de filtros con dos invariantes probadas: el tono
  lleva SIEMPRE su `atempo` compensatorio (no cambia duración), y la velocidad
  DECLARA su `duracionRelativa` (nadie la llama "sin efecto").
- **`edicion.ts`** — la pista se edita con operaciones nombradas; cada una
  reconstruye y pasa por `verificarPista`. El grouping clip↔tramos es
  determinístico (se consume la lista en orden, sin adivinar claves). El snap a
  marcas solo mueve silencios: si no hay aire, avisa y no rompe.
- **`proyecto.ts` + `hash-puro.ts`** — una pista guardada es JSON versionado
  con hash del tiempo; si alguien lo edita a mano, el hash miente y la
  herramienta lo rechaza en vez de renderizar basura. La clave de caché es
  hash(pista + opciones): repetir el render pedido sin cambios sale gratis.
- **`analisis.ts`** — parsea mediciones REALES de ffmpeg (ebur128 4.x y 7.x,
  volumedetect, astats, black/freezedetect). El resumen es el último `I:`, no el
  primero: tomar el primero era el bug que leía −70 LUFS en una pista que
  arranca en silencio.
- **`subtitulos.ts` / `formatos.ts` / `efectos.ts`** — el mismo tiempo en
  SRT/VTT/ASS; el cuadro lo decide el destino (con "desenfoque" honesto para
  verticales); y el modelo no escribe `drawtext`: escribe la intención y el
  módulo escapa los `:`, `'` y `\` que rompen grafos.

## 3. Las reglas viejas, intactas y probadas (ahora 265 checks)

`-shortest` prohibido · `apad`+`atrim` al mismo número · cada clip recortado o
congelado a su hueco (`tpad`) · el `-t` final es el del PLAN cuando hay
cruces · nada se llama "listo" sin ffprobe ±1,5 frames · audio reajustado a la
duración MEDIDA del wav antes de renderizar (los tiempos estimados no se
renderizan).

Un fix encontrado con ffmpeg 7 que R21 no veía: `xfade` exige framerate
constante y timebase parejo tras `trim`/`concat` → las cadenas de clip con plan
cierran con `settb=AVTB,fps=N` (sin eso: `Error reinitializing filters (-22)`
y ffmpeg no explica).

## 4. Contrato de las herramientas

- `stdout` SIEMPRE un JSON; exit `0` ok, `1` falla de criterio, `2` falta una
  herramienta del sistema.
- Escrituras solo dentro del workspace; lecturas de donde el usuario diga.
- `video_render` responde `verificado:true|false` con la lista de chequeos:
  `false` es una falla, no un consejo. El informe `.md`, la hoja de contacto y
  la onda quedan al lado de la salida.
- Estado en `.cerebronico/video/` (override: `VIDEO_R22_ESTADO`), un archivo
  JSON por pista — mismo patrón dueño-único que memoria y RAG del proyecto.

## 5. Lo que NO es R22 (para no mentir)

No hay detección de BPM (la grilla se declara), no hay detección automática de
scena-cambio, no hay multicapa de video (los encimados son imágenes con
ventana), y `video_adaptar` no "entiende" el cuadro: recorta al centro o
desenfoca, y la hoja de contacto es la que juzga. Todo eso tiene nombre y
dónde entraría; nada está escondido detrás de un default amable.
