# PERFECIÓN — manual del motor (perfeccion.md)

> Documento vivo que ESCRIBE EL MOTOR, no el usuario: acá quedan TODAS las
> rutas validadas y los procesos con validación. Reglas del manual:
> 1) la ruta se FIJA al crear el plan y se RECORRE por sus rutas relativas (tareas);
> 2) una ruta vale como `validada` SOLO con evidencia de ejecución (escribir no es probar);
> 3) la auto-mejora, cuando actúa, escribe aquí lo que validó, con comando y veredicto.
> Última versión del motor que escribió este manual: 1.86.0.

Rutas: 1 · Rutas relativas: 31 (31 validadas, 0 sin evidencia, 0 fallidas, 1 fijada) · Procesos con validación: 27

## RUTAS

**Raíz fijada:** `C:/Cerebronico/.creador/juego-autos-3d` (proyecto servido en :3500)

| Ruta relativa | Evidencia | Qué se validó |
|---|---|---|
| `Web/js/audio.js` | valida | motor multicapa, roce sin fugas, chirrido con histéresis, AnalyserNode |
| `Web/js/musica.js` | valida | streaming (HTMLAudioElement) con caída a buffer en Node; tick() por frame |
| `Web/js/juego.js` | valida | integración de audio, música, rivales, alpha de interpolación, vigilancia |
| `Web/js/coche.js` | valida | guarda pos/yaw del paso anterior para interpolar |
| `Web/js/coche3d.js` | valida | castShadow apagado en detalles; posarCoche con alpha |
| `Web/js/render3d.js` | valida | near dinámico aplicado + cristal aclarado en vista interior |
| `Web/servidor.cjs` | valida | 206 Partial Content + Content-Range + Accept-Ranges · watchdog del padre por CN_PADRE_PID (kill(pid,0) cada 2 s; verificado ESRCH al morir el padre) |
| `Web/js/musica_manifest.js` | valida | 10 tramos del megamix, 1915,1 s sin huecos |
| `Web/test/audio.test.mjs` | valida | 197 asserts |
| `Web/test/musica.test.mjs` | valida | 95 asserts |
| `Web/test/interpolacion.test.mjs` | valida | 31 asserts |
| `Web/test/camara.test.mjs` | valida | 79 asserts |
| `Tools/verificar_obra.mjs` | valida | 15 comprobaciones, 0 problemas |
| `Assets/Audio/musica/I.D.M.A..mp3` | valida | 30.571.649 bytes · audio/mpeg · Range verificado |
| `Tools/detectar_cortes.mjs` | valida | 0 junturas y 0 silencios en el megamix: es mezcla continua · `main_data_begin` 0..511 verificado |
| `Web/test/musica_cadena.test.mjs` | valida | 41 asserts: manifiesto real → Juego → reproductor → `<audio>` |
| `Web/js/camara.js` | valida | 3 vistas puras; ojo interior dentro de la caja en 8 rumbos; near 0,02/0,08/0,4 |
| `Web/test/audio_integracion.test.mjs` | valida | 34 asserts; paneo anclado a coche.derecha() (izquierda/derecha sin invertir) |
| `Web/test/volumen.test.mjs` | valida | 34 asserts; valor de música LEÍDO del módulo, no escrito a mano |
| `Web/js/librea.js` | valida | diseño determinista; 10 dorsales distintos; sin document devuelve null |
| `Web/js/vueltas.js` | valida | formatearTiempoBreve m:ss.d con acarreo (59,97 s → 1:00.0); el formato oficial conserva milésimas |
| `Web/test/paneo.test.mjs` | valida | 36 asserts; el signo del paneo coincide con la proyección de cámara en 72 combinaciones de ángulo/distancia |
| `Web/test/hud_breve.test.mjs` | valida | 24 asserts; el HUD usa décimas en vivo, milésimas en oficial, textos cortos |
| `Docs/AUDIO.md` | valida | §10 balance medido y paneo cruzado · §11 mezcla v3 (7,87×) y paneo configurable | §10 documenta el balance medido y el bug del paneo cruzado |
| `Web/js/campeonato.js` | valida | ley pura del calendario; misma semilla → mismo calendario; sin repetir circuito; registrarResultado no muta |
| `Web/test/campeonato.test.mjs` | valida | 72 asserts; determinismo, sin repetición, puntos acumulados, cierre y entradas basura |
| `Web/test/campeonato_juego.test.mjs` | valida | 33 asserts; calendario dentro del Juego real, clave de coche estable y registro de ronda UNA vez |
| `Web/js/coche_detalle.js` | valida | parrilla de 5 barrotes, líneas de panel y detalle propio por variante (muscle/rally/formula) |
| `Web/test/coche_parabrisas.test.mjs` | valida | 33 asserts; parrilla, líneas de panel, y cerco de 170 mallas / 9.000 triángulos |
| `Docs/CAMPEONATO.md` | valida | semilla vs Math.random, tabla de puntos, bug del doble registro y lo NO verificado |
| `Tools/jugar.mjs` | valida | detecta Range de verdad (206 + MIME) antes de reutilizar un puerto; no mata el proceso ajeno; levanta en el siguiente puerto libre; pasa CN_PADRE_PID al hijo |

## PROCESOS CON VALIDACIÓN

| Proceso | Comando | Veredicto | Origen | Cuándo |
|---|---|---|---|---|
| nucleo-agentico-fase6 | `node scripts/validar.mjs` | verde: inventarioEntidades (53) + cicloDecision (41) + multiagenteRelevo (41) + aduanaForja (50) | FASE 6 del plano de la perfección, cerra… | 2026-10-27 12:00:00 UTC |
| sandbox-con-cerebro-fase7 | `node scripts/validar.mjs` | verde: concienciaSandbox (61) + explicarDecision (34); contrato «ninguna cita sin ruta» con plaga se… | FASE 7 del plano, cerrada en v1.86.0 (qu… | 2026-10-27 12:00:00 UTC |
| relevo-por-diseno | `node scripts/validar.mjs` | criterio en src/engine/relevoFavoritos.ts (tope 2 + informe honesto), cable en App.tsx (onError + on… | trasladado del md escrito a mano: el JSO… | 2026-10-27 12:00:00 UTC |
| respuesta-ecleutica | `node scripts/validar.mjs` | criterio puro en src/engine/enjambreEclectico.ts (voz de respaldo declarada; confianza escalada con … | trasladado del md escrito a mano: el JSO… | 2026-10-27 12:00:00 UTC |
| ranura-sin-marcas | `node scripts/validar.mjs` | nombre único en src/engine/ranuraUnificada.ts; export tolerante por FORMATO, comando distinto de cla… | trasladado del md escrito a mano: el JSO… | 2026-10-27 12:00:00 UTC |
| gobernante-fase3 | `node scripts/validar.mjs` | criterio puro src/engine/gobernante.ts (clamp 2..n-1..8; RAM >70% sostenido degrada a 1 worker), apl… | trasladado del md escrito a mano: el JSO… | 2026-10-27 12:00:00 UTC |
| superficie-fase4 | `node scripts/validar.mjs` | registro puro contratoSuperficie.ts + fixture versionado + Avanzado.tsx; explorador y chat-input ple… | trasladado del md escrito a mano: el JSO… | 2026-10-27 12:00:00 UTC |
| entrega-fase5 | `node scripts/validar.mjs` | npm run entregar / entregar:verificar sobre funciones puras entregaRitual.ts; el paquete de ESTA ver… | trasladado del md escrito a mano: el JSO… | 2026-10-27 12:00:00 UTC |
| organo-vectorizado-fase2 | `node scripts/validar.mjs` | criterio puro vectorCerebro.ts (coseno, 0.7/0.3 ajustable, ventana contra reloj); cerebroOrgano.enru… | trasladado del md escrito a mano: el JSO… | 2026-10-27 12:00:00 UTC |
| audio-sin-fugas-web-audio | `npm run check` | verde: 18 suites / 1098 asserts, 0 falladas; roce() no crea nodos por frame (120 frames → 0 nodos) | tanda de audio (t26-t31), cierra L198 | 2026-12-09 05:57:00 UTC |
| streaming-de-musica-con-range | `curl -r 0-1023` + `musica.test.mjs` | verde: 206/1024 · 206/29.571.649 · 206/2048 · 200/30.571.649; 10 temas en manifiesto | tanda de audio (t27), cierra L199 y L200 | 2026-12-09 05:57:00 UTC |
| mezcla-v3-musica-sobre-motor | `node Web/test/audio.test.mjs` | verde: 152 asserts; música 7,87× sobre el motor al tope y 6,45× con ducking; cerco nuevo ≥6× / ≥5×; limitador 12:1 | mezcla v3 pedida por el usuario («motor muy alto, música muy baja») | 2026-12-09 06:40:00 UTC |
| paneo-anclado-a-pantalla | `node Web/test/paneo.test.mjs` | verde: 36 asserts; 0 discrepancias en 72 combinaciones entre ndc de la cámara real y el signo del paneo; ajuste O persiste | t35 (paneo) y t38; cierra dos intentos fallidos de «arreglar» el signo | 2026-12-09 06:40:00 UTC |
| hud-breve-sin-perder-contexto | `node Web/test/hud_breve.test.mjs` | verde: 24 asserts; cronómetro en vivo con décimas, mejor vuelta con milésimas, «V 1/3» y «POS» | pedido del usuario («sé breve con los textos y los minutos») | 2026-12-09 06:40:00 UTC |
| mezcla-con-jerarquia-medida | `node Web/test/audio.test.mjs` | verde: música 3,00× sobre el motor al tope y 2,25× con ducking; limitador 12:1 en serie antes del analizador | queja «el volumen del auto está muy alto y el de la música muy bajo» | 2026-12-09 07:10:00 UTC |
| paneo-anclado-a-la-fisica | `node Web/test/audio_integracion.test.mjs` | verde: 34 asserts; el costado derecho se oye a la derecha y el signo coincide con coche.derecha() | queja «derecha e izquierda siguen invertidos» | 2026-12-09 07:10:30 UTC |
| musica-cadena-completa | `npm test` | verde: 19 suites / 1139 asserts, 0 falladas; manifiesto real de 10 temas llega al `<audio>`; reanudar retoma la posición (bug corregido) | tanda de audio, corrida 2, cierra L208-L211 | 2026-12-09 06:25:00 UTC |
| motor-grave-y-sin-moto | `node Web/test/audio.test.mjs` | verde: 197 asserts; fundamental ≤240 Hz, armónico más agudo ≤500 Hz (bajó de 1.303), filtro ≤2000 Hz, corte ≤5800 rpm | queja «el motor parece una motocicleta, hazlo más grave y con menos revoluciones» | 2026-12-09 07:28:00 UTC |
| frenada-audible-tres-capas | `node Web/test/audio.test.mjs` | verde: chirrido 0,1852 al bus a fondo (antes 0,019), Q 14→3,2, capa grave a 420 Hz, las tres <0,5 | queja «no hace ruido de frenada» | 2026-12-09 07:28:00 UTC |
| derrape-continuo-con-histéresis | `node Web/test/audio.test.mjs` | verde: capa continua con paneo propio; 200 frames sin nodos nuevos; no suena agarrado ni bajo 25 km/h | queja «no hace ruido de derrapada»; el disparo por evento nunca se cumplía | 2026-12-09 07:28:00 UTC |
| campeonato-determinista | `node Web/test/campeonato.test.mjs` | verde: 72 asserts; misma semilla → mismo calendario; 20 semillas → ≥10 calendarios; sin repetir circuito | pedido «carreras/pistas aleatorias pero dentro de un campeonato» | 2026-12-09 07:28:00 UTC |
| finalizar-idempotente-sin-doble-puntos | `node Web/test/campeonato_juego.test.mjs` | verde: 33 asserts; la segunda llamada a _finalizar() no avanza ronda ni suma (cazó «25 → 50») | bug real encontrado por la prueba de integración del campeonato | 2026-12-09 07:28:00 UTC |
| seis-carrocerias-distintas | `node Web/test/coche_detalle.test.mjs` | verde: 119 asserts; 6 variantes con firmas de mallas distintas (139/134/143/145/145/141), todas bajo el cerco | pedido «agrega en el menú más autos para seleccionar»; el primer intento dio 3 gemelas | 2026-12-09 07:28:00 UTC |
| cambiar-pista-sin-fuga-de-escena | `node Web/test/campeonato_juego.test.mjs` | verde: 52 asserts; cinco cambios dejan 1 hijo en la escena, el mundo es objeto nuevo y se libera la geometría del viejo | pieza creada para el campeonato y verificada después; riesgo de apilar mundos y de no liberar GPU | 2026-12-09 07:39:00 UTC |
| campeonato-persistente-entre-sesiones | `node Web/test/campeonato_juego.test.mjs` | verde: alTerminarRonda avisa una vez con ronda avanzada y puntos sumados; serializable y sobrevive JSON ida/vuelta; oyente hostil no propaga | campeonatoActivo era código muerto: la serie se perdía al recargar | 2026-12-09 07:39:00 UTC |
| bitacora-sin-duplicados-por-referencia-cruzada | `node -e` sobre LECCIONES.md | verde: L213 real renumerada a L297 y linea pegada separada; 123 entradas / 123 unicas / 0 duplicados | `C:/Cerebronico/LECCIONES.md` | 2026-12-09 |
| puerto-ocupado-sin-range-detectado | `node Tools/jugar.mjs --sin-abrir 3500` | verde: detecta «Range no soportado (status 200, 0 B) · MIME application/octet-stream», NO mata el proceso ajeno y levanta en :3501 con «Range OK» | `Tools/jugar.mjs` | 2026-12-09 |
| servidor-sin-huerfanos | `node Tools/jugar.mjs` + matar el padre | verde: el hijo desaparece al morir el padre (el kill posterior devuelve ESRCH); el puerto queda libre | `Web/servidor.cjs` | 2026-12-09 |

---

*Escrito por el motor (módulo `manualPerfeccion` + `manualPerfeccionDisco`). Si un tramo dice
`cerrada_sin_evidencia` o `fallida`, el motor lo sabe y lo muestra: este manual no maquilla.*
