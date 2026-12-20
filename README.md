# CerebróNico PC v1.0.50 - IDE de Desarrollo Autónomo con IA

<div align="center">
  
![CerebróNico](https://raw.githubusercontent.com/quintero-CN/Cerebr-Nico-1.0.50/main/web-cerebronico-v1.97.3/assets/logo.png)
  
**🚀 IDE de alto rendimiento para ingeniería de software autónoma**
  
**Combina inferencia local (Ollama) con aceleración en la nube (Gemini, OpenRouter)**
  
[![Version](https://img.shields.io/badge/v1.0.50-blue)](https://github.com/quintero-CN/Cerebr-Nico-1.0.50/releases)
[![License](https://img.shields.io/badge/License-Proprietary-red)](https://github.com/quintero-CN/Cerebr-Nico-1.0.50/blob/main/LICENSE)
[![Node.js](https://img.shields.io/badge/node.js-18+-green)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/python-3.8+-yellow)](https://www.python.org/)

</div>

---

**Entrega PC 1.0.50 (CN1050):** consulta `LEEME-PRIMERO.txt`, `LEEME-COMPLETO-R22.md` y `ESTADO-ENTREGA-1.0.50.md`. Repositorio actual: **https://github.com/quintero-CN/Cerebr-Nico-1.0.50** (rama `main`). Referencias previa `cerebrocn-afk/Cerebr-Nico-V1.0.49` 

## 📋 Tabla de Contenidos

- [¿Qué es CerebróNico?](#-qué-es-cerebrónico)
- [Características Principales](#-características-principales)
- [Arquitectura del Sistema](#-arquitectura-del-sistema)
- [Requisitos](#-requisitos)
- [Instalación y Arranque](#-instalación-y-arranque)
- [Proveedores de IA Soportados](#-proveedores-de-ia-soportados)
- [Memoria Híbrida (Opcional)](#-memoria-híbrida-opcional)
- [Creador Web Integrado](#-creador-web-integrado)
- [Motor de Video y Audio (R21/R22)](#-motor-de-video-y-audio-r21r22)
- [Autonomía del Sistema](#-autonomía-del-sistema)
- [Tests y Verificación](#-tests-y-verificación)
- [Documentación](#-documentación)
- [Reconocimientos](#-reconocimientos)
- [Contribuir](#-contribuir)
- [Licencia](#-licencia)

---

## 🧠 ¿Qué es CerebróNico?

CerebróNico es un entorno integrado de desarrollo (IDE) que combina **inferencia local** con **aceleración en la nube** y **ejecución automática** del código generado. No es simplemente un chat con IA: es un sistema completo que escribe archivos, levanta previsualizaciones aisladas y controla procesos del sistema.

### 🎯 Diferenciadores Clave

1. **Lo que el modelo olvida, lo completa el sistema**
   - Análisis automático de dependencias
   - Generación de manifiestos y documentos de entrada
   - Instalación precisa solo de lo necesario

2. **Previsualización sin instalación costosa**
   - Servido directo para proyectos simples
   - Empaquetamiento único para proyectos complejos
   - Arranque inteligente según el tipo de proyecto

3. **Robustez y desacoplamiento**
   - Cuatro capas independientes por puerto
   - Fallos aislados que no afectan al sistema completo
   - Reportes detallados de errores

---

## ✨ Características Principales

### 🔧 Desarrollo Autónomo
- **Ejecución de código** en tiempo real
- **Previsualización aislada** de proyectos web
- **Control de procesos** del sistema
- **Análisis de dependencias** automático

### 🤖 Proveedores de IA Múltiples
- **Ollama** (local, sin costo)
- **Gemini** (Google)
- **OpenRouter** (varios modelos)
- **Proveedores personalizados** (OpenAI-compatible , Anthropic)
- **Nueva función Ecléctica** , elige 5 proveedores , el prompt se envía en simultáneo, al finalizar se escribe un veredicto resuelto en      base a las 5 respuestas de los modelos elegidos.
- 
### 🧠 Memoria Híbrida
- **Recordar entre sesiones** sin contexto limitado
- **Aprendizaje continuo** con retroalimentación
- **Skills bajo demanda** (67 habilidades integradas)
- **Exportación/Importación** de conocimiento

### 🌐 Creador Web Integrado
- **27 herramientas** para creación de sitios web
- **Sin frameworks** (HTML+CSS+JS puro)
- **Auditoría automática** (accesibilidad, rendimiento, SEO)
- **PWA y SEO** listo para producción

### 🛡️ Seguridad y Robustez
- **Validación continua** de código
- **Manejo de errores** detallado
- **Control de acceso** con tokens
- **Aislamiento de procesos**

---

## 🏗️ Arquitectura del Sistema

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Previsualizador│    │   Puente Python  │
│   (Vite/React)  │◄──►│    (:3500)      │◄──►│    (:5000)      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   API Server    │    │   Sandbox       │    │   MCP Servers   │
│   (:3000)       │    │   Proyectos     │    │   Web, etc.     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │
         ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Motor de IA   │    │   Ollama Local  │    │   Servicios      │
│   (Gemini, etc) │    │   (:11434)      │    │   Externos      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### 📡 Puertos del Sistema

| Puerto | Servicio | Descripción |
|--------|----------|-------------|
| 3000 | Frontend + API | UI Vite/React + backend Express |
| 3500 | Previsualizador | Sandbox de proyectos web |
| 5000 | Puente Python | Control de sistema + MCP |
| 11434 | Ollama | Inferencia local (opcional) |
| 5100 | Memoria Híbrida | Sistema de persistencia (opcional) |
| 5102 | Creador Web | Generador de sitios (opcional) |

---

## 📦 Requisitos

### Sistema
- **Node.js 18+** (LTS recomendado)
- **Python 3.8+** (opcional, para memoria y creador web)
- **Ollama** (opcional, para inferencia local)

### Memoria Recomendada para la interfaz
- **Mínimo: ** 8GB RAM   sin tarjeta de video  inferencia en nube
- **Recomendado:** 16GB RAM  sin tarjeta de video  modelos locales pequeños
- **Óptimo:** 32GB RAM (para modelos grandes, con grafica chicos!...)

### Espacio en Disco
- **Mínimo:** 2GB
- **Recomendado:** 5GB 
---

## 🚀 Instalación y Arranque

### 1. Clonar el Repositorio

```bash
git clone https://github.com/quintero-CN/Cerebr-Nico-1.0.50.git
cd Cerebr-Nico-1.0.50
```

### 2. Instalar Dependencias

```bash
npm install
```

### 3. Arrancar el Sistema

```bash
npm run dev
```

El servidor estará disponible en: **http://127.0.0.1:3000**

### 4. (Opcional) Instalar Ollama para inferencia local

```bash
# Descargar Ollama: https://ollama.ai/
# Arrancar Ollama
ollama serve
```

### Variables de Entorno

| Variable | Default | Descripción |
|----------|---------|-------------|
| `PORT` | `3000` | Puerto del servidor principal |
| `HOST` | `127.0.0.1` | Dirección de bind |
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | URL de Ollama |
| `GEMINI_API_KEY` | — | API key de Gemini |
| `OPENROUTER_API_KEY` | — | API key de OpenRouter |
| `ACCESS_TOKEN` | — | Token de acceso para sandbox |
| `PROJECT_DIR` | `./.proyectos` | Directorio de proyectos |

---

## 🤖 Proveedores de IA Soportados

### 1. Ollama (Local)
```bash
# Requiere Ollama instalado y corriendo
curl -sN -X POST http://127.0.0.1:3000/api/ai/stream \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Hola","provider":"ollama","model":"qwen2.5:7b"}'
```

### 2. Gemini (Google)
```bash
# Requiere API key de Gemini
curl -sN -X POST http://127.0.0.1:3000/api/ai/stream \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Hola","provider":"gemini","model":"gemini-1.5-flash"}'
```

### 3. OpenRouter
```bash
# Requiere API key de OpenRouter
curl -sN -X POST http://127.0.0.1:3000/api/ai/stream \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Hola","provider":"openrouter","model":"openai/gpt-3.5-turbo"}'
```

### 4. Proveedores Personalizados
Cualquier endpoint compatible con OpenAI API o Antropic .

---

## 🧠 Memoria Híbrida (Opcional)

La capa de memoria permite a CerebróNico recordar y aprender entre sesiones.

### Activar Memoria Híbrida

```bash
# Windows
npm run memoria

# Linux/macOS
npm run memoria:linux
```

### Características de la Memoria
- **19 herramientas** integradas
- **Modo espejo** (sin dependencias externas)
- **Modo biomimético** (con Hindsight SDK)
- **Skills bajo demanda** (67 habilidades)
- **Exportación/Importación** de conocimiento

### Herramientas Disponibles
- `memory_estado` - Estado del sistema
- `memory_recall` - Búsqueda de recuerdos
- `memory_reflect` - Síntesis y reflexión
- `memory_guardar_aprendizaje` - Guardar lecciones
- `memory_ingest` - Ingesta de documentos
- `memory_exportar` - Exportar memoria
- Y muchas más...

---

### Creador local (:5102)
El creador de sitios usa el puerto :5102. Genera una base de proyecto; no inventa contenido empresarial, datos de identidad ni resultados de ejecucion. Requiere validar y personalizar los archivos generados.

## 🌐 Creador Web Integrado

### Activar el Creador Web

```bash
# Windows
npm run creador

# Linux/macOS
npm run creador:linux
```

### 27 Herramientas Disponibles

#### Creación
- `crear_sitio` - Sitios web modernos
- `crear_sitio_multipagina` - Multi-página con navegación
- `crear_pagina` - Páginas adicionales
- `crear_bloque` - Bloques específicos
- `crear_pwa` - Progressive Web Apps
- `crear_og_image` - Open Graph images

#### Auditoría
- `auditar_pagina` - Análisis completo
- `auditar_sitio` - Auditoría multi-página
- `auditar_contraste` - Contraste WCAG

#### Mejora
- `mejorar_pagina` - Correcciones automáticas
- `mejorar_hasta_estable` - Bucle de mejora

#### Componentes
- `componente_modo_oscuro` - Tema oscuro
- `componente_consentimiento` - Cookies GDPR
- `formulario_destino` - Formularios funcionales

#### Medición
- `preflight_rendimiento` - Análisis de rendimiento

#### Entrega
- `exportar_sitio_zip` - Paquete listo para producción
- `desplegar_carpeta` - Despliegue local
- `verificar_despliegue` - Verificación hash

---

## 🎬 Motor de Video y Audio (R21/R22)

CerebróNico trae un **motor de video y audio nativo**: 25 herramientas que el agente usa como cualquier otra (pack `video`, registrado en el `toolRegistry`), sin instalar plugins ni registrar nada. Integra R21 y R22, y ya viene aplicado.

**Regla de oro:** el audio manda, la pista es la dueña del tiempo, y nada se declara verificado sin `ffprobe`.

### Las 25 herramientas

| Familia | Herramientas |
|---|---|
| Estado y guion | `motor_estado` · `video_guion_validar` |
| Pista (edición) | `video_pista_crear` · `video_pista_ver` · `video_pista_listar` · `video_pista_ajustar` · `video_pista_borrar` |
| Audio | `audio_marcas` · `audio_medir` · `audio_procesar` · `audio_extraer` |
| Voz e imagen | `voz_sintetizar` · `voces_listar` · `imagen_obtener` |
| Render y entrega | `video_render` · `video_verificar` · `video_preview` · `video_adaptar` · `video_recortar` · `video_gif` · `subtitulos_transformar` |

### Qué sabe hacer

- **Pista editable sin regenerar el guion**: `video_pista_ajustar` con 12 operaciones (mover, quitar, reordenar, insertar escena, recortar silencio, pausas, snap a marcas, cambiar fps…) e historial.
- **Transiciones que solo se pagan con silencio**: un fundido que comería voz no se aplica, y la herramienta dice por qué.
- **Música con ducking, sfx en el instante exacto, marca de agua, fades, color, viñeta.**
- **Reencuadre verificado**: 16:9 → 9:16 (recorte, barras o fondo desenfocado), 1:1, con verificación posterior.
- **Medición real**: LUFS / true peak / veredicto, tono, velocidad, EQ, compresor, radio.
- **Caché idempotente**: misma pista + mismas opciones no vuelve a gastar CPU.
- La pista se **reajusta sola a la duración medida del wav** antes de renderizar.

### Ciclo que usa el agente

`motor_estado` → `video_guion_validar` → `video_pista_crear` → `audio_marcas` → `video_pista_ajustar` → `video_render` (calidad **proxy**) → `video_preview` (hoja de contacto) → ajustes → `video_render` **final** → `video_verificar` → `video_adaptar` si el destino es vertical.

### Requisitos

- **ffmpeg y ffprobe en el PATH** (transiciones `xfade`: ffmpeg ≥ 6)
- **Node 22**
- Voces SAPI: Windows · Gemini TTS: `GEMINI_API_KEY`

### Pruebas

```bat
PROBAR-R22.cmd                 (342 comprobaciones = 265 motor + 77 cableado nativo)
PROBAR-PLANTILLAS-VIDEO.cmd    (10 plantillas de transición y efectos)
npx tsx tests/videoNativo.test.ts
```

### Límites declarados

- El render usa `spawnSync`: **mientras ffmpeg trabaja, el proceso de Node queda ocupado**. Para renders largos, lanzarlos cuando no estás usando otra pestaña.
- No hay detección automática de BPM: la grilla de golpes se declara con `bpm`.
- `video_adaptar` verifica resolución y duración; el encuadre lo juzga la hoja de contacto (`video_preview`).
- Las transiciones se probaron con `fade`; los otros nombres de `xfade` validan contra la lista, no se renderizaron uno por uno.
- **ffprobe tiene que ser moderno (5+)**: con un `ffprobe` 4.x la duración de un GIF se informa `N/A` y `video_gif` cae al valor esperado en vez de medirlo (en la prueba de render: 27/28, ese único punto). Con la versión emparejada a `ffmpeg` 6/7 mide bien.
- Probado en Linux con ffmpeg 7.0.2 y Node 22; Windows/PowerShell con las 21 herramientas y SAPI real queda para validar en la máquina del usuario.

### Documentación de video

- [`docs/R22-MOTOR-VIDEO-AGENTICO.md`](docs/R22-MOTOR-VIDEO-AGENTICO.md) - El taller de 21 herramientas
- [`docs/R22-INTEGRACION-NATIVA.md`](docs/R22-INTEGRACION-NATIVA.md) - Cableado nativo en el motor
- [`docs/R21-MOTOR-VIDEO-AGENTICO.md`](docs/R21-MOTOR-VIDEO-AGENTICO.md) - La base R21
- [`manual-motor/MANUAL-VIDEO-TRANSICIONES-Y-EFECTOS.md`](manual-motor/MANUAL-VIDEO-TRANSICIONES-Y-EFECTOS.md) - Transiciones y efectos con plantillas
- [`manual-motor/plantillas-video/LEEME.txt`](manual-motor/plantillas-video/LEEME.txt) - Las 10 plantillas
- [`LEEME-COMPLETO-R22.md`](LEEME-COMPLETO-R22.md) - El paquete R22 explicado

---

## 🛡️ Autonomía del Sistema

CerebróNico está diseñado para funcionar con mínima intervención humana , das una orden encolas tareas y/o creas un plan para el agente.

### 1. Autodiagnóstico de Puertos
```bash
python autonomia.py puertos [--matar]
```

### 2. Gestor de Dependencias Python
```bash
python autonomia.py deps [--auto]
```

### 3. Watchdog Externo
```bash
npm run vigilar
```

### Características de Autonomía
- **Detección automática** de puertos ocupados
- **Reinicio inteligente** de servicios caídos
- **Instalación automática** de dependencias
- **Bloqueo de reinicios** sobre código roto
- **Logging detallado** de todas las acciones

---

## 🧪 Tests y Verificación

### Tests End-to-End
```bash
# Ejecutar todos los tests
python3 tests/comprehensive_e2e_test.py
```

### Validación del Sistema
```bash
# Validar todo el proyecto
npm run validar
```

### Tests Disponibles
- **8 tests** completos
- **4 proveedores** de IA
- **3 métodos** de verificación
- **Tests de regresión** para bugs conocidos

---

## 📚 Documentación

### Documentación Principal
- [`CHANGELOG.md`](CHANGELOG.md) - Historial de cambios
- [`HOJA_DE_RUTA_PERFECCION.md`](HOJA_DE_RUTA_PERFECCION.md) - Hoja de ruta
- [`manual-motor/manual-completo.md`](manual-motor/manual-completo.md) - Manual del motor
- [`SKILLS.md`](SKILLS.md) - Habilidades disponibles

### Documentación Técnica
- [`SUPERFICIE_RUTAS.md`](SUPERFICIE_RUTAS.md) - API del servidor
- [`documentacion/audits/AUDITS_MAESTRO.md`](documentacion/audits/AUDITS_MAESTRO.md) - Auditorías
- [`documentacion/ANALISIS_BUNDLE_TOP_REPOS_v1.17.0.md`](documentacion/ANALISIS_BUNDLE_TOP_REPOS_v1.17.0.md) - Análisis ecosistema

### Guías Rápidas
- [`LEEME-PRIMERO.txt`](LEEME-PRIMERO.txt) - Arranque rápido
- [`ACTIVAR-SKILLS-OAUTH.md`](ACTIVAR-SKILLS-OAUTH.md) - Skills OAuth
- [`CEREBRONICO-GITHUB.md`](documentacion/referencia-app/CEREBRONICO-GITHUB.md) - Guía GitHub

---

## 🏆 Reconocimientos

CerebróNico no sería posible sin las herramientas gratuitas de nube.

> Reconocimiento especial a los desarrolladores de estas plataformas que han democratizado el acceso a la IA avanzada.

---

## 🤝 Contribuir

### Cómo Contribuir
1. Fork del proyecto
2. Crear rama de feature (`git checkout -b feature/AmazingFeature`)
3. Commit de cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abrir un Pull Request

### Normas de Contribución
- Código limpio y documentado
- Tests para nuevas funcionalidades
- Actualización de documentación
- Respeto al código existente

---

## 📄 Licencia

**Autor y propietario:** Mario Nicolas Quintero Marin  
**Copyright © 2026 Mario Nicolas Quintero Marin.**  
**Todos los derechos reservados.**

Este software es propiedad intelectual de Mario Nicolas Quintero Marin. Queda prohibida cualquier reproducción, distribución o modificación sin autorización expresa por escrito del autor.

---

## 📞 Contacto

**Mario Nicolas Quintero Marin**  
[Perfil GitHub](https://github.com/quintero-CN)  
[Email](mailto:marionicolasquintero@gmail.com)  

---

<div align="center">
  
![CerebróNico](https://raw.githubusercontent.com/quintero-CN/Cerebr-Nico-1.0.50/main/web-cerebronico-v1.97.3/assets/logo.png)
  
**CerebróNico - Donde la IA se encuentra con la ingeniería práctica**
  
</div>
