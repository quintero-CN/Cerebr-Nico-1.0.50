/** Stable native tool arguments: distinct commands/paths must never collide. */
export function firmaArgsOllama(args: unknown): string {
  const ordenar = (v: any): any => {
    if (Array.isArray(v)) return v.map(ordenar);
    if (v !== null && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, ordenar(v[k])]));
    return v;
  };
  return JSON.stringify(ordenar(args)) || '{}';
}
