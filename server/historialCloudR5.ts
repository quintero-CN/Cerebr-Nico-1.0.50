/** Conserva el protocolo OpenAI-compat sin recortar mensajes ni resultados.
 * No transporta metadatos de interfaz; la validación del ciclo sigue activa.
 */
export function construirHistorialCloudR5(historial: any[]): any[] {
  return historial.map((mensaje) => {
    if (!mensaje || !["user", "assistant", "tool"].includes(mensaje.role)) {
      throw new Error("Historial cloud inválido: rol no admitido.");
    }
    const salida: any = { role: mensaje.role };
    for (const clave of ["content", "tool_calls", "tool_call_id", "name"]) {
      if (Object.prototype.hasOwnProperty.call(mensaje, clave)) {
        salida[clave] = structuredClone(mensaje[clave]);
      }
    }
    return salida;
  });
}
