import React, { useRef, useState } from "react";
import { AVISO_TEXTURAS, GUIA_RENDER } from "../engine/texturas";

export function PanelTexturas() {
  const [prompt, setPrompt] = useState("Asfalto gris fino, desgaste suave, sin marcas viales");
  const [nombre, setNombre] = useState("asfalto");
  const [tam, setTam] = useState(512);
  const [estado, setEstado] = useState("");
  const [resultado, setResultado] = useState<any>(null);
  const [ocupado, setOcupado] = useState(false);
  const cancelacion = useRef<AbortController | null>(null);
  const generar = async () => {
    if (ocupado) return;
    const ctrl = new AbortController(); cancelacion.current = ctrl;
    setOcupado(true); setResultado(null); setEstado("Generando en Pollinations anónimo…");
    try {
      const res = await fetch("/api/engine/texturas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, nombre, ancho: tam, alto: tam, seed: 7 }), signal: ctrl.signal });
      const r = await res.json();
      if (!res.ok || !r.ok) throw new Error(r.error || "No se generó la textura.");
      setResultado(r); setEstado("Guardada en el proyecto actual. No se insertó ningún binario en el editor de texto.");
    } catch (e: any) { setEstado(ctrl.signal.aborted ? "Cancelado; comprueba el disco si coincidió con el guardado." : e.message); }
    finally { setOcupado(false); cancelacion.current = null; }
  };
  return <details className="shrink-0 border-b border-cyan-900 text-xs text-zinc-200">
    <summary className="p-2 cursor-pointer text-cyan-300">Texturas · Pollinations + manual</summary>
    <div className="p-2 space-y-2 max-h-80 overflow-y-auto">
      <p>{AVISO_TEXTURAS}</p>
      <label className="block">Superficie<textarea aria-label="Descripción de textura" className="w-full bg-zinc-900 border border-zinc-700 p-1" value={prompt} onChange={e => setPrompt(e.target.value)} disabled={ocupado} /></label>
      <label className="block">Nombre<input aria-label="Nombre de textura" className="w-full bg-zinc-900 p-1" value={nombre} onChange={e => setNombre(e.target.value)} disabled={ocupado} /></label>
      <label>Tamaño <select aria-label="Tamaño de textura" className="bg-zinc-900" value={tam} onChange={e => setTam(Number(e.target.value))} disabled={ocupado}>{[256,512,1024].map(n => <option key={n} value={n}>{n} px pedidos</option>)}</select></label>
      <button className="block p-2 border border-cyan-700 rounded disabled:opacity-40" disabled={ocupado} onClick={generar}>Generar sin respaldo de pago</button>
      {ocupado && <button onClick={() => cancelacion.current?.abort()}>Cancelar generación</button>}
      <p role="status">{estado}</p>
      {resultado && <div><p>{resultado.ruta} · {resultado.modeloUsado} · {resultado.bytes} bytes</p><img alt="Textura generada" className="max-w-full" src={`/api/engine/imagen/vista?ruta=${encodeURIComponent(resultado.ruta)}`} />{resultado.advertencias?.map((a: string, i: number) => <p key={i}>{a}</p>)}</div>}
      <details><summary>Manual profesional de render</summary><ol>{GUIA_RENDER.map(p => <li className="py-1" key={p}>{p}</li>)}</ol></details>
    </div>
  </details>;
}
