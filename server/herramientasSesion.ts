import { HUESO_DE_OBRA } from '../src/engine/toolRegistry';
/** Seleccion explicita para el turno local; registro global/UI no se toca.
 * Esquemas intactos. El manual se genera DESPUES con este mismo conjunto.
 * No es un estimador de tokens: el tokenizer del puente sigue siendo la barrera.
 */
export function seleccionarHerramientasSesion<T extends { function?: { name?: string; description?: string }; name?: string; description?: string }>(
  todas: T[], pedido: string, pc: boolean, limite = 16,
): T[] {
  const nombre = (t: T) => String(t.function?.name || t.name || '');
  const texto = pedido.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const nucleo = new Set(pc
    ? ['set_plan', 'update_task', 'pc_info', 'pc_list_dir', 'pc_read_file', 'pc_write_file', 'pc_exec']
    : ['set_plan', 'update_task', 'list_files', 'read_file', 'edit_file', 'run_tests', 'revisar_cambios']);
  const explicita = (n: string) => n.length > 0 && new RegExp(`(^|[^a-z0-9_])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9_]|$)`, 'i').test(texto);
  const tokens = texto.split(/[^a-z0-9_]+/).filter(w => w.length > 3);
  const puntaje = (t: T): number => {
    const n = nombre(t);
    if (explicita(n.toLowerCase())) return 10000;
    if (nucleo.has(n) || HUESO_DE_OBRA.has(n)) return 1000;
    const d = `${n} ${t.function?.description || t.description || ''}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    let p = tokens.reduce((v, w) => v + (d.includes(w) ? 5 : 0), 0);
    if (/buscar|busqueda|search/.test(texto) && /search|buscar/.test(n)) p += 60;
    if (/git|commit|repositorio/.test(texto) && /^git_/.test(n)) p += 60;
    if (/archivo|crear|escrib|modific|corrig|repar/.test(texto) && /write_file|edit_file|read_file|revisar_cambios/.test(n)) p += 50;
    if (/web|url|internet/.test(texto) && /fetch_url|web|search/.test(n)) p += 40; if (/web|sitio|pagina|landing|html/.test(texto) && /crear_sitio|web|html/.test(n)) p += 60; // R3 · «web» tiene 3 letras: los tokens <4 se filtran y crear_sitio nunca puntuaba
    if (/borrar|eliminar|delete/.test(texto) && /delete/.test(n)) p += 60;
    if (/test|prueba|validar|build/.test(texto) && /run_tests|run_command|pc_exec|revisar_cambios/.test(n)) p += 60;
    return p;
  };
  // Nombres solicitados explicitamente nunca se descartan por tope; si son
  // demasiados, el puente devuelve 413 honesto, no oculta herramientas.
  const requeridas = todas.filter(t => explicita(nombre(t).toLowerCase()));
  const orden = todas.map((t, i) => ({ t, i, p: puntaje(t) })).sort((a,b) => b.p-a.p || a.i-b.i);
  const elegidas = new Set<T>([...requeridas, ...todas.filter(t => nucleo.has(nombre(t)) || HUESO_DE_OBRA.has(nombre(t)))]);
  const cupo = elegidas.size + 4; for (const { t, p } of orden) { if (p <= 0) continue; if (elegidas.size >= Math.max(limite, requeridas.length, cupo)) break; elegidas.add(t); } // R3 · nucleo(7)+HUESO(11)=18>16: sin estos 4 huecos, nada del pedido entraba nunca
  return todas.filter(t => elegidas.has(t));
}

/** Preserva las manos PC sobre specs YA filtradas por contexto y permiso.
 * No altera esquemas ni habilita permisos, ni incluye las acciones destructivas
 * por defecto. El recorte anterior podia llenar el tope con core+MCP y dejar
 * fuera pc_write_file aun con Agente PC activo. */
export function completarHerramientasPC<T extends {name:string}>(elegidas:T[], disponibles:T[], pc:boolean):T[]{
 if(!pc)return elegidas;
 const esenciales=new Set(['pc_info','pc_write_file','pc_read_file','pc_list_dir','pc_exec']);
 const unicas=new Map(elegidas.map(s=>[s.name,s]));
 for(const s of disponibles)if(esenciales.has(s.name))unicas.set(s.name,s);
 return [...unicas.values()];
}
