# R22 · PARCHE DEL MOTOR DE VIDEO Y AUDIO AGÉNTICO

> **En este paquete (CN1050-R22) el parche YA ESTÁ APLICADO Y ADEMÁS INTEGRADO
> EN EL MOTOR**: las 21 herramientas se registran solas (pack `video`) y el
> agente las ve en su catálogo. No hace falta `APLICAR-R22.cmd` ni `npx tsx`.
> Ver `LEEME-COMPLETO-R22.md` y `docs/R22-INTEGRACION-NATIVA.md`.

**Qué es:** la evolución de R21. El motor que hacía videos con voz ahora es un
**taller de herramientas que el agente del IDE usa directamente**: 21 herramientas
JSON-in/JSON-out para crear, editar, medir, fundir, mezclar, reencuadrar y
verificar video y audio. La regla R21 sigue intacta — *el audio manda, la pista
es la dueña del tiempo, y nada se declara verificado sin ffprobe*.

**Qué cambia contra R21:**

| R21 (una receta, un render) | R22 (el agente trabaja con la pista) |
|---|---|
| `video-agente.ts` corre todo de punta a punta | 21 herramientas chicas que el agente combina en el orden que quiera |
| Sin editar: se regeneraba el guion | `video_pista_ajustar`: 12 operaciones (mover, quitar, insertar, recortar silencio, pausas, snap a marcas, cambiar fps…) con historial |
| Cortes duros siempre | `transicion`: fundidos `xfade` que **solo se pagan con silencio**; si el fundido comería voz, no se aplica y dice por qué |
| Sin efectos | música con ducking parametrizable, sfx en el instante exacto, marca de agua, fades, color, viñeta, encimados |
| Solo 16:9 de origen | `video_adaptar`: a 9:16 (recorte/barras/fondo desenfocado), 1:1, verificado después |
| Sin medición | `audio_medir` (LUFS/true peak/veredicto), `audio_procesar` (tono, velocidad, EQ, compresor, radio), `audio_marcas` |
| Audio = lo que dijo el TTS | La pista se **reajusta sola a la duración medida del wav** antes de renderizar |
| Un render por corrida | Caché idempotente: misma pista + mismas opciones no vuelve a gastar CPU |

**Requisitos:** los mismos de R21 (CerebroNico-PC v1.0.50, Node 22, ffmpeg en el
PATH; transiciones piden ffmpeg ≥ 6; Windows para SAPI). **No toca** `server.ts`,
`videoGen.ts`, `validar.mjs`, `package.json` ni `tests/*`.

## Aplicar y probar

```
APLICAR-R22.cmd      (copia los archivos y muestra qué tocó)
PROBAR-R22.cmd       (4 suites: 77 + 150 criterios puros, 10 + 28 renders reales)
```

## Uso desde el agente (la parte nueva)

```
npx tsx scripts/video-herramientas.ts --listar
npx tsx scripts/video-herramientas.ts --esquema video_render
npx tsx scripts/video-herramientas.ts --ejecutar video_pista_crear --json "{\"archivo\":\"guion.txt\"}"
```

`stdout` es siempre JSON (`{ok:true,...}` o `{ok:false,error,causa}`), así que
un agente que puede correr comandos ya tiene video y audio sin registrar nada.
Para el `toolRegistry` nativo del IDE, ver `docs/INTEGRACION-R22.md` (un bloque,
sin tocar el monolito).

El ciclo típico del agente: `motor_estado` → `video_guion_validar` →
`video_pista_crear` → `audio_marcas` → `video_pista_ajustar` (snap, pausas) →
`video_render` (calidad proxy) → `video_preview` (mirar la hoja de contacto) →
ajustar → `video_render` final → `video_adaptar` si el destino es vertical.

## Honestidad R22 (lo que NO está verificado)

- Probado en **Linux con ffmpeg 7.0.2** (y el criterio puro corre en cualquier
  lado). En Windows/PowerShell: el lazo SAPI es el mismo de R21, pero las 21
  herramientas no se corrieron ahí.
- La detección automática de BPM sigue sin existir: la grilla de golpes se
  declara con `bpm`.
- `video_adaptar` verifica resolución y duración, no "que el recorte haya
  cortado lo correcto": la hoja de contacto es la que mira.
- Las transiciones se prueban con `fade`; los otros 30 nombres de `xfade`
  validan contra la lista pero no se renderizaron uno por uno.
- El caché de render se invalida por hash de pista + opciones; si el usuario
  pisa un archivo de salida a mano, `forzar:true` lo regenera.
