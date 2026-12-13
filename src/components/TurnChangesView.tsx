import { useEffect, useState } from "react";

interface TurnDiff { file: string; kind: string; preview?: { before: string; after: string } }
interface TurnChanges { id: string; started: string; phase: string; incomplete: boolean; concurrent: boolean; tools: string[]; diff: TurnDiff[] }
interface Plan { archivo: string; tipo: string; permitido: boolean; motivo?: string }

/**
 * Cambios del turno + deshacer de UN archivo (P2).
 *
 * Regla de la casa: el botón no aparece antes de preguntar. Al pulsar «Deshacer»
 * se pide el PLAN al servidor (simulación, cero escritura); si el plan dice que no,
 * se muestra el motivo y NO hay segundo botón. Si dice que sí, aparece una
 * confirmación explícita y solo entonces se escribe. Nada pisa trabajo posterior:
 * el servidor exige que el archivo siga igual que como lo dejó el turno.
 */
export function TurnChangesView() {
  const [turns, setTurns] = useState<TurnChanges[]>([]);
  const [error, setError] = useState("");
  const [planes, setPlanes] = useState<Record<string, Plan>>({});
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState("");

  useEffect(() => {
    let stopped = false; let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const r = await fetch("/api/turns/changes");
        if (!r.ok) throw Error(`HTTP ${r.status}`);
        const d = await r.json();
        if (!stopped) { setTurns(d.turns || []); setError(""); }
      } catch (e) { if (!stopped) setError(String(e)); }
      finally { if (!stopped) timer = setTimeout(load, 4000); }
    };
    void load();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);

  const clave = (t: string, f: string) => t + "|" + f;

  const pedirPlan = async (turno: string, file: string) => {
    setOcupado(clave(turno, file)); setAviso(null);
    try {
      const r = await fetch(`/api/turns/${encodeURIComponent(turno)}/restore`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file, simulate: true }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d?.error || `HTTP ${r.status}`);
      setPlanes(p => ({ ...p, [clave(turno, file)]: d.plan }));
    } catch (e) { setAviso({ ok: false, texto: "No se pudo preparar la restauración: " + String(e) }); }
    finally { setOcupado(""); }
  };

  const ejecutar = async (turno: string, file: string) => {
    setOcupado(clave(turno, file));
    try {
      const r = await fetch(`/api/turns/${encodeURIComponent(turno)}/restore`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file, confirm: true }),
      });
      const d = await r.json();
      if (!d.ok) throw Error(d?.motivo || d?.error || `HTTP ${r.status}`);
      setAviso({ ok: true, texto: `Restaurado y verificado: ${file}${d.respaldo ? " · respaldo guardado" : ""}` });
      setPlanes(p => { const n = { ...p }; delete n[clave(turno, file)]; return n; });
    } catch (e) { setAviso({ ok: false, texto: "No se restauró: " + String(e instanceof Error ? e.message : e) }); }
    finally { setOcupado(""); }
  };

  return <section className="mt-4 border-t border-zinc-700 pt-3 text-xs text-zinc-300">
    <h3 className="font-semibold mb-2">Checkpoints y cambios por turno</h3>
    <p className="text-zinc-500 mb-2">Registro antes del primer efecto del ejecutor central. Comparación observada del proyecto. Deshacer exige que el archivo siga igual que como lo dejó el turno y se verifica el hash al terminar; los binarios no se restauran.</p>
    {error && <p className="text-amber-300">No se pudo consultar: {error}</p>}
    {aviso && <p className={aviso.ok ? "text-emerald-300" : "text-amber-300"}>{aviso.texto}</p>}
    {!turns.length && <p>Sin turnos registrados todavía.</p>}
    {turns.map(t => <details key={t.id} className="mb-2 p-2 border border-zinc-700 rounded">
      <summary>{new Date(t.started).toLocaleString()} · {t.phase === "closed" ? `${t.diff.length} cambio(s)` : "checkpoint abierto"}{t.incomplete ? " · inventario parcial" : ""}{t.concurrent ? " · turnos simultáneos, atribución no exclusiva" : ""}</summary>
      {t.diff.map(d => {
        const k = clave(t.id, d.file);
        const plan = planes[k];
        return <div key={d.file} className="mt-2 border-t border-zinc-800 pt-2">
          <details>
            <summary>{d.kind}: {d.file}</summary>
            {d.preview && <div className="grid grid-cols-1 gap-2 mt-1">
              <pre className="overflow-auto max-h-36 whitespace-pre-wrap break-words">Antes (extracto):{"\n" + d.preview.before}</pre>
              <pre className="overflow-auto max-h-36 whitespace-pre-wrap break-words">Después (extracto):{"\n" + d.preview.after}</pre>
            </div>}
          </details>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {!plan && <button type="button" disabled={ocupado === k || t.phase !== "closed"} onClick={() => void pedirPlan(t.id, d.file)} className="px-2 py-1 rounded border border-amber-700 text-amber-200 disabled:opacity-40">
              {ocupado === k ? "Comprobando…" : "Deshacer este archivo…"}
            </button>}
            {plan && !plan.permitido && <span className="text-amber-300">No se puede: {plan.motivo}</span>}
            {plan && plan.permitido && <>
              <span className="text-zinc-400">Se {plan.tipo === "created" ? "borrará" : "volverá a"} <code>{plan.archivo}</code>. Sin cambios posteriores.</span>
              <button type="button" disabled={ocupado === k} onClick={() => void ejecutar(t.id, d.file)} className="px-2 py-1 rounded bg-amber-600/20 border border-amber-500/50 text-amber-100 disabled:opacity-40">
                {ocupado === k ? "Restaurando…" : "Confirmar"}
              </button>
              <button type="button" onClick={() => setPlanes(p => { const n = { ...p }; delete n[k]; return n; })} className="px-2 py-1 rounded border border-zinc-700 text-zinc-400">Cancelar</button>
            </>}
          </div>
        </div>;
      })}
    </details>)}
  </section>;
}
