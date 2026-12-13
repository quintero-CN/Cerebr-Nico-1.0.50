import { useState } from "react";
interface Props { borrador: string; onCancelar(): void; onTrasladar(texto: string): Promise<void>; }
export function ResumenEnLimpio({ borrador, onCancelar, onTrasladar }: Props) {
  const [texto, setTexto] = useState(borrador);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  return <div className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-center p-4">
    <section role="dialog" aria-modal="true" aria-label="Resumen en limpio" className="w-full max-w-3xl bg-[#0a0f1a] border border-cyan-800 rounded-xl p-4 flex flex-col max-h-[90vh]">
      <h2 className="text-zinc-100 font-semibold">Resumen en limpio</h2>
      <p className="text-xs text-zinc-400 my-2">Revisa el borrador: no es un resumen semántico automático ni una validación. El hilo íntegro se archiva; editor, carpeta, sandbox y adjuntos de este hilo se conservan. No se incorporan otros chats ni archivos abiertos.</p>
      <textarea aria-label="Resumen editable" className="min-h-0 flex-1 w-full h-80 bg-black/40 text-zinc-200 border border-zinc-700 rounded p-3 text-sm" value={texto} disabled={ocupado} onChange={e => setTexto(e.target.value)} />
      {error && <p role="alert" className="text-red-300 text-sm my-2">{error}</p>}
      <div className="flex justify-end gap-3 mt-3">
        <button disabled={ocupado} onClick={onCancelar} className="text-zinc-300 px-3 py-2">Cancelar</button>
        <button disabled={ocupado || !texto.trim()} className="bg-cyan-800 text-white rounded px-3 py-2 disabled:opacity-40" onClick={async () => { setOcupado(true); setError(""); try { await onTrasladar(texto); } catch(e) { setError(e instanceof Error ? e.message : String(e)); } finally { setOcupado(false); } }}>{ocupado ? "Guardando…" : "Aprobar y pasar al nuevo chat"}</button>
      </div>
    </section>
  </div>;
}
