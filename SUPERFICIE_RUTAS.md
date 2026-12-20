# SUPERFICIE DE RUTAS — orden de trabajo de la Fase 2

> **Generado** por `scripts/superficie.mjs` el 2026-12-19. No editar a mano.
> **Total:** 228 rutas · **server.ts:** 11785 líneas · **con guard:** 43
> **Progreso Fase 2:** por mover 79 · extraídas 149

Esto NO es documentación: es la lista de trabajo. Cada fila es un módulo que se extrae
de `server.ts` a `server/routers/<dominio>.ts` sin cambiar ni una ruta ni un comportamiento.
El contrato (`contrato-rutas.json`) impide que ninguna se pierda por el camino, y la
columna «Dónde» dice a quién le toca: si pone `server.ts`, aún hay que moverlo.

| Dominio | Rutas | Métodos | Con guard | Líneas (aprox.) | Dónde |
|---|---:|---|---:|---|---|
| `brain` | 22 | DELETE/GET/POST | 1 | 418–855 | `server/routers/brain.ts` |
| `engine` | 15 | GET/POST | 1 | 8–5783 | `server.ts` + `server/routers/texturas.ts` |
| `espejos` | 12 | GET/POST | 1 | 5032–5567 | `server.ts` |
| `sandbox` | 12 | GET/POST | 7 | 83–8438 | `server.ts` + `server/routers/estadoSandbox.ts` + `server/sandboxAcl.ts` |
| `ollama` | 11 | GET/POST | 0 | 20–5793 | `server.ts` + `server/routers/canalLocalR15.ts` + `server/routers/diagnostico.ts` + `server/routers/ollamaControl.ts` |
| `consejo` | 10 | GET/POST | 2 | 86–5307 | `server.ts` + `server/routers/nucleoAgentico.ts` |
| `extensions` | 10 | DELETE/GET/POST | 4 | 24–6783 | `server.ts` + `server/creadorEnCaliente.ts` |
| `features` | 9 | GET/POST | 0 | 57–133 | `server/routers/features.ts` |
| `export` | 8 | GET/POST | 4 | 109–429 | `server/routers/exportacion.ts` |
| `fs` | 6 | GET/POST | 6 | 8585–9286 | `server.ts` |
| `rag` | 6 | GET/POST | 0 | 50–106 | `server/routers/vectorRag.ts` |
| `carpeta` | 5 | GET/POST | 0 | 307–438 | `server/routers/carpetaProyecto.ts` |
| `quirofano` | 5 | GET/POST | 3 | 211–2785 | `server.ts` + `server/routers/quirofanoInterruptor.ts` |
| `arranque` | 4 | GET/POST | 0 | 581–590 | `server/routers/supervisorArranque.ts` |
| `autoLlamado` | 4 | GET/POST | 0 | 98–156 | `server/routers/autoLlamado.ts` |
| `automejora` | 4 | GET/POST | 0 | 51–102 | `server/routers/automejora.ts` |
| `boveda` | 4 | GET/POST | 1 | 5101–5157 | `server.ts` |
| `capacidades` | 4 | GET/POST | 0 | 46–153 | `server/routers/capacidades.ts` |
| `conciencia` | 4 | GET/POST | 4 | 75–133 | `server/routers/concienciaSandbox.ts` |
| `espejos-servidor` | 4 | GET/POST | 0 | 30–50 | `server/routers/espejosServidor.ts` |
| `fondo` | 4 | DELETE/GET/POST | 2 | 6302–6344 | `server.ts` |
| `proyecto` | 4 | GET/POST | 0 | 93–6578 | `server.ts` + `server/routers/rutasProyecto.ts` |
| `trabajo` | 4 | GET/POST | 0 | 24–60 | `server/routers/trabajo.ts` |
| `enjambre` | 3 | GET/POST | 2 | 108–340 | `server/routers/enjambre.ts` |
| `puente` | 3 | GET/POST | 1 | 26–6377 | `server.ts` + `server/routers/puenteDependencias.ts` |
| `verifier` | 3 | GET/POST | 0 | 49–79 | `server/routers/calidad.ts` |
| `aprender` | 2 | GET/POST | 0 | 300–313 | `server/aprendizajeVivo.ts` |
| `cerebro` | 2 | GET/POST | 0 | 514–523 | `server/routers/embedderCerebro.ts` |
| `cerebro-db` | 2 | GET/POST | 0 | 70–75 | `server/cerebroDb.ts` |
| `multiagente` | 2 | GET/POST | 1 | 132–146 | `server/routers/nucleoAgentico.ts` |
| `perfeccion` | 2 | GET/POST | 1 | 638–673 | `server/routers/brain.ts` |
| `persistencia` | 2 | GET/POST | 0 | 68–79 | `server/routers/persistencia.ts` |
| `raiz` | 2 | GET | 0 | 6802–11669 | `server.ts` |
| `reflejo` | 2 | GET/POST | 0 | 4922–4930 | `server.ts` |
| `rutas` | 2 | GET/POST | 0 | 56–139 | `server/routers/rutasProyecto.ts` |
| `telemetry` | 2 | GET/POST | 0 | 244–275 | `server/routers/telemetria.ts` |
| `tools` | 2 | GET/POST | 0 | 56–11526 | `server.ts` + `server/routers/estadoPacksMcp.ts` |
| `tts` | 2 | GET/POST | 0 | 94–98 | `server/routers/geminiTts.ts` |
| `turns` | 2 | GET/POST | 0 | 85–158 | `server/checkpointsTurno.ts` + `server/restaurarTurno.ts` |
| `ai` | 1 | POST | 0 | 9392–9392 | `server.ts` |
| `artefacto` | 1 | POST | 0 | 2761–2761 | `server.ts` |
| `bridge` | 1 | POST | 0 | 11517–11517 | `server.ts` |
| `cloud` | 1 | GET | 0 | 329–329 | `server/routers/modelos.ts` |
| `conductor` | 1 | POST | 0 | 5598–5598 | `server.ts` |
| `contenedor` | 1 | POST | 1 | 6507–6507 | `server.ts` |
| `coreo` | 1 | GET | 0 | 6623–6623 | `server.ts` |
| `custom` | 1 | GET | 0 | 418–418 | `server/routers/modelos.ts` |
| `diagnostico` | 1 | POST | 0 | 567–567 | `server/routers/diagnostico.ts` |
| `diagnostico-ollama` | 1 | GET | 0 | 91–91 | `server/routers/subagentes.ts` |
| `entrada` | 1 | POST | 0 | 5172–5172 | `server.ts` |
| `exec` | 1 | POST | 1 | 8509–8509 | `server.ts` |
| `explicar` | 1 | GET | 0 | 191–191 | `server/routers/nucleoAgentico.ts` |
| `gemini` | 1 | GET | 0 | 110–110 | `server/routers/modelos.ts` |
| `governor` | 1 | GET | 0 | 98–98 | `server/routers/calidad.ts` |
| `health` | 1 | GET | 0 | 346–346 | `server/routers/diagnostico.ts` |
| `mcp` | 1 | POST | 0 | 74–74 | `server/routers/estadoPacksMcp.ts` |
| `openai` | 1 | GET | 0 | 210–210 | `server/routers/modelos.ts` |
| `openrouter` | 1 | GET | 0 | 156–156 | `server/routers/modelos.ts` |
| `subagents` | 1 | GET | 0 | 96–96 | `server/routers/subagentes.ts` |
| `system` | 1 | GET | 0 | 290–290 | `server/routers/telemetria.ts` |
| `zai` | 1 | GET | 0 | 283–283 | `server/routers/modelos.ts` |

## Orden sugerido de extracción

1. **Primero los de lectura y pocos métodos** (los GET de dominios pequeños): riesgo bajo,
   y sirven para validar el mecanismo de extracción sin tocar nada que escriba.
2. **Después los dominios grandes pero independientes** (`brain`, `engine`, `espejos`).
3. **Al final los que tocan el chat y el sandbox** (`ai`, `sandbox`): son los que más estado
   comparten y donde el monolito está más enredado.

Regla de la casa durante toda la fase: **se mueve, no se mejora**. Al cerrar cada dominio,
la puerta debe dar el mismo número de comprobaciones que al empezar.
