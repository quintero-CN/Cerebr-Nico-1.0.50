/** Un permiso de inferencia. No interrumpe herramientas ni mata procesos. */
export type PrioridadLocal = 'chat' | 'agente' | 'fondo';
const orden = { chat: 0, agente: 1, fondo: 2 };
type Entrada = { id: number; hilo: string; prioridad: PrioridadLocal; signal?: AbortSignal; iniciar: () => void; rechazar: (e: unknown) => void; limpiar: () => void };
export class ColaLocal {
  private secuencia = 0;
  private activa: Entrada | null = null;
  private pendientes: Entrada[] = [];
  estado() { return { activa: this.activa ? { id: this.activa.id, hilo: this.activa.hilo, prioridad: this.activa.prioridad } : null, pendientes: this.pendientes.map(e => ({ id: e.id, hilo: e.hilo, prioridad: e.prioridad })) }; }
  ejecutar<T>(prioridad: PrioridadLocal, hilo: string, signal: AbortSignal | undefined, trabajo: () => Promise<T> | T): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (signal?.aborted) { reject(signal.reason || new Error('Tarea cancelada')); return; }
      let entrada: Entrada;
      const abortar = () => {
        const i = this.pendientes.indexOf(entrada);
        if (i >= 0) { this.pendientes.splice(i, 1); entrada.limpiar(); reject(signal?.reason || new Error('Tarea cancelada en cola')); this.avanzar(); }
        // Activa: el trabajo libera el permiso al salir, NO al recibir abort.
      };
      entrada = { id: ++this.secuencia, hilo, prioridad, signal, rechazar: reject,
        limpiar: () => signal?.removeEventListener('abort', abortar),
        iniciar: () => {
          const acabar = () => { entrada.limpiar(); this.activa = null; this.avanzar(); };
          try { Promise.resolve(trabajo()).then(v => { acabar(); resolve(v); }, e => { acabar(); reject(e); }); }
          catch (e) { acabar(); reject(e); }
        } };
      signal?.addEventListener('abort', abortar, { once: true });
      this.pendientes.push(entrada); this.avanzar();
    });
  }
  private avanzar() {
    if (this.activa) return;
    this.pendientes.sort((a,b) => orden[a.prioridad] - orden[b.prioridad] || a.id-b.id);
    const e = this.pendientes.shift(); if (!e) return;
    if (e.signal?.aborted) { e.limpiar(); e.rechazar(e.signal.reason); this.avanzar(); return; }
    this.activa = e; e.iniciar();
  }
}
export const colaInferenciaLocal = new ColaLocal();
// Los agentes heredados aún tienen plan/emisor globales: nunca solaparlos.
export const colaAgentesLocales = new ColaLocal();
