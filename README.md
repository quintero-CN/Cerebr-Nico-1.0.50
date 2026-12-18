# CerebróNico v1.0.50

**Un entorno de desarrollo que vive en tu PC y trabaja con manos.**

> CerebróNico no es un chat que sugiere código. Es un IDE con agente de IA que **lee y escribe archivos reales, ejecuta comandos reales y arranca servicios reales** en tu máquina — con permisos declarados por escrito y con evidencia de lo que hizo.
> 
> Vercion v1.0.49 (https://cerebronico-v1-0-49.ai.studio/)
> 
![version](https://img.shields.io/badge/version-1.0.50-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![node](https://img.shields.io/badge/node-%3E%3D22.12.0-brightgreen)
![platform](https://img.shields.io/badge/platform-Windows%20x64-lightgrey)
![electron](https://img.shields.io/badge/electron-44.9.3-47848F)

| | |
|---|---|
| **Paquete** | `cerebronico-ide` |
| **Versión** | `1.0.50` |
| **Autor** | Mario Nicolas Quintero |
| **Licencia** | MIT — ver [`LICENSE`](LICENSE) · Copyright © 2026 CN |
| **Plataforma empaquetada** | Windows x64 (instalador NSIS vía Electron) |
| **Runtime** | Node.js **>= 22.12.0** |
| **Motor de IA** | Ollama local por defecto · OpenAI · Google Gemini · OpenRouter |

---

## Índice

1. [Qué es y qué no es](#1-qué-es-y-qué-no-es)
2. [Lo que lo hace distinto](#2-lo-que-lo-hace-distinto)
3. [Capacidades](#3-capacidades)
4. [Mapa de puertos](#4-mapa-de-puertos)
5. [Las 105 herramientas del puente](#5-las-105-herramientas-del-puente-en-33-familias)
6. [Stack técnico](#6-stack-técnico)
7. [Instalación y arranque](#7-instalación-y-arranque)
8. [Estructura del repositorio](#8-estructura-del-repositorio)
9. [Seguridad y permisos](#9-seguridad-y-permisos)
10. [Límites honestos](#10-límites-honestos)
11. [Documentación](#11-documentación)
12. [Licencia](#12-licencia)
13. 

 Donaciones Tu aporte impulsa el desarrollo de herramientas libres, código abierto y nuevos proyectos. ¡Gracias por apoyar este trabajo!   https://www.paypal.com/donate/?hosted_button_id=7VG4XZNH6VGYU


## 1. Qué es y qué no es

**Es** un IDE completo —editor, chat, agente, sandbox de vista previa, terminal persistente, memoria y herramientas— donde la IA no se queda en el texto: tiene un **puente PC** que le permite tocar el disco y la consola de verdad.

**No es** una web en la nube. Todo corre en local: los modelos son tuyos, los archivos son tuyos, la memoria es un archivo en tu disco. La única salida a internet es la que tú autorizas (proveedores de IA, búsquedas, descargas).

La diferencia con otras herramientas es la **política explícita**: el puente no permite «todo». Hay una lista blanca de binarios, una lista de raíces donde se puede escribir y un interruptor de agente que se puede apagar. Eso vive en `puente-permitidos.json`, versionado y editable: **la decisión es tuya y queda escrita**.

---

## 2. Lo que lo hace distinto

**Permisos escritos, no supuestos.** `acceso_absoluto` viene en **`false`** por defecto (fail-closed). Si una carpeta no está declarada, la operación se rechaza **con motivo**. No hay `rm`, `mv`, `cp`, `dd`, `reg` ni `net` en la lista blanca: las mutaciones de archivo van por `/api/fs/*`, que sí comprueba raíces.

**El Quirófano.** Antes de dar un cambio por bueno, se juzga la tanda: sintaxis en disco, API pública perdida, imports rotos. Si está rojo, **revierte** y devuelve el informe. Nada de «ya está» sin prueba.

**Espejos deterministas.** Nunca se calcula de cabeza lo que un espejo resuelve exacto en milisegundos: aritmética, estadística, matrices, HSL, contraste WCAG, orden topológico, unidades, registro cuántico. Los números son hechos, no opiniones.

**No inventa.** Donde falta un dato, el creador de sitios deja `[Personaliza este texto]` como reserva honesta. Lo que no se ejecutó no se declara probado.

---

## 3. Capacidades

### 3.1 Chat y agentes
- Chat con contexto del proyecto, adjuntos y bloques de código con resaltado.
- Proveedor local (**Ollama**) o remoto: **Google Gemini** (`@google/genai`), **OpenAI**, **OpenRouter**.
- **Modo Chat** (conversa) y **Modo Agente** (ejecuta): el botón *Puente PC* autoriza por conversación, no para siempre.
- Guardia de autorización: si el Modo Chat o el Puente PC están en OFF, el agente **no** toca nada; cambiar de modo devuelve la autorización a OFF.
- **Hoja de ruta persistente**: el plan del hilo sobrevive entre turnos y no se reinventa.
- **Cola de trabajo de fondo**: las propuestas se preparan sin efectos y se integran después.

### 3.2 Sandbox y vista previa
- Sandbox en vivo con raíz declarada; la raíz se **pregunta** (`GET /__cn_info`), no se supone.
- Previsualización de lo que el agente escribe, sin abrir el editor web a mano.

### 3.3 Manos en la PC — el puente
- Leer, escribir, listar y borrar archivos reales.
- Ejecutar comandos con **lista blanca de binarios**: `node`, `npm`, `python`, `pip`, `git`, `ffmpeg`, `gcc`, `cargo`, `go`, `java`, `tar`, `curl`, `ollama`… más nativos `dir`, `type`, `where`, `tasklist`, `findstr`.
- **Raíces permitidas** comprobadas en cada operación.
- **Terminal persistente**: shell vivo donde el estado sobrevive entre comandos (`cd`, variables, REPL de Python/Node).

### 3.4 Memoria híbrida
- Motor **Hindsight** (`:5103`) + daemon (`:5100`) + **espejo local** con BM25 y vectores (`snowflake-arctic-embed` vía Ollama).
- Páginas de conocimiento, aprendizaje de errores, conflictos contra el acta, repaso de higiene, exportación e importación.
- **Cerebro a largo plazo** indexado por tema, para no releer todo el proyecto cada vez.

### 3.5 Skills
- **201 skills instaladas** en `skills/` (965 archivos), buscables con BM25, con activación por OAuth (Context7, Unblocked, Webflow) y auditoría de orden.

### 3.6 Creador de sitios web
- Genera sitios completos (HTML + CSS + JS sin frameworks), multipágina, con PWA, OG image, JSON-LD, modo oscuro, banner de consentimiento y formularios con destino real.
- **Auditoría objetiva**: doctype, `lang`, viewport, jerarquía de encabezados, `alt`, labels, anclas rotas, contraste WCAG 2.1 con propuesta de color mínimo, presupuesto de rendimiento por página.
- **Bucles de mejora** hasta converger y **entrega verificada**: ZIP determinista que se abre, se comprueba por CRC y se compara hash a hash con el disco.

### 3.7 Caja de herramientas
- **Quirófano** para juzgar y revertir tandas de cambios.
- Generación de **PDF, Word (.docx) y Excel (.xlsx)** reales.
- **Conversión** entre JSON / YAML / TOML / CSV **con informe de pérdidas**.
- **Complementos**: creación de extensiones desde receta (el manifest y el panel los escribe el IDE).
- **MCP**: servidores declarados en `mcp_servers.json`.

### 3.8 Autonomía y contratos
- `autonomia.py`: estado, puertos, dependencias y saneamiento.
- `vigilante_autonomo.py`: vigila el arranque y reporta en JSON.
- Contratos de integridad: `INTEGRIDAD-ARCHIVOS-R2.json`, `contrato-rutas.json`, `manifiesto.mjs`, `superficie.mjs`, `sin-claves.mjs`.

### 3.9 Empaquetado
- **Electron 44.9.3** + **electron-builder 26.15.3**: instalador **NSIS** de Windows (`npm run dist`), con `asar: false` y runtime de Python embebido.

---

## 4. Mapa de puertos

Todos escuchan en `127.0.0.1`. Presencia confirmada en el código de `server.ts`, `src/`, `server/`, `scripts/` y `agent_bridge_5000.py`.

| Puerto | Qué es | Qué se pierde si cae |
|---|---|---|
| `3000` | API del IDE y UI (`server.ts`, rutas `/api/*`) | el chat no habla con el motor |
| `3500` | Sandbox / vista previa: sirve la raíz de datos | no hay vista previa (y sirve otra carpeta si la raíz cambió) |
| `5000` | **Puente PC** (Python, `agent_bridge_5000.py`, 68 KB) | el agente no lee ni escribe en la carpeta vinculada |
| `5100` | Daemon de memoria (consulta al motor, no guarda nada) | sin memoria recuperable; cae al espejo local |
| `5101` | Wrapper Node del SDK de Hindsight (**desactivado** por defecto) | nada, mientras esté off |
| `5102` | Creador web: sitios y auditorías | el sandbox queda sin segunda vía |
| `5103` | Motor Hindsight (el que guarda) | el daemon `:5100` se queda sin motor |
| `11434` | **Ollama** local (apagado por defecto: satura la RAM) | los modelos de la casa no cargan y el embedding no indexa |

El botón **«Reconectar»** reanima el puente `:5000` y la telemetría. **No** levanta `:5103`, `:5100` ni `:3500`: esos los arranca el lanzador o `POST /api/sandbox/start`.

Variables que mandan: `CN_PROJECT_DIR` (raíz del puente), `CN_CREADOR_ROOT` (sitios), `CN_HINDSITE_MIRROR` (espejo), `HINDSITE_API_URL` (motor de memoria).

---

## 5. Las 105 herramientas del puente, en 33 familias

El catálogo completo —nombre exacto, qué hace y comando válido— está en [`HERRAMIENTAS-PUENTE.md`](HERRAMIENTAS-PUENTE.md). Este es el mapa:

| # | Familia | Herramientas |
|---|---|---|
| 1 | Plan y tareas | `set_plan`, `update_task` |
| 2 | Archivos del sandbox | `list_files`, `read_file`, `read_file_range`, `write_file`, `edit_file`, `append_file`, `search_in_files`, `make_dir` |
| 3 | Borrado en sandbox | `delete_file` |
| 4 | Ejecución y tests | `run_command`, `run_tests`, `find_symbol` |
| 5 | Revisión y deshacer | `revisar_cambios`, `deshacer_cambios` |
| 6 | Ingesta y promoción | `ingresar_archivo_workspace`, `promover_archivo_sandbox` |
| 7 | PC real | `pc_info`, `pc_exec`, `pc_write_file`, `pc_read_file`, `pc_list_dir`, `pc_delete` |
| 8 | Git | `git_status`, `git_diff`, `git_commit` |
| 9 | Red | `fetch_url`, `abrir_red` |
| 10 | Complementos | `forjar_complemento` |
| 11 | Espejos | `consultar_espejo` |
| 12 | Formatos | `convertir_formato` |
| 13 | Ollama | `ollama_estado`, `ollama_expulsar` |
| 14 | Recursos | `recursos_maquina` |
| 15 | Cerebro largo plazo | `cerebro_recordar`, `cerebro_consultar` |
| 16 | Previsualizador | `abrir_previsualizador` |
| 17 | Terminal persistente | `terminal_abrir`, `terminal_enviar`, `terminal_leer`, `terminal_listar`, `terminal_cerrar` |
| 18 | Documentos | `generar_pdf`, `generar_docx`, `generar_xlsx` |
| 19 | Creador: estado | `estado_creador`, `plantillas_disponibles` |
| 20 | Creador: sitios | `crear_sitio`, `crear_bloque`, `insertar_imagen` |
| 21 | Creador: auditoría | `auditar_pagina`, `auditar_sitio`, `mejorar_pagina`, `auditar_contraste` |
| 22 | Creador: componentes | `crear_pwa`, `crear_og_image`, `componente_modo_oscuro`, `componente_consentimiento`, `formulario_destino` |
| 23 | Creador: páginas | `crear_pagina`, `crear_sitio_multipagina`, `generar_schema_jsonld` |
| 24 | Creador: rendimiento | `preflight_rendimiento`, `mejorar_hasta_estable`, `forjar_desde_brief`, `forjar_y_entregar` |
| 25 | Creador: ruta | `plan_de_construccion`, `crear_archivo`, `planificar_ruta_trabajo`, `ejecutar_ruta_paralelo` |
| 26 | Creador: entrega | `exportar_sitio_zip`, `desplegar_carpeta`, `verificar_despliegue`, `listar_exportaciones` |
| 27 | Creador: varios | `listar_sitios`, `previsualizar_sitio`, `generar_hreflang` |
| 28 | Memoria: recall | `memory_estado`, `memory_recall`, `memory_guardar_aprendizaje` |
| 29 | Memoria: páginas | `memory_leer_page`, `memory_listar_pages`, `memory_guardar_page`, `memory_borrar_page` |
| 30 | Memoria: operaciones | `memory_reflect`, `memory_ingest`, `memory_aprender_de_error`, `memory_repasar`, `memory_conflictos` |
| 31 | Memoria: mantenimiento | `memory_vectorizar`, `memory_indexar_proyecto`, `memory_exportar`, `memory_importar`, `memory_olvidar` |
| 32 | Skills | `listar_skills`, `leer_skill`, `skill_buscar` |
| 33 | FS del PC + exec | `fs_read`, `fs_write`, `fs_write_b64`, `fs_list`, `fs_delete`, `fs_mkdir`, `exec` |

> **Honestidad sobre el estado:** `HERRAMIENTAS-PUENTE.md` marca como **verificadas** las familias 1, 2, 4 y 7 (`pc_info` a `pc_list_dir`); el resto figura como **no verificada** y las destructivas piden confirmación. No se declara probado lo que no se ejecutó.

---

## 6. Stack técnico

**Frontend**
- React `19.0.1` + React DOM `19.0.1`
- Vite `8.3.0` + `@vitejs/plugin-react` `6.1.1`
- Tailwind CSS `4.3.3` + `@tailwindcss/vite` `4.3.3`, `tailwind-merge`, `clsx`
- `lucide-react` (iconos), `motion` (animación), `prismjs` (resaltado), `pdfjs-dist` (lectura de PDF)

**Backend / servidor**
- Node.js `>= 22.12.0`, ESM (`"type": "module"`)
- Express `4.21.2` + `cors` + `dotenv`
- `server.ts` (670 KB, monolito con presupuesto de líneas vigilado) + **130 archivos** en `server/`
- Utilidades: `js-yaml`, `smol-toml`, `jszip`
- IA remota: `@google/genai` `3.6.1`, OpenAI, OpenRouter
- IA local: **Ollama** en `:11434`

**Puente y servicios (Python)**
- `agent_bridge_5000.py` — puente `:5000` (68 KB)
- `scripts/cerebro_motor.py` — motor de memoria
- `scripts/hindsight_daemon.py` — daemon `:5100`
- `scripts/creador_daemon.py` — creador `:5102`
- `scripts/vigilante_autonomo.py`, `scripts/analizar_autonomia.py` — autonomía
- `scripts/mcp_fetch.py` — cliente MCP por stdio

**Escritorio**
- `electron-main.cjs` (60 KB) + `preload.cjs`
- electron-builder `26.15.3` → instalador **NSIS** (`oneClick: false`, permite elegir carpeta)

**Herramientas de construcción**
- TypeScript `7.0.2`, esbuild `0.28.0`, tsx `4.21.0`

---

## 7. Instalación y arranque

### Requisitos
- **Node.js >= 22.12.0** (obligatorio)
- **Python 3.10+** para el puente y los daemons
- **Ollama** (opcional pero recomendado) para modelos locales
- Windows x64 para el instalador; el código corre también en Linux/macOS

### Desde el código

```bash
git clone https://github.com/quintero-CN/Cerebr-Nico-1.0.50.git
cd Cerebr-Nico-1.0.50
npm install
npm run dev          # servidor + UI en modo desarrollo
```

Build de producción y arranque:

```bash
npm run build        # vite build + bundle de server.ts a dist/server.mjs
npm start            # node dist/server.mjs
npm run validar      # tipos + suites de validación
npm run lint         # tsc --noEmit
```

Instalador de Windows:

```bash
npm run dist         # electron-builder --win --x64 → dist_electron/
```

### Lanzadores incluidos (Windows)

| Archivo | Para qué |
|---|---|
| `iniciar_todo_windows.bat` | arranque completo de servicios |
| `arrancar_puente.bat` | solo el puente `:5000` |
| `parar_servicios.bat` | detener todo |
| `ESTADO.bat` | estado actual de los servicios |
| `instalar_build_validar_windows.bat` | instalar, compilar y validar en un paso |
| `compilar_exe_windows.bat` | empaquetar el ejecutable |
| `RECOGER-DIAGNOSTICO-PCEREBRO.bat` | recoger diagnóstico del sistema |

### Scripts útiles de `package.json`

`skills:estado` · `memoria:estado` · `autonomia:puertos` · `autonomia:sanear` · `modelos` · `manifiesto:verificar` · `superficie:verificar` · `sin-claves` · `verificar` (Quirófano) · `test:hindsight` · `test:creador` · `test:e2e`

---

## 8. Estructura del repositorio

| Ruta | Archivos | Qué contiene |
|---|---|---|
| `src/` | 472 | UI React: componentes, motores, arranque |
| `server/` | 130 | módulos del backend |
| `tests/` | 487 | suites de validación (TS y Python) |
| `skills/` | 965 (201 skills) | catálogo de skills |
| `scripts/` | 101 | daemons, contratos, empaquetado |
| `docs/` | 28 | documentación técnica |
| `documentacion/` | 223 | documentación ampliada |
| `extensions/` | 89 | complementos |
| `core-agent/`, `routers/`, `espejos_servidor/`, `manual-motor/`, `tools/`, `utils/` | 5 / 7 / 13 / 9 / 9 / 2 | núcleo del agente, rutas, espejos, manuales, herramientas |
| `server.ts` · `agent_bridge_5000.py` · `electron-main.cjs` | — | servidor principal, puente PC, shell de Electron |

**El repositorio no incluye** `node_modules/`, `dist/`, `dist_electron/`, `runtime/python-embed/` ni datos de usuario. Se regeneran con `npm install`, `npm run build` y `npm run dist`.

---

## 9. Seguridad y permisos

- **`acceso_absoluto: false` por defecto.** Fuera de las raíces declaradas, se rechaza con motivo.
- **Lista blanca de binarios** en `puente-permitidos.json`. Sin `rm`, `mv`, `cp`, `dd`, `reg`, `net`.
- **Autorización por conversación.** El Modo Agente no hereda permiso permanente; cambiar de modo lo devuelve a OFF.
- **Destructivas con confirmación.** `delete_file`, `fs_delete` y `pc_delete` exigen pedido explícito.
- **Sin claves en el repo.** `.env.example` documenta las variables; `npm run sin-claves` verifica que no se filtren credenciales.
- **Contratos de integridad** (`INTEGRIDAD-ARCHIVOS-R2.json`, `manifiesto:verificar`) detectan archivos alterados.

> El puente da acceso real a tu máquina. Esa es su razón de ser y también su riesgo: **leé `puente-permitidos.json` antes de ampliarlo**.

---

## 10. Límites honestos

Lo que este proyecto **no** hace, dicho sin adornos:

- **No trae modelos propios.** Sin Ollama instalado y con modelos descargados, o sin una clave de proveedor, el chat no responde.
- **No corre en la nube.** Es local por diseño: tu equipo hace el trabajo.
- **Windows x64** es la plataforma empaquetada. Linux y macOS corren desde el código, sin instalador probado.
- **El creador web no traduce ni inventa**: declara lo que falta y deja marcadores.
- **No todas las herramientas del puente están verificadas**: solo las familias 1, 2, 4 y 7 figuran como probadas.
- **No es un producto terminado.** Es la versión `1.0.50`, en evolución activa (`CHANGELOG.md`).

---(https://youtu.be/-3yNCseUioo)

## 11. Documentación

| Documento | Contenido |
|---|---|
| [`HERRAMIENTAS-PUENTE.md`](HERRAMIENTAS-PUENTE.md) | Catálogo exacto de las 105 herramientas |
| [`RUTAS-DEL-SISTEMA.md`](RUTAS-DEL-SISTEMA.md) | Contrato de rutas y raíces |
| [`SKILLS.md`](SKILLS.md) | Catálogo de skills |
| [`GUIA-INSTALADOR-EXE-Y-APK.md`](GUIA-INSTALADOR-EXE-Y-APK.md) | Empaquetado de escritorio y APK |
| [`LEEME-RUTAS-Y-PERMISOS.txt`](LEEME-RUTAS-Y-PERMISOS.txt) | Permisos explicados |
| [`CHANGELOG.md`](CHANGELOG.md) | Historial de cambios |
| [`INDICE-DOCUMENTACION.md`](INDICE-DOCUMENTACION.md) | Índice completo |

---

## 12. Licencia

**MIT.** Ver [`LICENSE`](LICENSE).

Copyright © 2026 Mario Nicolas Quintero.
