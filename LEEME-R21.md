# R21 · PARCHE DEL MOTOR DE VIDEO AGÉNTICO

**Qué es:** el motor que le faltaba a CerebroNico para hacer videos con voz: guion escrito → imágenes (generadas o tuyas) → voces por personaje → pista donde el audio manda → MP4 verificado.

**Qué NO es:** no toca nada de lo que ya anda. Es un parche **solo aditivo**.

---

## Instalación (2 pasos)

1. **Extraé el ZIP SOBRE la carpeta de instalación**, no en una carpeta aparte:

```
C:\Users\nicolas\Downloads\CerebroNico-PC-v1.0.50-BCD-EXTERNOS\CerebroNico-PC-v1.0.50-BCD-EXTERNOS\
```

2. Doble clic en **`APLICAR-R21.cmd`** (verifica que estén los 11 archivos, que haya `node`, `ffmpeg` y `ffprobe`, y te dice qué sigue). Después **`PROBAR-R21.cmd`**.

Si `APLICAR-R21.cmd` dice que faltan archivos, el ZIP se extrajo en otro lado: volvé a extraerlo encima de esa carpeta.

---

## Qué agrega, exactamente

| Archivo | Qué hace |
|---|---|
| `src/engine/video/pista.ts` | el tiempo: frames enteros, fronteras acumuladas, subtítulos |
| `src/engine/video/guion.ts` | lee el guion de texto y lo valida con línea y motivo |
| `src/engine/video/voces.ts` | personaje → voz, herencia, SSML (tono además de velocidad) |
| `src/engine/video/marcas.ts` | cortes por frase, por golpe (BPM) o alineados con whisper |
| `src/engine/video/render.ts` | la línea de ffmpeg. Sin `-shortest`. Nunca |
| `src/engine/video/verificar.ts` | ffprobe: duración ±1,5 frames, pistas, cuadro, fps |
| `scripts/video-agente.ts` | orquestador: imágenes, voces, render, informe |
| `scripts/probar-video-r21.ts` | 77 comprobaciones puras (sin ffmpeg, sin red) |
| `scripts/probar-render-r21.ts` | renderiza de verdad y mide el MP4 |
| `docs/R21-MOTOR-VIDEO-AGENTICO.md` | el documento de implementación completo |
| `guion-ejemplo.txt` | un guion de 3 escenas para la primera prueba |

**No modifica:** `server.ts`, `videoGen.ts`, `validar.mjs`, `package.json`, ni ningún test existente. Si algo de eso cambió, no fue este parche.

---

## Por qué las pruebas nuevas **no** están en `validar.mjs`

`validar.mjs` tiene un censo que exige que todo `tests/*.test.*` esté registrado; si agrego un archivo ahí y no lo registro, el censo lo marca como huérfano, y si lo registro, cambio el total de comprobaciones que ya tenés medido. Las dos pruebas nuevas viven en `scripts/` y se corren con `PROBAR-R21.cmd`. Cuando quieras incorporarlas al circuito oficial, es una línea en el catálogo y se actualiza el total — decisión tuya, no la tomo por mi cuenta.

---

## Probar un video de verdad

```
npx tsx scripts\video-agente.ts --voces
npx tsx scripts\video-agente.ts --guion guion-ejemplo.txt --salida salidas\pan.mp4
```

Salen `pan.mp4`, `INFORME-VIDEO-R21.md` (veredicto leído de ffprobe, no declarado) y, en `.r21-trabajo\`, las imágenes, los wavs, `subtitulos.srt`, la hoja de contacto y la onda.

Opciones útiles: `--tts gemini` (si tenés `GEMINI_API_KEY`), `--calidad proxy` (mitad de resolución, para iterar rápido), `--solo-pista` (planifica sin renderizar), `--sin-voz` (mudo).

---

## Qué está medido y qué no

**Medido acá, en Linux, con ffmpeg 4.4:** criterio 77/77 en verde; sincronía real 10/10 en verde, con el silencio en 0,999979 s y 2,000040 s (objetivo 1 y 2) y los tres colores en su hueco. `tsc --noEmit`: 0 errores.

**La evidencia está en el ZIP:** `docs\evidencia-sincronia.mp4` (6,5 s). Rojo 0,5 s, verde 1,5 s, azul 2,5 s, con un beep de 1 s, un silencio de 1 s y otro beep. Si el silencio se te escucha corrido, no es la prueba: es tu reproductor. Los números salen de ffprobe, no del oído.

**Sin probar todavía, y no lo voy a declarar verde:** SAPI en tu Windows (acá no hay PowerShell), Gemini TTS de punta a punta contra tu clave, y Pollinations desde tu red (acá no se bajó ninguna imagen). Si algo de eso falla, el motor corta con el nombre del culpable en el mensaje, no sigue a ciegas.

---

## Si algo sale mal

| Síntoma | Causa más probable |
|---|---|
| "faltan N archivos" | el ZIP se extrajo en una subcarpeta |
| "no encuentro ffmpeg" | ffmpeg no está en el PATH |
| "no hay ninguna voz instalada" | Windows sin paquete de idioma; `--voces` lo dice |
| el video dura menos que el audio | no pasa: `verificar.ts` lo marca como **HAY FALLAS** |
| `zoompan` da error | el orquestador reintenta sin movimiento y lo avisa en el log |
