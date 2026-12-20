/** Controles declarados por el inventario. No deduce capacidades por nombre.
 * No cambia keep_alive, herramientas, mensajes, ni options.
 * Spark sin metadatos, modelos cloud y thinking obligatorio quedan sin forzar.
 */
const controles = {
  "maternion/spark-x2.5-heretic:4b": null,
  "huihui_ai/qwen3.5-abliterated:2b": [
    false,
    true
  ],
  "huihui_ai/qwen3.5-abliterated:0.8b": [
    false,
    true
  ],
  "cerebronico:qwen35-4b-ligero": [
    false,
    true
  ],
  "cerebronico:qwen35-4b-eficiente": [
    false,
    true
  ],
  "huihui_ai/qwen3.5-abliterated:4b": [
    false,
    true
  ],
  "bonsai-2:9b": [
    false,
    true
  ],
  "functiongemma:270m": [
    false
  ],
  "qwen3:1.7b": [
    false,
    true
  ],
  "qwen3.5:9b": [
    false,
    true
  ],
  "qwen2.5-coder:7b": null,
  "cerebronico:qwen35-4b-fast": [
    false,
    true
  ],
  "qwen3.5:4b": [
    false,
    true
  ],
  "cerebronico:1.7b-fast": null,
  "smollm2:1.7b": null,
  "cerebronico:1b-fast": [
    false
  ],
  "cerebronico:270m-fast": null,
  "cerebronico:lfm3omni-fast": null,
  "cerebronico:lfm3vl-fast": [
    true,
    false
  ],
  "cerebronico:qwen3vl-fast": [
    false,
    true
  ],
  "cerebronico:lfm25-fast": [
    true
  ],
  "gemma3:270m": null,
  "qwen3.5:2b": [
    false,
    true
  ],
  "lfm2.5-thinking:1.2b": [
    true
  ],
  "lfm3-omni:latest": null,
  "lfm3-vl:latest": [
    true,
    false
  ],
  "snowflake-arctic-embed:33m": null,
  "bonsai-2:4b": [
    false,
    true
  ],
  "gemma4:31b-cloud": [
    false,
    true
  ],
  "llama3.2:1b": [
    false
  ],
  "glm-ocr:latest": [
    false
  ],
  "qwen3-vl:2b": [
    false,
    true
  ],
  "nemesis:latest": null,
  "gpt-oss:120b-cloud": [
    "low",
    "medium",
    "high"
  ],
  "cerebronico-0.8b-qwen35-abliterado:latest": [
    false,
    true
  ],
  "cerebronico-2b-qwen35:latest": [
    false,
    true
  ],
  "cerebronico-4b-qwen35:latest": [
    false,
    true
  ],
  "cerebronico-9b-qwen35:latest": [
    false,
    true
  ],
  "cerebronico-4b-bonsai:latest": [
    false,
    true
  ],
  "cerebronico-9b-bonsai:latest": [
    false,
    true
  ],
  "cerebronico-4b-spark-heretic:latest": null,
  "cerebronico-7b-coder:latest": null,
  "cerebronico-1.2b-lfm25:latest": [
    true
  ],
  "cerebronico-2b-lfm3-vl:latest": [
    true,
    false
  ],
  "cerebronico-2b-lfm3-omni:latest": null,
  "cerebronico-270m-gemma:latest": null,
  "cerebronico-270m-function:latest": [
    false
  ],
  "cerebronico-ocr:latest": [
    false
  ]
};
export function controlPensamientoOllama(modelo, habilitado) {
  if (typeof modelo !== "string") return {};
  const clave = modelo.trim().toLowerCase();
  if (!clave || /(?:-cloud|:cloud|\bcloud\b)/i.test(clave)) return {};
  const valores = controles[clave] ?? controles[clave.includes(":") ? clave : clave + ":latest"];
  if (!Array.isArray(valores)) return {};
  if (habilitado === true) return valores.includes(true) ? { think: true } : {};
  // Apagar solo si hay un interruptor real true/false, no para no-thinking ni obligatorio.
  if (valores.includes(true) && valores.includes(false)) return { think: false };
  return {};
}
