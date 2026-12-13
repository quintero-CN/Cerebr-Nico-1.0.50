import React, { useState } from 'react';
import type { RecetaPCerebro } from '../../server/pcerebroCatalogo';
export function PanelPCerebro() {
  const [recetas,setRecetas]=useState<RecetaPCerebro[]>([]);
  const [consulta,setConsulta]=useState('');
  const [resultado,setResultado]=useState('');
  const [ocupado,setOcupado]=useState(false);
  const pedir=async(ruta:string,cuerpo?:unknown)=>{
    setOcupado(true);setResultado('');
    try {
      const r=await fetch(ruta,{method:cuerpo===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},...(cuerpo===undefined?{}:{body:JSON.stringify(cuerpo)}),signal:AbortSignal.timeout(20000)});
      const d=await r.json();if(!r.ok)throw new Error(d.error||'Consulta no confirmada.');
      if(d.recetas)setRecetas(d.recetas);
      else if(d.candidatas)setResultado(d.candidatas.length?d.candidatas.map((x:any)=>`${x.titulo} · ${x.activa?'disponible por orden explícita':'inactiva, pendiente'} · similitud ${Number(x.similitud).toFixed(3)}`).join('\n'):'Sin candidatos; el embedding no acredita intención ni autorización.');
      else setResultado(`${d.modelos?.map((x:any)=>x.nombre).join(', ')||'Sin modelos residentes'}\n${d.aviso}\nRAM libre: ${(d.ramLibreBytes/1073741824).toFixed(2)} GiB. La identidad de la pareja aún no está verificada.`);
    } catch(e:any){setResultado('No se pudo verificar: '+String(e.message||e));}
    finally{setOcupado(false);}
  };
  return <details className="p-2 text-xs border border-zinc-700 rounded m-2"><summary>PCerebro · recetas y residencia</summary>
    <p className="my-2">El embedding propone recetas del catálogo; no ejecuta ni consulta otras conversaciones. Nunca pegues claves o contraseñas aquí.</p>
    <div className="flex flex-wrap gap-2 my-2"><button type="button" disabled={ocupado} onClick={()=>void pedir('/api/pcerebro/catalogo')}>Consultar catálogo</button><button type="button" disabled={ocupado} onClick={()=>void pedir('/api/pcerebro/residencia')}>Medir residentes</button></div>
    <label className="block">Intención para buscar receta<input aria-label="Intención PCerebro sin secretos" maxLength={400} value={consulta} onChange={e=>setConsulta(e.target.value)} className="block w-full bg-zinc-900 border border-zinc-700 rounded p-1 my-1" /></label>
    <button type="button" disabled={ocupado||!consulta.trim()} onClick={()=>void pedir('/api/pcerebro/recetas/buscar',{consulta})}>Buscar con embedding · no ejecutar</button>
    {resultado&&<p role="status" className="whitespace-pre-wrap break-words my-2">{resultado}</p>}
    {recetas.map(r=><details key={r.id} className="my-2"><summary>{r.titulo} · {r.activa?'orden directa disponible':'INACTIVA'}</summary><p>Revisión {r.revision} · {r.validacion} · máximo {r.maxPasos} pasos, {r.maxReintentos} reintentos.</p><p>Permisos: {r.permisos.join(', ')}.</p><p>Pausar ante: {r.pausa.join(', ')}.</p><ul>{r.pasos.map((p,i)=><li key={i}>{p.accion}: verificar {p.verificar}.</li>)}</ul></details>)}
  </details>;
}
