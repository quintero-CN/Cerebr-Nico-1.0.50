# CerebróNico IDE v1.0.50

**Un entorno de desarrollo que vive en tu PC y trabaja con manos.**
No es un chat que sugiere código: es un IDE con IA que además **lee y escribe archivos reales, ejecuta comandos reales y arranca servicios reales** en tu máquina, con permisos declarados por escrito y con evidencia de lo que hizo.

- **Paquete:** `cerebronico-ide`
- **Versión:** `1.0.50`
- **Autor:** Mario Nicolas Quintero
- **Licencia:** MIT (ver `LICENSE` — Copyright © 2026 CN)
- **Plataforma principal:** Windows x64 (empaqueta instalador NSIS con Electron)
- **Requisito de runtime:** Node.js **>= 22.12.0**
- **Motor de IA:** Ollama local por defecto; también OpenAI / Gemini / OpenRouter

---

## 1. Qué es y qué no es

**Es** un IDE completo (editor, chat, sandbox de vista previa, terminal, memoria, herramientas) donde el agente de IA no se queda en el texto: tiene un **puente PC** que le deja tocar el disco y la consola de verdad.

**No es** una web en la nube. Todo corre en local: los modelos son tuyos, los archivos son tuyos, la memoria es un archivo en tu disco. La única salida a internet es la que tú autorizas (proveedores de IA, búsquedas, descargas).

La diferencia con otras herramientas es la **política explícita**: el puente no permite «todo». Hay una lista blanca de binarios, una lista de raíces donde se puede escribir y un interruptor de agente que se puede apagar. Eso está en `puente-permitidos.json`, versionado y editable: **la decisión es tuya y queda escrita**.

---

## 2. Capacidades reales

### 2.1 Chat y agentes
- Chat con contexto del proyecto, adjuntos y bloques de código con resaltado.
- Proveedor local (**Ollama**) o remoto: **Google Gemini** (`@google/genai`), **OpenAI**, **OpenRouter**.
- **Modo Chat** (conversa) y **Modo Agente** (ejecuta): el botón *Puente PC* autoriza por conversación, no para siempre.
- Guardia de autorización: si el Modo Chat o el Puente PC están en OFF, el agente **no** toca nada; cambiar de modo devuelve la autorización a OFF.
- **Hoja de ruta persistente**: el plan del hilo sobrevive entre turnos y no se reinventa.
- **Cola de trabajo de fondo**: las propuestas se preparan sin efectos y se integran después.

### 2.2 Sandbox y vista previa
- Sandbox en vivo con raíz declarada; la raíz se **pregunta** (`GET /__cn_info`), no se supone.
- Vista previa de lo que el agente escribe, sin tener que abrir el editor web a mano.

### 2.3 Manos en la PC (el puente)
- Leer, escribir, listar y borrar archivos reales.
- Ejecutar comandos con **lista blanca de binarios**: `node`, `npm`, `python`, `pip`, `git`, `ffmpeg`, `gcc`, `cargo`, `go`, `java`, `tar`, `curl`, `ollama`… y nativos `dir`, `type`, `where`, `tasklist`, `findstr`.
- **Raíces permitidas** comprobadas en cada operación. Por defecto `acceso_absoluto` está en **false** (fail-closed): si una carpeta no está declarada, se rechaza con motivo.
- **Terminal persistente**: shell vivo donde el estado sobrevive entre comandos (`cd`, variables, REPL de python/node).
- Deliberadamente **no** existen `rm`, `mv`, `cp`, `dd`, `reg` ni `net`: las mutaciones de archivo van por `/api/fs/*`, que sí comprueba raíces.

### 2.4 Memoria
- **Memoria híbrida**: motor **Hindsight** (`:5103`) + daemon (`:5100`) + **espejo local** con BM25 y vectores (`snowflake-arctic-embed` vía Ollama).
- Páginas de conocimiento, aprendizaje de errores, conflictos contra el acta, repaso de higiene y exportación/importación.
- **Cerebro a largo plazo** indexado por tema, para no releer todo el proyecto cada vez.

### 2.5 Skills
- **201 skills instaladas** en `skills/`, buscables con BM25 (`skill_buscar`), con soporte de activación por OAuth (Context7, Unblocked, Webflow) y auditoría de orden.

### 2.6 Creador web
- Genera sitios completos (HTML+CSS+JS sin frameworks), multipágina, con PWA, OG image, JSON-LD, modo oscuro, banner de consentimiento y formularios con destino real.
- **Auditoría objetiva**: doctype, lang, viewport, jerarquía de encabezados, alt, labels, anclas rotas, contraste WCAG 2.1 con propuesta de color mínimo, presupuesto de rendimiento por página.
- **Bucles de mejora** hasta converger, y **entrega verificada**: ZIP determinista que se abre, se comprueba por CRC y se compara hash a hash con el disco.
- **No inventa contenido**: donde falta un dato queda `[Personaliza este texto]` como reserva honesta.

### 2.7 Herramientas de trabajo
- **Espejos deterministas** (aritmética exacta, estadística, matrices, HSL, contraste, topológico, unidades, registro cuántico): nunca se calcula de cabeza lo que un espejo resuelve exacto.
- **Quirófano**: juzga la tanda de cambios (sintaxis, API pública perdida, imports rotos), revierte si está rojo y deja snapshots.
- Generación de **PDF, Word (.docx) y Excel (.xlsx)** reales.
- **Conversión** entre JSON / YAML / TOML / CSV **con informe de pérdidas**.
- **Complementos**: creación de extensiones desde receta (manifest y panel los escribe el IDE, no a mano).
- **MCP**: servidores declarados en `mcp_servers.json`.

### 2.8 Autonomía
- `autonomia.py`: estado, puertos, dependencias y saneamiento.
- `vigilante_autonomo.py`: vigila el arranque y reporta en JSON.
- Contratos de integridad: `INTEGRIDAD-ARCHIVOS-R2.json`, `contrato-rutas.json`, `manifiesto.mjs`, `superficie.mjs`, `sin-claves.mjs`.

### 2.9 Empaquetado
- **Electron 44** + **electron-builder 26**: instalador **NSIS** de Windows (`npm run dist`), con `asar: false` y runtime de Python embebido.
- Icono y configuración en `build/` y la sección `build` de `package.json`.

---

## 3. Mapa de puertos (todos en `127.0.0.1`)

| Puerto | Qué es | Qué se pierde si cae |
|---|---|---|
| `3000` | API del IDE y UI (`server.ts`, rutas `/api/*`) | el chat no habla con el motor |
| `3500` | Sandbox / vista previa: sirve la raíz de datos | no hay vista previa (y sirve otra carpeta si la raíz cambió) |
| `5000` | **Puente PC** (FastAPI/Python, `agent_bridge_5000.py`) | el agente no lee ni escribe en la carpeta vinculada |
| `5100` | Daemon de memoria (consulta al motor, no guarda nada) | sin memoria recuperable; cae al espejo local |
| `5101` | Wrapper Node del SDK de Hindsight (**desactivado** por defecto) | nada, mientras esté off |
| `5102` | Creador web: sitios y auditorías | el sandbox queda sin segunda vía |
| `5103` | Motor Hindsight (el que guarda) | el daemon `:5100` se queda sin motor |
| `5200` | Pack MCP de ejemplo (**desactivado**) | nada |
| `11434` | **Ollama** local (apagado por defecto: satura la RAM) | los modelos de la casa no cargan y el embedding no indexa |

El botón **«Reconectar»** reanima el puente `:5000` y la telemetría. **No** levanta `:5103`, `:5100` ni `:3500`: esos los arranca el lanzador o `POST /api/sandbox/start`.

Variables que mandan: `CN_PROJECT_DIR` (raíz del puente), `CN_CREADOR_ROOT` (sitios), `CN_HINDSITE_MIRROR` (espejo), `HINDSITE_API_URL` (motor de memoria).

---

## 4. Las 105 herramientas del puente, en 33 familias

El catálogo completo, con nombre exacto, qué hace y comando válido, está en **`HERRAMIENTAS-PUENTE.md`** (v1.0.31, 2026-11-19). Este es el mapa:

| # | Familia | Herramientas | Qué resuelve |
|---|---|---|---|
| 1 | Plan y tareas | `set_plan`, `update_task` | el plan del turno y su estado |
| 2 | Archivos del sandbox | `list_files`, `read_file`, `read_file_range`, `write_file`, `edit_file`, `append_file`, `search_in_files`, `make_dir` | trabajar la obra sin tocar el resto |
| 3 | Borrado en sandbox | `delete_file` | destructiva: exige confirmación |
| 4 | Ejecución y tests | `run_command`, `run_tests`, `find_symbol` | comprobar, no suponer |
| 5 | Revisión y deshacer | `revisar_cambios`, `deshacer_cambios` | el Quirófano: si está rojo, revierte |
| 6 | Ingesta y promoción | `ingresar_archivo_workspace`, `promover_archivo_sandbox` | lo que aporta el usuario no se pisa |
| 7 | PC real | `pc_info`, `pc_exec`, `pc_write_file`, `pc_read_file`, `pc_list_dir`, `pc_delete` | manos en la máquina |
| 8 | Git | `git_status`, `git_diff`, `git_commit` | punto de restauración |
| 9 | Red | `fetch_url`, `abrir_red` | leer y buscar, con autorización |
| 10 | Complementos | `forjar_complemento` | extensión desde receta |
| 11 | Espejos | `consultar_espejo` | hasta 8 cálculos exactos por golpe |
| 12 | Formatos | `convertir_formato` | JSON/YAML/TOML/CSV con pérdidas declaradas |
| 13 | Ollama | `ollama_estado`, `ollama_expulsar` | qué está en RAM y cómo liberarla |
| 14 | Recursos | `recursos_maquina` | CPU, RAM y residentes de Ollama |
| 15 | Cerebro largo plazo | `cerebro_recordar`, `cerebro_consultar` | no releer, recordar |
| 16 | Previsualizador | `abrir_previsualizador` | ver la obra ya |
| 17 | Terminal persistente | `terminal_abrir`, `terminal_enviar`, `terminal_leer`, `terminal_listar`, `terminal_cerrar` | shell vivo, estado conservado |
| 18 | Documentos | `generar_pdf`, `generar_docx`, `generar_xlsx` | entrega en formato real |
| 19 | Creador: estado | `estado_creador`, `plantillas_disponibles` | qué sabe armar |
| 20 | Creador: sitios | `crear_sitio`, `crear_bloque`, `insertar_imagen` | la obra |
| 21 | Creador: auditoría | `auditar_pagina`, `auditar_sitio`, `mejorar_pagina`, `auditar_contraste` | lo objetivo, medido |
| 22 | Creador: componentes | `crear_pwa`, `crear_og_image`, `componente_modo_oscuro`, `componente_consentimiento`, `formulario_destino` | lo que hace publicable |
| 23 | Creador: páginas | `crear_pagina`, `crear_sitio_multipagina`, `generar_schema_jsonld` | crecer sin romper navegación |
| 24 | Creador: rendimiento | `preflight_rendimiento`, `mejorar_hasta_estable`, `forjar_desde_brief`, `forjar_y_entregar` | bucles hasta converger |
| 25 | Creador: ruta | `plan_de_construccion`, `crear_archivo`, `planificar_ruta_trabajo`, `ejecutar_ruta_paralelo` | validar antes de escribir, luego en paralelo |
| 26 | Creador: entrega | `exportar_sitio_zip`, `desplegar_carpeta`, `verificar_despliegue`, `listar_exportaciones` | ZIP verificado y hash a hash |
| 27 | Creador: misc | `listar_sitios`, `previsualizar_sitio`, `generar_hreflang` | no traduce: declara lo que falta |
| 28 | Memoria: recall | `memory_estado`, `memory_recall`, `memory_guardar_aprendizaje` | hechos y lecciones |
| 29 | Memoria: páginas | `memory_leer_page`, `memory_listar_pages`, `memory_guardar_page`, `memory_borrar_page` | conocimiento sintetizado |
| 30 | Memoria: operaciones | `memory_reflect`, `memory_ingest`, `memory_aprender_de_error`, `memory_repasar`, `memory_conflictos` | razonar, ingerir, ordenar |
| 31 | Memoria: mantenimiento | `memory_vectorizar`, `memory_indexar_proyecto`, `memory_exportar`, `memory_importar`, `memory_olvidar` | híbrido BM25 + vectores |
| 32 | Skills | `listar_skills`, `leer_skill`, `skill_buscar` | 201 skills a mano |
| 33 | FS del PC + exec | `fs_read`, `fs_write`, `fs_write_b64`, `fs_list`, `fs_delete`, `fs_mkdir`, `exec` | binarios y texto con raíces comprobadas |

> **Honestidad sobre el estado:** `HERRAMIENTAS-PUENTE.md` marca como **verificadas** las familias 1, 2, 4 y 7 (`pc_info` a `pc_list_dir`); el resto figura como **no verificada** y las destructivas piden confirmación. No se declara probado lo que no se ejecutó.

---

## 5. Stack técnico

**Frontend**
- React `19.0.1` + React DOM `19.0.1`
- Vite `8.3.0` + `@vitejs/plugin-react` `6.1.1`
- Tailwind CSS `4.3.3` + `@tailwindcss/vite` `4.3.3`, `tailwind-merge`, `clsx`
- `lucide-react` (iconos), `motion` (animación), `prismjs` (resaltado), `pdfjs-dist` (lectura de PDF)

**Backend / servidor**
- Node.js `>= 22.12.0`, ESM (`"type": "module"`)
- Express `4.21.2` + `cors` + `dotenv`
- `server.ts` (monolito con presupuesto de líneas vigilado) + módulos en `server/` (130 archivos)
- Utilidades: `js-yaml`, `smol-toml`, `jszip`
- IA remota: `@google/genai` `3.6.1`, OpenAI, OpenRouter
- IA local: **Ollama** en `:11434`

**Puente y servicios (Python)**
- `agent_bridge_5000.py` — puente FastAPI `:5000` (68 KB)
- `scripts/cerebro_motor.py` — motor de memoria
- `scripts/hindsight_daemon.py` — daemon `:5100`
- `scripts/creador_daemon.py` — creador web `:5102`
- `scripts/vigilante_autonomo.py`, `scripts/analizar_autonomia.py`
- Dependencias en `requirements.txt`

**Escritorio**
- Electron `44.9.3`, electron-builder `26.15.3` (target **NSIS**, `asar: false`)
- `electron-main.cjs` + `preload.cjs` (context bridge)
- Runtime Python embebido para no depender de un Python instalado

**Calidad**
- TypeScript `7.0.2`, `tsc --noEmit` como `npm run lint`
- `tsx` `4.21.0`, `esbuild` `0.28.0`
- Suites Python en `tests/` (487 archivos) y suites TS (`hindsightHibrido`, `creadorWeb`, `parcheComunicacion1050`)

---

## 6. Puesta en marcha

### 6.1 Requisitos
- **Windows 10/11 x64** (desarrollo también posible en Linux/macOS con Node y Python)
- **Node.js >= 22.12.0** y npm
- **Python 3.11+** (el puente `:5000` es FastAPI) — o el runtime embebido al empaquetar
- **Ollama** instalado y con al menos un modelo descargado (`ollama pull …`)
- Git (para versionar y para las herramientas `git_*`)

### 6.2 Instalación desde el código
```bat
npm install
python -m pip install -r requirements.txt
```

### 6.3 Arranque
```bat
npm run dev
```
o con doble clic en **`iniciar_todo_windows.bat`** (levanta el entorno completo) / **`arrancar_puente.bat`** (solo el puente `:5000`).

Para producción local:
```bat
npm run build
npm start
```

Para el instalador de Windows:
```bat
npm run dist
```
Genera el NSIS en `dist_electron/` — **esa carpeta no va al repositorio**.

### 6.4 Scripts de consola más usados

| Comando | Para qué |
|---|---|
| `npm run dev` | desarrollo con recarga |
| `npm run build` | compila frontend (Vite) y servidor (esbuild) |
| `npm start` | sirve `dist/server.mjs` |
| `npm run lint` | `tsc --noEmit` |
| `npm run validar` | validación del proyecto |
| `npm run verificar` | Quirófano: juzga los cambios |
| `npm run deshacer` / `revertir` | vuelve atrás la última tanda |
| `npm run sin-claves` | guardián: que no viaje ningún secreto |
| `npm run manifiesto:verificar` | integridad de archivos por hash |
| `npm run superficie:verificar` | contrato de superficies |
| `npm run autonomia:puertos` | quién ocupa cada puerto; `--matar` para sanear |
| `npm run vigilar` | vigilante de arranque |
| `npm run memoria` / `creador` | daemons de memoria y de sitios |
| `npm run skills:estado` | estado de las 201 skills |
| `npm run test:e2e`, `test:mcp`, `test:exe`, `test:autonomia`, `test:puente`, `test:hindsight`, `test:creador` | suites de prueba |

### 6.5 Rutas y datos
La raíz de trabajo se declara, no se adivina:

- `CN_PROJECT_DIR` — dónde lee y escribe el puente `:5000`
- `CN_CREADOR_ROOT` — dónde guarda sitios el creador `:5102`
- `CN_HINDSITE_MIRROR` — archivo del espejo de memoria `:5100`
- `HINDSITE_API_URL` — motor de memoria (por defecto `http://127.0.0.1:5103`)

Los documentos de referencia son `RUTAS-DEL-SISTEMA.md`, `contrato-rutas.json` y `SUPERFICIE_RUTAS.md`. La raíz que sirve el sandbox se consulta en `GET http://localhost:3500/__cn_info`.

---

## 7. Seguridad: lo que el agente puede y no puede

1. **Lista blanca de binarios** en `puente-permitidos.json`. Lo que no está, no corre. Añadir un binario ahí le da *todo* el poder de ese binario; por eso no están `rm`, `mv`, `cp`, `dd`, `reg` ni `net`.
2. **Raíces comprobadas** en cada lectura y escritura. `acceso_absoluto` arranca en **false** (fail-closed) desde la v1.48.0.
3. **Interruptor de agente** (`agente_pc_activo`) y autorización por conversación: en OFF el puente rechaza toda ejecución y escritura.
4. **Sin claves en el repo**: `.env`, `*.key`, `*.pem` y `secrets.json` están en `.gitignore`, y `npm run sin-claves` lo comprueba antes de empaquetar.
5. **Token + loopback**: el puente solo atiende en local y exige el token del puente (`X-Cerebro-Token`) a los packs que viven en loopback.
6. **Metacaracteres rechazados** en `pc_exec`/`exec` (`&&`, `|`, `>`, `2>nul`): sin composición de shell. La ruta segura es un script `.cjs`/`.mjs` escrito a disco y ejecutado por ruta absoluta.
7. **Borrados con confirmación**: `delete_file`, `pc_delete`, `fs_delete` (papeliza) y `memory_borrar_page` son destructivas y se piden expresamente.

---

## 8. Qué contiene este repositorio y qué no

**Sí incluye** (fuente y recursos):
`src/`, `server/`, `scripts/`, `tests/`, `public/`, `assets/`, `skills/` (201), `extensions/`, `core-agent/`, `espejos_servidor/`, `manual-motor/`, `vendor/`, `documentacion/`, `docs/`, `tools/`, `prompts/`, los `.bat`/`.cmd` de arranque y toda la documentación (`.md`, `.docx`).

**No incluye** (por `.gitignore`, y es deliberado):

| Excluido | Peso real medido | Por qué |
|---|---|---|
| `dist_electron/` | **878,22 MB** | instalador y binarios compilados; se regeneran con `npm run dist` |
| `node_modules/` | **235,48 MB** | se recupera con `npm install` |
| `dist/` | 27,04 MB | build; se regenera con `npm run build` |
| `.cn-r5x-respaldos/` (4) | **112,31 MB** | copias de `dist-anterior` de parches anteriores |
| `.proyectos/` | 62,75 MB | obras y datos privados del usuario |
| `runtime/python-embed/` | ~21 MB | Python embebido; se regenera con `npm run runtime:python` |
| `memoria_history/` | 5,20 MB | historial de memoria, privado |
| `*.exe`, `*.msi`, `temp/`, `__pycache__/` | — | binarios y temporales |

Resultado: el repo queda en **~30 MB de fuente**, con ningún archivo por encima de **10,5 MB**.
GitHub rechaza archivos de más de **100 MB** y avisa a partir de **50 MB**: aquí no se llega ni de lejos.

---

## 9. Límites honestos de esta versión

- **El `.exe` no está en el repositorio.** Se compila con `npm run dist`. Un instalador NSIS pesa cientos de MB y no es fuente.
- **La tabla de herramientas viene de la v1.0.31 (2026-11-19)**. Muchas fichas figuran como «no verificada»: no se declara probado lo que no se ejecutó en su momento.
- **La revisión visual de la interfaz** y la inferencia en el equipo del usuario hay que comprobarlas en cada instalación: no se sustituyen con una promesa.
- **Ollama arranca apagado** a propósito: un modelo grande en RAM puede apagar un equipo limitado. Usa `ollama_expulsar` para liberar antes de abrir otro.
- **El parche R3a** (base `engine.ts`, Chat PCerebro R2, capacidades R1, cola de fondo, 14 Modelfiles opcionales) está documentado en `LEEME-PARCHE-R3a.md` y en `CORRECCIONES.md`. Los Modelfiles **no** se crean al instalar.
- **`server.ts` tiene presupuesto de líneas** (11.716). No se sube el presupuesto para tapar un rojo: se extrae el bloque a un módulo.

---

## 10. Documentación del proyecto

| Archivo | Contenido |
|---|---|
| `LEEME.md` | esta descripción general |
| `LEEME-PRIMERO.txt` | primeros pasos |
| `INDICE-DOCUMENTACION.md` | índice de todo lo demás |
| `RUTAS-DEL-SISTEMA.md` | mapa de puertos, variables y qué se rompe si algo cae |
| `HERRAMIENTAS-PUENTE.md` | catálogo de las 105 herramientas |
| `HERRAMIENTAS-OLLAMA-INFORME.md` | qué se puede hacer con Ollama local |
| `SUPERFICIE_UI.md` / `SUPERFICIE_RUTAS.md` | contrato de interfaz y de rutas |
| `SKILLS.md` | las skills instaladas |
| `CHANGELOG.md` | historia de cambios (241 KB) |
| `CORRECCIONES.md` | correcciones aplicadas |
| `HOJA_DE_RUTA_PERFECCION.md` | hacia dónde va |
| `GUIA-INSTALADOR-EXE-Y-APK.md` | empaquetado Windows y Android |
| `LEEME-EMPAQUETADO.md` | detalles del instalador |
| `memoria.md` / `cerebro.md` | acta y memoria del proyecto |
| `MANUAL-TEXTURAS-POLLINATIONS.docx` / `MANUAL-CALIDAD-JUEGOS-3D.docx` | manuales del motor de juego |

---

## 11. Autoría y licencia

**CerebróNico IDE v1.0.50** — Mario Nicolas Quintero.
Copyright © 2026 Mario Nicolas Quintero. Todos los derechos reservados en la medida en que la licencia lo permita.

Distribuido bajo **MIT License** (ver `LICENSE`). Se puede usar, copiar, modificar, fusionar, publicar, distribuir, sublicenciar y vender, conservando el aviso de copyright y la licencia. El software se entrega **«tal cual»**, sin garantía de ningún tipo.

Hecho para trabajar en local, con las manos en la máquina y las decisiones por escrito.
