# Optimización de Ollama — REVERTIDA

**Fecha de reversión:** 12/12/2026
**Motivo:** las pruebas no dieron resultado medible. Todo vuelve a su estado original.

---

## Estado actual: ORIGINAL

### Archivos de `server/` — restaurados byte a byte

Verificado por hash SHA-256 contra los respaldos. **4/4 idénticos.**

| Archivo | SHA-256 (actual = respaldo) |
|---|---|
| `inferenciaLocal.ts` | `bffcd126de604e84…` |
| `perfilLocal.ts` | `e1f19b520ed15e18…` |
| `trabajoFondo.ts` | `013add23c84653f7…` |
| `pcerebroNativo.ts` | `33b1c3d05a8c5460…` |

Valores que volvieron a quedar en disco:

| Archivo | Valor original restaurado |
|---|---|
| `inferenciaLocal.ts` | `return 3` (hilos por defecto = 3) |
| `perfilLocal.ts` | `num_ctx: 4096` |
| `trabajoFondo.ts` | `num_ctx: 4096`, `num_thread: 3` |
| `pcerebroNativo.ts` | `num_thread: 3` |

### Modelos de Ollama — inventario original

Se retiraron los 4 tags creados durante el diagnóstico:
`270m-v2`, `270m-vivo`, `08-vivo`, `270m-v3`.

Sus Modelfiles quedaron respaldados en:
`Desktop\_cn_diag\modelfiles_respaldo\` (4 archivos, reversibles).

Los modelos base **nunca se modificaron**:

| Modelo | num_ctx | num_thread |
|---|---|---|
| `cerebronico-manos-r23:270m` | 4096 | 2 |
| `cerebronico-manos-r23:0.8b` | 4096 | 2 |

---

## Lo que sí quedó medido (dato real, no conclusión)

Nada de esto justificó un cambio, pero es información veraz del equipo:

- **CPU:** Intel Core i5-3340M (2 núcleos físicos / 4 lógicos), GPU Intel HD 4000.
- **Ollama corre 100 % en CPU:** todos los modelos reportan `vramBytes: 0`.
- **Generación:** ~2,4 tok/s con el `0.8b`; ~10 tok/s con el `270m`.
- **Tool-calling:** `functiongemma:270m` **sí declara** `Capabilities: tools`.
  La puntería medida fue de **2/5** en el `270m-v2`; mi variante `v3` dio **1/5** y se retiró.

---

## Pendiente real (no tocado)

`server/perfilLocal.ts` cierra el stream con `tool_calls: []` escrito a mano,
lo que descarta las llamadas a herramientas que Ollama sí envía.
**No se modificó.** Requiere medición previa antes de tocar el bucle de inferencia.

---

## Para revertir esta reversión

Los respaldos siguen en `server\*.antes-rendimiento-20261212-*`.
Los Modelfiles de los tags retirados están en `Desktop\_cn_diag\modelfiles_respaldo\`.
