/** PC 1.0.50: one active identity per task, separate and lossless revision history. */
import type { TareaPlan } from '../src/engine/bucleAutonomo';
export type AccionPlan = { tool: string; detail: string; ok: boolean; cuando: number; taskId?: string };
export type RevisionArchivada = {
  revision: number; cuando: number; motivo: 'revision' | 'sustitucion' | 'migracion';
  sustituidaPor: string; tarea: TareaPlan; acciones: AccionPlan[];
};
export type PlanRevisable = {
  tareas: TareaPlan[]; acciones: AccionPlan[]; revision: number; cambios: string[];
  historial?: RevisionArchivada[];
};
const idTarea = (t: any, i: number) => String(t?.id ?? t?.task_id ?? `t${i + 1}`).trim();
const descripcion = (t: any) => String(t?.description ?? t?.titulo ?? '').trim();
function firmaTarea(t: any): string {
  const ordenar = (v: any): any => Array.isArray(v) ? v.map(ordenar)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, ordenar(v[k])])) : v;
  const { status, reemplaza, task_id, titulo, ...resto } = t;
  return JSON.stringify(ordenar({ ...resto, description: descripcion(t).replace(/\s+/g, ' ') }));
}
export function validarRevisionPlan(hoja: PlanRevisable, tasks: any): string | null {
  if (!Array.isArray(tasks) || !tasks.length || tasks.length > 100) return 'set_plan necesita 1..100 tareas concretas';
  const ids = new Set<string>();
  for (const [i, t] of tasks.entries()) {
    if (!t || typeof t !== 'object' || Array.isArray(t)) return 'Cada tarea debe ser un objeto';
    const id = idTarea(t, i);
    if (!id || ids.has(id) || !descripcion(t)) return 'Plan inválido: IDs duplicados o descripción vacía';
    ids.add(id);
  }
  const sustituidas = new Set<string>();
  for (const [i, t] of tasks.entries()) {
    if (t.reemplaza === undefined) continue;
    if (!Array.isArray(t.reemplaza) || t.reemplaza.some((id: any) => typeof id !== 'string' || !id.trim())) return 'reemplaza debe ser una lista de IDs existentes';
    for (const id of t.reemplaza) {
      if (ids.has(id) || id === idTarea(t, i) || sustituidas.has(id) || !hoja.tareas.some(a => a.id === id)) return 'Sustitución ambigua: la tarea debe existir, sustituirse una sola vez y no aparecer también en el plan nuevo';
      sustituidas.add(id);
    }
  }
  return null;
}
function archivar(hoja: PlanRevisable, tarea: TareaPlan, sustituidaPor: string, motivo: RevisionArchivada['motivo']): void {
  const acciones = hoja.acciones.filter(a => a.taskId === tarea.id);
  (hoja.historial ??= []).push({ revision: hoja.revision + 1, cuando: Date.now(), motivo,
    sustituidaPor, tarea: structuredClone(tarea), acciones: structuredClone(acciones) });
  // Evidence belongs to the archived version, not to a changed active requirement.
  hoja.acciones = hoja.acciones.filter(a => a.taskId !== tarea.id);
}
/** Only legacy duplicates with an explicit recorded lineage can leave the active plan. */
export function migrarRevisionesLegadas(hoja: PlanRevisable): number {
  hoja.historial ??= [];
  let migradas = 0;
  for (const cambio of [...hoja.cambios]) {
    const m = /^Revisada ([^:]+): .*; anterior conservada como (.+)$/.exec(cambio);
    if (!m) continue;
    const actual = hoja.tareas.find(t => t.id === m[1]);
    const anterior = hoja.tareas.find(t => t.id === m[2]);
    if (!actual || !anterior || actual.id === anterior.id) continue;
    archivar(hoja, anterior, actual.id, 'migracion');
    hoja.tareas = hoja.tareas.filter(t => t.id !== anterior.id);
    hoja.cambios.push(`Migración: ${anterior.id} archivada como revisión de ${actual.id}; no completada ni borrada`);
    migradas++;
  }
  return migradas;
}
export function reestructurarPlan(hoja: PlanRevisable, tasks: any[]): void {
  const error = validarRevisionPlan(hoja, tasks);
  if (error) throw new Error(error);
  hoja.historial ??= [];
  const anteriores = [...hoja.tareas];
  const sustituciones = new Map<string, string>();
  const nuevos: TareaPlan[] = tasks.map((t, i) => {
    const { reemplaza, status, task_id, titulo, ...resto } = t;
    const id = idTarea(t, i);
    for (const vieja of reemplaza ?? []) sustituciones.set(vieja, id);
    return { ...resto, id, description: descripcion(t), status: 'pending' };
  });
  for (const anterior of anteriores) {
    const sustituta = sustituciones.get(anterior.id);
    if (sustituta) { archivar(hoja, anterior, sustituta, 'sustitucion'); continue; }
    const actual = nuevos.find(t => t.id === anterior.id);
    if (!actual) { nuevos.push({ ...anterior }); continue; } // Omission is NOT cancellation.
    if (firmaTarea(actual) === firmaTarea(anterior)) { actual.status = anterior.status; continue; }
    archivar(hoja, anterior, actual.id, 'revision');
    hoja.cambios.push(`Revisión de ${actual.id}: anterior archivada; requisito actualizado pendiente de evidencia nueva`);
  }
  hoja.tareas = nuevos;
  hoja.revision++;
  hoja.cambios.push(`Plan revisión ${hoja.revision}: ${nuevos.length} tareas activas; historial separado y omitidas conservadas`);
}
