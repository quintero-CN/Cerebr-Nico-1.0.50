// ============================================================================
// v1.0.49 · PALETA DE COMANDOS (Ctrl+Shift+P)
// ----------------------------------------------------------------------------
// Mejora de interfaz portada del harness de escritorio (MIT, © 2026 DeepSeek):
// una sola caja para encontrar CUALQUIER acción por su nombre, su alias o su
// atajo, con la lista agrupada y navegable con el teclado.
//
// Criterio propio y comprobable: `src/engine/paletaComandos.ts` (+ su suite).
// Este archivo solo pinta y traduce teclas; no conoce el motor ni la red.
//
// Decisiones de seguridad visual:
//  · No usa `dangerouslySetInnerHTML`: los títulos son datos, no plantillas.
//  · Escape cierra; el foco vuelve al elemento que abrió la paleta.
//  · Se detiene la propagación de las teclas de navegación para no mover el
//    cursor del chat mientras se elige un comando.
//  · Si el comando está deshabilitado se ve, se explica y no se puede ejecutar.
// ============================================================================

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  filtrarComandos,
  moverSeleccion,
  partirAtajo,
  type ComandoPaleta,
} from "../engine/paletaComandos";

export interface PaletaComandosProps {
  abierta: boolean;
  comandos: readonly ComandoPaleta[];
  /** ids que existen pero ahora mismo no se pueden ejecutar (con su motivo). */
  deshabilitados?: Record<string, string>;
  onCerrar: () => void;
  onEjecutar: (id: string) => void;
}

const Teclas: React.FC<{ atajo?: string }> = ({ atajo }) => {
  const partes = partirAtajo(atajo);
  if (!partes.length) return null;
  return (
    <span className="cn-paleta-teclas" aria-hidden="true">
      {partes.map((t, i) => (
        <kbd key={`${t}-${i}`} className="cn-paleta-tecla">
          {t}
        </kbd>
      ))}
    </span>
  );
};

export const PaletaComandos: React.FC<PaletaComandosProps> = ({
  abierta,
  comandos,
  deshabilitados = {},
  onCerrar,
  onEjecutar,
}) => {
  const [consulta, setConsulta] = useState("");
  const [seleccion, setSeleccion] = useState(0);
  const entradaRef = useRef<HTMLInputElement>(null);
  const anteriorRef = useRef<HTMLElement | null>(null);

  const visibles = useMemo(() => filtrarComandos(comandos, consulta), [comandos, consulta]);

  useEffect(() => {
    if (!abierta) return;
    anteriorRef.current = (document.activeElement as HTMLElement) || null;
    setConsulta("");
    setSeleccion(0);
    const id = window.setTimeout(() => entradaRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(id);
      const previo = anteriorRef.current;
      if (previo && typeof previo.focus === "function") previo.focus();
    };
  }, [abierta]);

  useEffect(() => {
    setSeleccion(0);
  }, [consulta]);

  if (!abierta) return null;

  const ejecutar = (id: string) => {
    if (deshabilitados[id]) return;
    onCerrar();
    onEjecutar(id);
  };

  const alTeclear = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onCerrar();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      setSeleccion((s) => moverSeleccion(s, 1, visibles.length));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      setSeleccion((s) => moverSeleccion(s, -1, visibles.length));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      const elegido = visibles[seleccion] || visibles[0];
      if (elegido) ejecutar(elegido.id);
    }
  };

  const grupos: { grupo: string; items: ComandoPaleta[]; desde: number }[] = [];
  visibles.forEach((c, i) => {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.grupo === c.grupo) ultimo.items.push(c);
    else grupos.push({ grupo: c.grupo, items: [c], desde: i });
  });

  return (
    <div
      className="cn-paleta-fondo"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <div className="cn-paleta" role="dialog" aria-modal="true" aria-label="Paleta de comandos">
        <div className="cn-paleta-cabecera">
          <span className="cn-paleta-lupa" aria-hidden="true">⌕</span>
          <input
            ref={entradaRef}
            className="cn-paleta-entrada"
            type="text"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            onKeyDown={alTeclear}
            placeholder="Buscar un comando por nombre o atajo…"
            aria-label="Buscar comando"
            aria-controls="cn-paleta-lista"
            aria-activedescendant={visibles[seleccion] ? `cn-paleta-${visibles[seleccion].id}` : undefined}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="cn-paleta-tecla">Esc</kbd>
        </div>

        <div className="cn-paleta-lista" id="cn-paleta-lista" role="listbox" aria-label="Comandos">
          {visibles.length === 0 && (
            <div className="cn-paleta-vacio">
              Ningún comando coincide con «{consulta}». Prueba con otra palabra o revisa el atajo.
            </div>
          )}

          {grupos.map((g) => (
            <div key={g.grupo} className="cn-paleta-grupo">
              <div className="cn-paleta-grupo-titulo">{g.grupo}</div>
              {g.items.map((c) => {
                const i = visibles.indexOf(c);
                const activo = i === seleccion;
                const motivo = deshabilitados[c.id];
                return (
                  <button
                    key={c.id}
                    id={`cn-paleta-${c.id}`}
                    type="button"
                    role="option"
                    aria-selected={activo}
                    aria-disabled={Boolean(motivo)}
                    className={`cn-paleta-fila${activo ? " cn-paleta-fila--activa" : ""}${
                      motivo ? " cn-paleta-fila--apagada" : ""
                    }`}
                    onMouseEnter={() => setSeleccion(i)}
                    onClick={() => ejecutar(c.id)}
                    title={motivo || c.detalle || c.titulo}
                  >
                    <span className="cn-paleta-texto">
                      <span className="cn-paleta-titulo">{c.titulo}</span>
                      {(motivo || c.detalle) && (
                        <span className="cn-paleta-detalle">{motivo || c.detalle}</span>
                      )}
                    </span>
                    <Teclas atajo={c.atajo} />
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="cn-paleta-pie">
          <span>↑↓ elegir</span>
          <span>Enter ejecutar</span>
          <span>Esc cerrar</span>
          <span className="cn-paleta-cuenta">
            {visibles.length} de {comandos.length}
          </span>
        </div>
      </div>
    </div>
  );
};
