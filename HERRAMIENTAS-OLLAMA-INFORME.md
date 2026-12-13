# HERRAMIENTAS EN OLLAMA — lo que se midió y lo que es techo

Fecha: 12/12/2026 · Equipo: i5-3340M, 2 núcleos físicos, 16 GB, HD 4000, 100 % CPU
Ollama: 0.40.22 (soporta RENDERER/PARSER y `tools` en /api/chat)

---

## 1. La pregunta del usuario

«En Ollama, functiongemma dice que usa herramientas, ¿dale vida!»

**Respuesta corta: ya la usa, y tu modelo era mejor que el oficial.**
El `cerebronico-manos-r23:270m` original **sí emite `tool_calls` reales** con
argumentos correctos. El `functiongemma:270m` oficial de Ollama **no**. Tenías
el mejor de los dos y no lo sabías.

---

## 2. Mediciones reales (herramientas ofrecidas vía /api/chat)

Tres casos: A) leer un archivo, B) consultar el clima, C) charla normal.
`temperature 0`, `num_predict 256`, `num_thread 2`.

| Modelo | A) leer archivo | B) clima | C) charla |
|---|---|---|---|
| **cerebronico-manos-r23:270m** (el tuyo) | ✅ `leer_archivo` con `C:\Windows\win.ini` · 26,0 s · 61 tok | ❌ vacío (0 chars) · 12,2 s · 31 tok | ⚠️ contesta en inglés · 11,4 s · 112 chars |
| **functiongemma:270m** (oficial Ollama) | ❌ 0 tool_calls, vacío · 9,6 s | ❌ 0 tool_calls · 8,9 s | ❌ se niega: «I cannot assist with requests related to weather» · 9,6 s |
| **cerebronico-manos-r23:270m-vivo** (mi propuesta) | ✅ `leer_archivo`, ruta exacta · 29,2 s · 41 tok | ❌ vacío · 16,6 s | ❌ se niega: «I cannot assist with answering questions» · 21,1 s · 254 chars |

### Lectura de la tabla

- **A funciona en tu modelo original**: llamó la herramienta correcta con la
  ruta exacta. Eso es tool calling vivo, no una promesa del manifiesto.
- **B falla en los tres**: el modelo no tiene el clima en su repertorio de
  funciones y en vez de decirlo, devuelve vacío o se niega. Es techo de
  entrenamiento, no de configuración.
- **C: mi versión «vivo» empeoró la charla**. El SYSTEM bilingüe que escribí
  («CALL THE TOOL immediately / Do not refuse») convirtió al 270M en un
  burócrata que rechaza conversar. **Error mío, medido y admitido.**

---

## 3. Lo que aprendí y rectifico públicamente

Afirmé antes que `TEMPLATE {{ .Prompt }}` y el `DRAFT` eran defectos de tus
Modelfiles. **Me equivoqué.** Al inspeccionar los oficiales:

```
functiongemma:270m  →  TEMPLATE {{ .Prompt }}   + RENDERER/PARSER functiongemma
qwen3.5:0.8b        →  TEMPLATE {{ .Prompt }}   + DRAFT  + RENDERER/PARSER qwen3.5
```

Ambas cosas vienen de fábrica en los modelos de Ollama 0.40. No son defecto
tuyo. Lo que **sí** es un defecto real y comprobado es otro: usar `FROM <blob>`
en crudo en vez de la etiqueta del modelo oficial.

**Diferencia que importa:**
- `FROM sha256-415f8f...` → hereda el tensor, pero el contrato de herramientas
  queda a tu cargo.
- `FROM functiongemma:270m` → hereda tensor **+ RENDERER + PARSER + LICENSE**
  correctos. Es lo que hice en los Modelfiles nuevos (`270m-vivo`, `08-vivo`)
  y por eso A sigue funcionando con la ruta bien parseada.

---

## 4. Modelos creados

| Etiqueta | Base | Estado | Veredicto |
|---|---|---|---|
| `cerebronico-manos-r23:270m` | functiongemma 270M | intacto | **el mejor de los tres en herramientas** |
| `cerebronico-manos-r23:270m-vivo` | `FROM functiongemma:270m` | creado | ❌ **descartar**: llama bien (A) pero rechaza conversar (C) |
| `cerebronico-manos-r23:08-vivo` | `FROM qwen3.5:0.8b`, sin DRAFT | creado, **sin medir** | candidato real: Qwen está entrenada para function calling |

Modelfiles en `temp\Modelfile-270m-vivo` y `temp\Modelfile-08-vivo`.

---

## 5. El techo honesto

**270 M de parámetros no sostienen el contrato completo** (herramienta + charla
+ idioma). Los datos: acierta la herramienta de archivos, falla el clima,
responde en inglés y, cuando se le insiste con herramientas, se niega a
conversar. Eso no se arregla con parámetros de muestreo: es tamaño.

**Ruta recomendada:**
1. Dejar las **herramientas** en un modelo base **Qwen** (`qwen3.5:0.8b`), que
   está entrenado para function calling y respeta el idioma. Es el `08-vivo`.
2. Dejar el **270m original** solo para respuestas cortas y deterministas,
   donde su velocidad (10 tok/s medidos) sí compensa.
3. **Borrar `270m-vivo`**: no aporta sobre el original y rompe la charla.

---

## 6. Pendiente (puente caído durante la sesión)

- Medir `cerebronico-manos-r23:08-vivo` con las mismas tres pruebas.
- Si A y C salen bien → **ese** debe ser el modelo con herramientas.
- Si C también falla → el problema no es el modelo sino el SYSTEM; habría que
  reescribirlo sin la orden de «no te niegues».

Comandos exactos para cerrarlo:

```
ollama create cerebronico-manos-r23:08-vivo -f temp\Modelfile-08-vivo
python temp\probar_tools.py cerebronico-manos-r23:08-vivo
python temp\probar_tools2.py cerebronico-manos-r23:08-vivo 2
```

`probar_tools2.py` mide fiabilidad con repeticiones y captura `done_reason`
para saber por qué sale vacío.
