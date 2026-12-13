import type { ChatMessage, WorkspaceFile } from "../types";

/** Extractivo y revisable: jamás convierte respuestas antiguas en hechos verificados. */
export function prepararResumenEnLimpio(hilo: ChatMessage[], proyecto?: { ruta?: string; archivos: WorkspaceFile[] }): string {
  const usuarios = hilo.filter(m => m.role === "user");
  const respuestas = hilo.filter(m => m.role === "assistant");
  return ["Continuación del mismo hilo. El proyecto permanece abierto; no iniciar otra obra.",
    "Borrador extractivo para revisar: conserva los pedidos completos y las últimas cuatro respuestas. Las respuestas anteriores quedan en el chat archivado, no se trasladan automáticamente. No implica que las tareas estén verificadas.",
    "\nPEDIDOS DEL USUARIO (orden original)",
    ...usuarios.map((m, i) => `${i + 1}. ${m.content}`),
    "\nRESPUESTAS RECIENTES (declaraciones del asistente, no comprobación independiente)",
    ...respuestas.slice(-4).map(m => m.content),
    ...hilo.filter(m => m.role === "system" && m.content.startsWith("[Resumen de historial compactado]")).map(m => m.content),
    "\nADJUNTOS DEL HILO (se conservan íntegros en la continuación)",
    ...hilo.flatMap(m => (m.attachments || []).map(a => `${a.name} · ${a.type} · ${a.size} bytes`)),
    ...(proyecto ? ["\nPROYECTO ABIERTO (inventario del editor; no certifica el estado del disco)",
      `Raíz: ${proyecto.ruta || "sin raíz confirmada"}`,
      ...proyecto.archivos.map(f => `${f.path} · ${f.isBinary ? "binario" : f.modified ? "buffer modificado" : "buffer del editor"}`),
      "Los archivos permanecen en el proyecto; el inventario no sustituye sus contenidos ni los adjunta automáticamente."] : []),
    "\nPENDIENTES / DECISIONES / QUÉ VALIDAR: revisa y completa aquí antes de trasladar.",
  ].join("\n\n");
}
export function mensajeDeContinuacion(hilo: ChatMessage[], resumen: string): ChatMessage {
  if (!resumen.trim()) throw new Error("El resumen no puede estar vacío.");
  const attachments = hilo.flatMap(m => m.attachments || []);
  return { id: "continuacion-" + Date.now(), role: "user", timestamp: Date.now(), status: "done",
    content: "[Resumen en limpio aprobado por el usuario]\n" + resumen.trim(),
    ...(attachments.length ? { attachments } : {}) };
}
