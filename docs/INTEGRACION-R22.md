# INTEGRACION-R22.md — cómo el agente del IDE recibe las herramientas

> **ESTADO EN ESTE PAQUETE (R22-NATIVO, 19/12/2026).** El Camino B ya está
> implementado y cableado: `server.ts` registra el pack `video` al arrancar
> (`registrarPackVideo()`) y despacha antes del switch del núcleo con la raíz de
> obra confirmada. No hay que pegar ningún bloque ni lanzar `npx tsx`. Este
> documento queda como referencia del contrato; el detalle de la integración
> está en `docs/R22-INTEGRACION-NATIVA.md`.
>
> El Camino A sigue disponible para scripts y para cualquier agente con consola,
> y devuelve el mismo JSON que el motor.

Dos caminos, elegibles juntos o separados. En ESTE paquete el camino B ya está montado en `server.ts` (ver el aviso de arriba); en una instalación limpia de R22, ninguno lo tocaba.

## Camino A (universales): el agente ya puede ejecutar comandos

Cualquier agente con herramienta de terminal usa el dispatcher sin registrar
nada. Pegar en el system prompt del agente:

```
TENES un motor de video/audio en este workspace. Uso:
  npx tsx scripts/video-herramientas.ts --listar        (qué herramientas hay)
  npx tsx scripts/video-herramientas.ts --esquema <n>   (cómo se llama a una)
  npx tsx scripts/video-herramientas.ts --ejecutar <n> --json '{...}'
  npx tsx scripts/video-herramientas.ts --ejecutar <n> --archivo args.json
stdout es SIEMPRE JSON: {"ok":true,...} o {"ok":false,"error":"...","causa":...}.
Reglas: empezá cualquier trabajo de video con motor_estado. Las pistas se
guardan en .cerebronico/video/ y se editan con operaciones, no regenerando.
video_render verifica con ffprobe: verificado:false es una falla, no un advice.
```

## Camino B (toolRegistry nativo): una línea de registro

El registro vive del lado de `scripts/` a propósito: los módulos de criterio
(`src/engine/video/*`) no tocan el mundo y las vallas de pureza siguen enteras.

```js
// Donde el proyecto inicializa el toolRegistry (o un bootstrap que ya exista),
// con el mismo try/catch que se usa para otros registros opcionales:
try {
  const { HERRAMIENTAS, manifiesto } = require("./scripts/video-herramientas");
  for (const [nombre, h] of Object.entries(HERRAMIENTAS)) {
    registro.add(nombre, h.descripcion, (argsJson) => h.ejecutar(JSON.parse(argsJson || "{}")));
  }
} catch (e) { console.warn("motor de video no registrado:", e.message); }
```

Notas:
- `HERRAMIENTAS` está exportada también para importar desde TS
  (`import { HERRAMIENTAS } from "../scripts/video-herramientas"`). Si se
  importa el módulo, `main()` **no** corre: no interfiere.
- El contrato es texto-adentro/texto-afuera: si el registro pide strings,
  hacer `JSON.stringify(await h.ejecutar(args))`.
- `docs/herramientas-manifiesto.json` es la copia estática del manifiesto
  (`--manifiesto`) para pegarla en un config o inyectarla como tools del modelo.
- Si el runtime del registro es CJS y el archivo no compila ahí, el fallback
  oficial es el Camino A (spawning al CLI): misma respuesta JSON, mismo exit
  code.

## Qué ve el modelo, en corto

- 21 herramientas nombradas por oficio: `motor_estado`, `video_guion_validar`,
  `video_pista_crear/ver/listar/ajustar/borrar`, `audio_marcas/medir/procesar/extraer`,
  `voz_sintetizar`, `voces_listar`, `imagen_obtener`, `video_render`,
  `video_verificar`, `video_preview`, `video_adaptar`, `video_recortar`,
  `video_gif`, `subtitulos_transformar`.
- Las pistas (`p-…`) son el estado: JSON versionado en `.cerebronico/video/`,
  con hash anti-mentida y renders cacheados por clave.
- Todo lo que el motor mide, lo mide con ffprobe/ffmpeg y lo devuelve con
  número, no con adjetivo.
