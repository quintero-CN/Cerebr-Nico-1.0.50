/** La ref es autoridad inmediata: no se espera a React para admitir/quitar mensajes. */
export function actualizarCola<T>(ref: {current:T[]}, value: T[] | ((prev:T[])=>T[])):T[] {
  const next=typeof value === "function" ? value(ref.current) : value;
  ref.current=next;return next;
}
