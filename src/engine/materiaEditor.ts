/**
 * materiaEditor.ts — QUÉ ES MESA DE TRABAJO Y QUÉ ES MOTOR (una sola lista)
 * =======================================================================
 * El editor es la mesa de trabajo. El cerebro del motor (su base, sus espejos,
 * sus leyes aprendidas y el árbol `cerebro/` que él mismo escribe) NO es obra
 * del usuario: si entra al explorador, el árbol del motor reaparece encima del
 * proyecto cada vez que se vacía o se re-siembra, y el usuario cree que borró
 * y no borró.
 *
 * Esta lista es la única verdad. La usan el árbol del servidor, el sync y la
 * restauración del editor. Un nombre nuevo de estado se agrega ACÁ, no en cada
 * puerta por separado (que es como se desincronizan).
 *
 * Lo que NO se excluye: cualquier carpeta del usuario, aunque se llame
 * `cerebro` en otro nivel. cerebro/ sólo se excluye en la RAÍZ; las
 * carpetas privadas (.cerebro-db, .cn-sync, etc.) se ocultan a cualquier nivel.
 */
export const DIRS_MOTOR = [".cerebro-db", ".cerebronico", ".cn-sync", ".cn-quirofano", ".proyectos", "cerebro"] as const;
export const DOCS_MOTOR = ["cerebro.md", "memoria.md", "cerebro_backend.md", "cerebro_frontend.md", "auditoria.jsonl"] as const;

const dirs = new Set<string>(DIRS_MOTOR);
const docs = new Set<string>(DOCS_MOTOR.map((d) => d.toLowerCase()));

/** ¿Esta ruta relativa pertenece al motor y no a la mesa de trabajo? */
export function esMateriaDelMotor(rel: string): boolean {
  const limpia = String(rel || "").replace(/\\/g, "/").replace(/^\.\//, "").trim();
  if (!limpia) return false;
  const partes: string[] = [];
  for (const p of limpia.split("/")) { if (!p || p === ".") continue; if (p === "..") { partes.pop(); continue; } partes.push(p); }
  if (partes.length === 0) return false;
  if (partes.some(p => p.startsWith(".") && dirs.has(p.toLowerCase()))) return true;
  if (dirs.has(partes[0].toLowerCase())) return true;
  return partes.length === 1 && docs.has(partes[0].toLowerCase());
}

/** Devuelve sólo lo que puede vivir en el editor, en el orden recibido. */
export function soloMateriaDelEditor(rutas: readonly string[]): string[] {
  return (rutas || []).filter((r) => !esMateriaDelMotor(r));
}
