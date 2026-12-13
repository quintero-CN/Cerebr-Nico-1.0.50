import type { ChatMessage, AgentAction, AgentTask, SavedChat } from '../types';
import { normalizar } from './paletaComandos';

export interface BloqueDelHilo { id: string; mensajeId: string; nombre: string; lenguaje: string; contenido: string; lineas: number; completo: boolean; }
/** Solo indexa bloques existentes; no afirma que un archivo fue escrito o aplicado. */
export function bloquesDelHilo(mensajes: readonly ChatMessage[]): BloqueDelHilo[] {
  const resultado: BloqueDelHilo[] = [];
  for (const m of mensajes) {
    if (m.role !== 'assistant') continue;
    const lineas = m.content.split('\n');
    let abierto: { marca: string; lenguaje: string; nombre: string; cuerpo: string[]; n: number } | null = null;
    let n = 0;
    const cerrar = (completo: boolean) => {
      if (!abierto) return;
      const contenido = abierto.cuerpo.join('\n');
      resultado.push({ id: `${m.id}:${abierto.n}`, mensajeId: m.id, nombre: abierto.nombre || `Bloque ${abierto.n + 1}`, lenguaje: abierto.lenguaje, contenido, lineas: abierto.cuerpo.length, completo });
      abierto = null;
    };
    for (const linea of lineas) {
      if (!abierto) {
        const apertura = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(linea);
        if (!apertura) continue;
        const info = apertura[2].trim();
        const ruta = /(?:file|path|ruta)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s]+))/i.exec(info);
        abierto = { marca: apertura[1], lenguaje: info.split(/\s/)[0] || '', nombre: ruta ? ruta[1] || ruta[2] || ruta[3] : '', cuerpo: [], n: n++ };
      } else {
        const cierre = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(linea);
        if (cierre && cierre[1][0] === abierto.marca[0] && cierre[1].length >= abierto.marca.length) cerrar(true);
        else abierto.cuerpo.push(linea);
      }
    }
    cerrar(false);
  }
  return resultado;
}

export function buscarMensajes(mensajes: readonly ChatMessage[], consulta: string): ChatMessage[] {
  const q = normalizar(consulta).trim();
  return mensajes.filter(m => m.role !== 'system' && (!q || normalizar(m.content).includes(q)));
}

export function buscarChats(chats: readonly SavedChat[], consulta: string): SavedChat[] {
  const palabras = normalizar(consulta).trim().split(/\s+/).filter(Boolean);
  if (!palabras.length) return [...chats];
  return chats.filter(c => {
    const texto = normalizar(c.title + '\n' + c.messages.map(m => m.content).join('\n'));
    return palabras.every(p => texto.includes(p));
  });
}

export function estadoAccion(a: AgentAction): string { return a.ok ? 'Correcta' : 'Falló'; }
export function estadoTarea(t: AgentTask): string { return t.status === 'completed' ? 'Completada' : t.status === 'failed' ? 'Bloqueada / fallida' : t.status === 'in_progress' ? 'En curso' : 'Pendiente'; }
