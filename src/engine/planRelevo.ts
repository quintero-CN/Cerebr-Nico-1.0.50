/** La identidad pertenece al plan, no al proveedor. Sin red ni secretos. */
import type { Plan, Tarea } from "./taskPlanner";
export function revisionRelevo(plan: Plan): number {
  return Math.max(1, ...plan.tareas.map(t => Number(t.datos?._revisionRelevo) || 1));
}
export function hojaParaMotor(plan: Plan, tarea: Tarea): string {
  return JSON.stringify({ protocolo: "plan-unico/1", planId: plan.id, revision: revisionRelevo(plan),
    objetivo: plan.objetivo, tareaActual: tarea.id,
    regla: "Continuar este plan. No repetir pasos hechos ni pendientes de validación. Una respuesta no acredita una ejecución.",
    pasos: plan.tareas.map(t => ({id:t.id, titulo:t.titulo, tipo:t.tipo || "modelo", estado:t.estado,
      dependeDe:t.dependeDe, resultado:t.resultado, error:t.error, motivo:t.motivoEspera})) });
}
/** Se llama con el runner detenido. No cambia estados, IDs, resultados ni dependencias. */
export function aplicarRelevo(plan: Plan, conexion: {provider:string; modelo:string; id:string}, revisionEsperada: number): number {
  const actual = revisionRelevo(plan);
  if (actual !== revisionEsperada) throw new Error("La revisión del plan cambió; recargá antes de cambiar el motor.");
  if (plan.tareas.some(t => t.estado === "en_curso")) throw new Error("Todavía hay tareas en curso; no se admite un relevo concurrente.");
  for (const t of plan.tareas) {
    t.datos = {...t.datos, _revisionRelevo: actual + 1};
    if ((t.tipo || "modelo") === "modelo" && !["hecha", "pendiente_validacion", "descartada"].includes(t.estado)) {
      t.datos._conexionPlan = conexion; t.datos.modelo = conexion.modelo;
      t.claveCircuito = `plan:${plan.id}:${conexion.provider}:${conexion.modelo}`;
    }
  }
  plan.log = [...(plan.log || []), `[plan ${plan.id}] RELEVO ${actual} → ${actual + 1} · ${conexion.provider} · ${conexion.modelo} · mismos pasos y evidencia`];
  return actual + 1;
}
