# CerebroNico PC 1.0.50 · PAQUETE COMPLETO (SIN VIDEO R21)

**Qué es:** la instalación completa tal como quedó después de aplicar R14, R15, R16, R16.1, R17, R18, R19 y R20 — **sin nada del motor de video R21**.

**Para qué sirve:** para correr `npm run validar` sobre un árbol limpio y saber si el rojo es de lo que ya tenías o del parche de video. Si el video fuera la causa, acá no está: no puede serlo.

---

## Qué NO tiene, a propósito

| Excluido | Por qué |
|---|---|
| `src/engine/video/` (6 módulos) | es R21, va en su propio parche |
| `scripts/video-agente.ts` | ídem |
| `scripts/probar-video-r21.ts`, `scripts/probar-render-r21.ts` | ídem |
| `guion-ejemplo.txt`, `docs/R21-*`, `docs/evidencia-sincronia.mp4` | ídem |
| `node_modules/` | se instala con `npm install`; nunca se empaqueta |
| `.r21-trabajo/`, `.r21-prueba-render/` | carpetas de trabajo de mis pruebas |

**Sí tiene** `src/engine/videoGen.ts` (v8.0.2, el de siempre, con su `-shortest` y su test intacto). Eso no es video nuevo: es lo que ya venía en 1.0.50. Si lo saco, `contenedor.test.ts` se cae, y con razón.

---

## Cómo se usa

```
npm install
npm run validar
```

Si querés probar también el parche de video, instalalo **encima** con `APLICAR-R21.cmd` y corré `PROBAR-R21.cmd`. Los dos paquetes no se pisan: R21 solo agrega archivos nuevos.

---

## Lo que verifiqué acá (y lo que no)

**Verificado en este entorno:**

- `tsc --noEmit` sobre este árbol exacto: **0 errores**.
- `tests/contenedor.test.ts`: **161 correctas · 0 fallidas** (es la suite que afirma el contrato de video viejo; sigue verde sin el motor nuevo).
- `tests/catalogoContextoR2.test.ts`: **38 correctas · 0 fallos**.
- `tests/plantillasComplejasR14.test.ts`: **93 correctas · 0 fallidas**.
- 3.286 archivos, 131 MB sin comprimir.

**No verificado acá:**

- `npm run validar` completo: en este entorno se me corta por tiempo antes de terminar las 14.000 y pico. No lo declaro verde. Lo corrés vos en Windows y ahí está la verdad.
- Nada de Windows: ni SAPI, ni rutas `C:\`, ni el arranque del `.cmd`. Este paquete es el árbol de archivos, no una instalación probada.

---

## Si `npm run validar` da rojo

Mirá primero **qué suite**. Si es `puenteAmpliadoR12` o `libertadCreacionR21`, es lo que ya veníamos arrastrando. Si es `contenedor`, `catalogoContextoR2` o `plantillasComplejasR14`, entonces este paquete y tu instalación no son el mismo árbol, y conviene comparar antes de tocar nada.

No hay archivo de reversión porque no hay nada que revertir: esto es una copia completa, no un parche. Si algo sale mal, volvés a tu carpeta anterior.
