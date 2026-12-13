import React, { useMemo, useState } from 'react';
import type { ChatMessage, AgentAction, AgentTask } from '../types';
import { bloquesDelHilo, buscarMensajes, estadoAccion, estadoTarea, type BloqueDelHilo } from '../engine/mesaConversacion';

export type VistaMesa = 'hilo' | 'bloques' | 'actividad';
export interface MesaConversacionProps {
  vista: VistaMesa;
  messages: ChatMessage[];
  acciones: AgentAction[];
  tareas: AgentTask[];
  isStreaming: boolean;
  onVista: (v: VistaMesa) => void;
  onCerrar: () => void;
  onAbrirArchivo?: (nombre: string) => void;
  onAplicarMensaje?: (mensajeId: string) => void;
  onIrMensaje: (id: string) => void;
}

/** Consulta por defecto; la aplicación al editor requiere una acción explícita del usuario. */
export const MesaConversacion: React.FC<MesaConversacionProps> = ({ vista, messages, acciones, tareas, isStreaming, onVista, onCerrar, onIrMensaje, onAbrirArchivo, onAplicarMensaje }) => {
  const [consulta, setConsulta] = useState('');
  const [cantidad, setCantidad] = useState(40);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const encontrados = useMemo(() => buscarMensajes(messages, consulta), [messages, consulta]);
  const bloques = useMemo(() => bloquesDelHilo(messages), [messages]);
  const elegido = bloques.find(b => b.id === seleccion);
  const copiar = async (bloque: BloqueDelHilo) => {
    try { await navigator.clipboard.writeText(bloque.contenido); setAviso('Bloque copiado'); }
    catch { setAviso('No se pudo copiar. Puedes seleccionar el texto de la vista previa.'); }
  };
  const descargar = (bloque: BloqueDelHilo) => {
    const url = URL.createObjectURL(new Blob([bloque.contenido], { type: 'text/plain;charset=utf-8' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = (bloque.nombre.split(/[\\/]/).pop() || 'bloque').replace(/[^\w.\- áéíóúñ]/gi, '_') + '.txt';
    enlace.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setAviso('Copia de texto descargada; no se aplicó al proyecto');
  };

  return <aside className="cn-mesa" aria-label="MESA DE TRABAJO" onKeyDown={e => {
    if (e.key === 'Escape') { e.stopPropagation(); onCerrar(); }
  }}>
    <header className="cn-mesa-header">
      <div><strong>MESA DE TRABAJO</strong><span>Consulta el hilo sin pedir otra inferencia</span></div>
      <button type="button" onClick={onCerrar} aria-label="Cerrar MESA DE TRABAJO">×</button>
    </header>
    <nav className="cn-mesa-tabs" aria-label="Vistas de la conversación">
      {([['hilo', 'Hilo'], ['bloques', 'Bloques'], ['actividad', 'Actividad']] as const).map(([v, nombre]) =>
        <button key={v} type="button" aria-pressed={vista === v} onClick={() => { onVista(v); setAviso(''); }}>{nombre}</button>)}
    </nav>
    <div className="cn-mesa-body">
      {vista === 'hilo' && <>
        <label className="cn-mesa-label">Buscar dentro del chat
          <input type="search" value={consulta} placeholder="Texto, ruta o palabra…" onChange={e => { setConsulta(e.target.value); setCantidad(40); }} />
        </label>
        <p className="cn-mesa-note">{encontrados.length} mensajes · Selecciona uno para ir a su posición.</p>
        {encontrados.length === 0 && <p className="cn-mesa-empty">No hay mensajes que coincidan.</p>}
        {encontrados.slice(0, cantidad).map(m => <button type="button" className="cn-mesa-card" key={m.id} onClick={() => onIrMensaje(m.id)}>
          <span className="cn-mesa-kicker">{m.role === 'user' ? 'Tú' : 'Asistente'}{m.status === 'error' ? ' · error' : ''}</span>
          <span className="cn-mesa-preview">{m.content || '(Mensaje sin texto)'}</span>
        </button>)}
        {encontrados.length > cantidad && <button type="button" className="cn-mesa-more" onClick={() => setCantidad(c => c + 40)}>Mostrar 40 más ({encontrados.length - cantidad} pendientes)</button>}
      </>}
      {vista === 'bloques' && <>
        <p className="cn-mesa-note">{bloques.length} bloques de respuestas guardadas. Son contenido del chat: <strong>no prueba de archivos aplicados</strong>.</p>
        {isStreaming && <p className="cn-mesa-note">La respuesta en curso se indexará cuando quede registrada.</p>}
        {bloques.length === 0 && <p className="cn-mesa-empty">Todavía no hay bloques de código en este hilo.</p>}
        {bloques.map(b => <button className="cn-mesa-card" key={b.id} type="button" aria-pressed={seleccion === b.id} onClick={() => { setSeleccion(b.id); setAviso(''); onAbrirArchivo?.(b.nombre); }}>
          <strong>{b.nombre}</strong><span className="cn-mesa-kicker">{b.lenguaje || 'Texto'} · {b.lineas} líneas · {b.completo ? 'Valla cerrada' : 'Valla sin cerrar'}</span>
        </button>)}
        {elegido && <section className="cn-mesa-code">
          <div className="cn-mesa-actions">{onAplicarMensaje && elegido.completo && <button type="button" disabled={isStreaming} onClick={() => onAplicarMensaje(elegido.mensajeId)}>Llevar archivos de este mensaje al editor</button>}{onAbrirArchivo && <button type="button" onClick={() => onAbrirArchivo(elegido.nombre)}>Abrir archivo en editor</button>}<button type="button" onClick={() => copiar(elegido)}>Copiar bloque</button><button type="button" onClick={() => descargar(elegido)}>Descargar texto</button><button type="button" onClick={() => onIrMensaje(elegido.mensajeId)}>Ir al mensaje</button></div>
          <pre><code>{elegido.contenido}</code></pre>
        </section>}
      </>}
      {vista === 'actividad' && <>
        <p className="cn-mesa-note">Estados que ya registró la IDE. No se deducen del texto del modelo.</p>
        <h3>Plan · {tareas.length} tareas</h3>
        <p className="cn-mesa-resumen"><span className="cn-mesa-ok">✓ {tareas.filter((t: AgentTask)=>t.status==='completed').length} completadas</span> · {tareas.filter((t: AgentTask)=>t.status==='in_progress').length} en curso · {tareas.filter((t: AgentTask)=>t.status==='pending').length} pendientes · <span className="cn-mesa-error">{tareas.filter((t: AgentTask)=>t.status==='failed').length} bloqueadas</span></p>
        {tareas.length === 0 && <p className="cn-mesa-empty">Sin tareas registradas.</p>}
        {tareas.map(t => <div key={t.id} className={`cn-mesa-card cn-mesa-tarea cn-mesa-estado-${t.status}`}>
          <span className="cn-mesa-distintivo" aria-hidden="true">{t.status==='completed'?'✓':t.status==='failed'?'✕':t.status==='in_progress'?'◉':'○'}</span>
          <div><span className="cn-mesa-kicker">{estadoTarea(t)}</span><span className="cn-mesa-descripcion">{t.description}</span></div>
        </div>)}
        <h3>Herramientas · {acciones.length} acciones</h3>
        {acciones.length === 0 && <p className="cn-mesa-empty">Sin acciones registradas.</p>}
        {acciones.slice(-80).reverse().map((a, i) => <div className={`cn-mesa-card cn-mesa-accion ${a.ok?'cn-mesa-estado-correcta':'cn-mesa-estado-failed'}`} key={`${a.ts || 0}:${i}`}>
          <span className={`cn-mesa-kicker ${a.ok ? 'cn-mesa-ok' : 'cn-mesa-error'}`}>{a.ok ? '✓' : '✕'} {a.tool} · {estadoAccion(a)}</span><span>{a.detail}</span>
          {!a.ok && a.motivo && <span className="cn-mesa-error">{a.motivo}</span>}
        </div>)}
        {acciones.length > 80 && <p className="cn-mesa-note">Se muestran las últimas 80 acciones; el registro original no se modifica.</p>}
      </>}
    </div>
    {aviso && <div className="cn-mesa-feedback" role="status">{aviso}</div>}
  </aside>;
};
