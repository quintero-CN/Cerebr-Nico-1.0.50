import type { WorkspaceFile } from '../types';
export function mismaRaizObra(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const clave = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '') || '/';
  return /^[A-Za-z]:/.test(a) && /^[A-Za-z]:/.test(b) ? clave(a).toLowerCase() === clave(b).toLowerCase() : clave(a) === clave(b);
}
/** Solo retira entradas previamente leídas en ESTA obra. Un buffer sucio nunca se borra. */
export function reconciliarDiscoEditor(prev: WorkspaceFile[], leidos: WorkspaceFile[], conocidos: Set<string>, completo: boolean) {
  const presentes = new Set(leidos.map(f => f.path));
  const retirados: string[] = [], conflictos: string[] = [];
  const map = new Map<string, WorkspaceFile>();
  for (const f of prev) {
    if (completo && conocidos.has(f.path) && !presentes.has(f.path)) {
      if (f.modified) conflictos.push(f.path); else { retirados.push(f.path); continue; }
    }
    map.set(f.path, f);
  }
  for (const f of leidos) {
    const anterior = map.get(f.path);
    if (anterior?.modified) { if (anterior.content !== f.content) conflictos.push(f.path); continue; }
    if (anterior && anterior.content === f.content) {
      if (anterior.diskHash !== f.diskHash) map.set(f.path, {...anterior, diskHash:f.diskHash});
      continue;
    }
    map.set(f.path, anterior ? { ...f, id: anterior.id } : f);
  }
  return { files: Array.from(map.values()), retirados, conflictos, conocidos: completo ? presentes : new Set([...conocidos, ...presentes]) };
}
