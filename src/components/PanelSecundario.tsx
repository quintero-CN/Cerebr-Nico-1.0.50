import React, { useEffect, useRef } from "react";

/**
 * PanelSecundario.tsx — EL ÚNICO CAJÓN, EN SIETE SECCIONES ORDENADAS (v2.3)
 * ==========================================================================
 * Pedido de Mario: «dentro de opciones todo lo que quitaste y de forma ordenada»,
 * «los puertos en opciones motor», «dejar el botón [de superación] dentro de
 * opciones». El orden va de lo que se toca todos los días a lo que se toca una
 * vez: conversaciones, archivos, tareas, editor, motor, superación, interfaz.
 *
 * Nada se borró: cada botón que salió de la cabecera está en una de estas
 * secciones. Los hijos siguen MONTADOS al plegar el cajón — por eso se oculta con
 * `hidden` y no se desmonta: no se pierde el estado del editor ni de un formulario.
 */
export const SECCIONES_PANEL = [
  { id: "conversaciones", titulo: "Conversaciones", que: "el historial de chats guardados" },
  { id: "archivos", titulo: "Archivos", que: "el contexto que ve el modelo en este turno" },
  { id: "tareas", titulo: "Tareas", que: "la tarea en curso y el entregable" },
  { id: "editor", titulo: "Editor", que: "los archivos del proyecto que crea el modelo" },
  { id: "motor", titulo: "Motor", que: "modelo, temperatura, conexión y puertos" },
  { id: "superacion", titulo: "Superación", que: "lecciones aprendidas y resiliencia" },
  { id: "interfaz", titulo: "Interfaz", que: "la botonera general y el esqueleto de la app" },
] as const;
export type SeccionPanel = typeof SECCIONES_PANEL[number]["id"];

interface Props {
  abierto: boolean;
  seccion: SeccionPanel;
  onSeccion: (s: SeccionPanel) => void;
  onCerrar: () => void;
  onPaleta: () => void;
  onBuscarComando: () => void;
  historialRef: (e: HTMLDivElement | null) => void;
  contextoRef: (e: HTMLDivElement | null) => void;
  chatAjustesRef: (e: HTMLDivElement | null) => void;
  tareas?: React.ReactNode;
  editor?: React.ReactNode;
  motor?: React.ReactNode;
  interfaz?: React.ReactNode;
  /** v2.3 — el informe completo de superación se abre en su pestaña central. */
  onSuperacion?: () => void;
  onExtensions?: () => void;
  onCerebroDb?: () => void;
  cerebroDbRuta?: string;
  cerebroDbEstado?: string;
  cerebroDbError?: string;
  cerebroDbOcupado?: boolean;
}

/** Único drawer. Los hijos permanecen montados al plegar: no se pierde estado. */
export const PanelSecundario: React.FC<Props> = (p) => {
  const caja = useRef<HTMLElement>(null);
  const anterior = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!p.abierto) return;
    anterior.current = document.activeElement as HTMLElement | null;
    caja.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => { anterior.current?.focus?.(); };
  }, [p.abierto]);
  const teclado = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); p.onCerrar(); }
    if (e.key === "Tab") {
      const els = Array.from(caja.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, [tabindex="0"]') || []).filter(el => el.getClientRects().length);
      const primero = els[0], ultimo = els[els.length - 1];
      if (!primero) { e.preventDefault(); return; }
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    }
  };
  return <div className="cn-panel-fondo" hidden={!p.abierto} aria-hidden={!p.abierto} onMouseDown={e => { if (e.target === e.currentTarget) p.onCerrar(); }}>
    <aside id="cn-cajon" ref={caja} className={`cn-panel${p.seccion === "editor" ? " cn-panel-editor-amplio" : ""}`} role="dialog" aria-modal="true" aria-label={"Opciones"} onKeyDown={teclado}>
      <div className="cn-panel-cabecera"><strong>{'Opciones'}</strong><button type="button" onClick={p.onCerrar} aria-label={"Cerrar opciones"}>✕</button></div>
      <button type="button" className="cn-panel-paleta" onClick={p.onBuscarComando}>{'Buscar comando… '}<kbd>{'Ctrl ⇧ P'}</kbd></button>
      <nav className="cn-panel-tabs" aria-label={"Secciones de opciones"}>
        {SECCIONES_PANEL.map(s => <button type="button" key={s.id} title={s.que} aria-pressed={p.seccion === s.id} onClick={() => p.onSeccion(s.id)}>{s.titulo}</button>)}
      </nav>
      <section hidden={p.seccion !== "conversaciones"} className="cn-panel-contenido" aria-label={"Conversaciones"}><div ref={p.historialRef} className="cn-slot-historial" /></section>
      <section hidden={p.seccion !== "archivos"} className="cn-panel-contenido" aria-label={"Archivos y contexto"}><div ref={p.contextoRef} /></section>
      {/* v2.3 · TAREAS: la tarea en curso y el entregable. Los puertos ya no
          están acá — se mudaron a Motor, como pediste. */}
      <section hidden={p.seccion !== "tareas"} className="cn-panel-contenido" aria-label={"Tareas y entregable"}>{p.tareas}</section>
      <section hidden={p.seccion !== "editor"} className="cn-panel-contenido" aria-label={"Editor del proyecto"}>{p.editor}</section>
      <section hidden={p.seccion !== "motor"} className="cn-panel-contenido" aria-label={"Motor y puertos"}>{p.motor}
        {p.onCerebroDb && <div className="cn-superacion-tarjeta">
          <button type="button" className="cn-panel-paleta" disabled={p.cerebroDbOcupado} onClick={p.onCerebroDb}>{p.cerebroDbOcupado ? "Abriendo…" : "Cerebro DB · abrir carpeta"}</button>
          <p style={{ overflowWrap: "anywhere" }}>{p.cerebroDbRuta || "Carpeta predeterminada del cerebro"}</p>
          <p role="status">{p.cerebroDbEstado}</p>
          {p.cerebroDbError && <p role="alert">{p.cerebroDbError}</p>}
          <p>{'Base del motor, separada de la mesa de trabajo. No se carga en el editor.'}</p>
        </div>}
      </section>
      <section hidden={p.seccion !== "superacion"} className="cn-panel-contenido" aria-label={"Superación"}>
        <div className="cn-superacion-tarjeta">
          <strong>{'Autosuperación · activada'}</strong>
          <p>{'Las lecciones se pueden consultar aquí. No se incorporan automáticamente al contexto de la conversación.'}</p>
          {p.onSuperacion && <button type="button" onClick={p.onSuperacion}>{'Ver el informe completo (lecciones, tendencia y resiliencia)'}</button>}
        </div>
      </section>
      <section hidden={p.seccion !== "interfaz"} className="cn-panel-contenido" aria-label={"Interfaz"}>
        <button type="button" className="cn-panel-paleta" onClick={p.onPaleta}>{'Paleta de colores'}</button>
        <p>{'Fuente, tamaño y color del texto por sección.'}</p>
        <div ref={p.chatAjustesRef} />
        {p.onExtensions && <button type="button" className="cn-panel-paleta" onClick={p.onExtensions}>{'Extensiones · cambios en caliente'}</button>}
        {p.interfaz}
      </section>
    </aside>
  </div>;
};
