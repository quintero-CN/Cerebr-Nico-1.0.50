/** Puente mínimo con el cerebro (5103) y su carpeta. Sin estado propio. */
export interface EstadoCerebroDb { ruta: string; existe: boolean; archivos: number; bytes: number; motor: { url: string; vivo: boolean; sincronizado: boolean } }

export async function estadoCerebroDb(): Promise<EstadoCerebroDb> {
  const r = await fetch("/api/cerebro-db/estado");
  const d = await r.json().catch(() => ({}));
  if (!r.ok || typeof d?.ruta !== "string") throw new Error(d?.error || "No se pudo leer la carpeta del cerebro.");
  return d;
}

export async function abrirCerebroDb(): Promise<EstadoCerebroDb> {
  const r = await fetch("/api/cerebro-db/abrir", { method: "POST" });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d?.ok || !d.estado || typeof d.estado.ruta !== "string") throw new Error(d?.error || "No se pudo abrir la carpeta del cerebro.");
  return d.estado;
}
