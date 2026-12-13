/** Verde significa residencia medida en el mismo Ollama, nunca selección o inferencia. */
export interface MuestraResidencia {
  vivo: boolean;
  muestreadoEn?: number;
  fuenteUrl?: string;
  error?: string;
  modelos: { model: string; expirado: boolean; until?: string }[];
}
export const RESIDENCIA_VIGENCIA_MS = 15_000;
function motor(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname === 'localhost' ? '127.0.0.1' : u.hostname;
    return `${u.protocol}//${host}:${u.port || (u.protocol === 'https:' ? '443' : '80')}${u.pathname.replace(/\/(?:api(?:\/chat)?)?\/?$/, '')}`;
  } catch { return ''; }
}
function identidad(nombre: string): string {
  const n = nombre.trim();
  return n && !n.slice(n.lastIndexOf('/') + 1).includes(':') ? `${n}:latest` : n;
}
export function modeloResidente(nombre: string, proveedor: string, muestra: MuestraResidencia | null | undefined, ahora: number, url: string): boolean {
  if (proveedor !== 'ollama' || !nombre.trim() || !muestra?.vivo || muestra.error) return false;
  const edad = ahora - (muestra.muestreadoEn ?? NaN);
  if (!Number.isFinite(edad) || edad < 0 || edad > RESIDENCIA_VIGENCIA_MS) return false;
  if (!motor(url) || motor(url) !== motor(muestra.fuenteUrl || '')) return false;
  return muestra.modelos.some(m => {
    const vencimiento = Date.parse(m.until || '');
    return identidad(m.model) === identidad(nombre) && !m.expirado && (!Number.isFinite(vencimiento) || vencimiento > ahora);
  });
}
