/**
 * pcerebroAgente — el bucle agéntico de PCerebro para un modelo de 0,8B
 * ======================================================================
 * Por qué existe: un 0,8B no puede sostener «tool calling» libre. Si se le dan
 * herramientas y se le pide razonar cuál usar, elige mal, inventa rutas y a
 * veces contesta texto donde hacía falta una acción. Lo que sí puede hacer,
 * y bien, es COMPLETAR UN HUECO: elegir una de ocho acciones y llenar tres o
 * cuatro campos. Todo lo demás —permisos, orden, límites, verificación— no se
 * le pide al modelo: lo decide este módulo.
 *
 * Regla de la casa: el modelo PROPONE, el servidor EJECUTA y VERIFICA. Si el
 * modelo miente o se queda en blanco, el bucle corta con un motivo legible, no
 * con una acción inventada.
 *
 * Este archivo es puro: no habla con Ollama, no toca el disco, no conoce el
 * puente. Recibe dos funciones —`preguntar` (modelo) y `ejecutar` (puente)— y
 * devuelve la traza completa de lo que pasó.
 */

export type NombreAccion =
  | 'listar' | 'leer' | 'escribir' | 'crear_carpeta'
  | 'borrar' | 'ejecutar' | 'web' | 'responder';

export interface AccionPCerebro {
  accion: NombreAccion;
  args: Record<string, string>;
  motivo?: string;
}

export type ResultadoParseo =
  | { ok: true; accion: AccionPCerebro }
  | { ok: false; motivo: string; crudo: string };

export interface PermisosPCerebro {
  /** listar, leer, responder, web: siempre permitidas. */
  escritura: boolean;
  /** borrar: nunca por defecto. */
  borrado: boolean;
  /** ejecutar comandos: nunca por defecto. */
  ejecucion: boolean;
}

export const PERMISOS_MINIMOS: PermisosPCerebro = { escritura: false, borrado: false, ejecucion: false };

export interface PasoAgente {
  n: number;
  accion: AccionPCerebro;
  ejecucion: { ok: boolean; salida: string };
  veredicto: 'sigue' | 'termina' | 'corta';
  motivo: string;
}

export interface ResultadoBucle {
  estado: 'completado' | 'cortado' | 'sin-accion' | 'limite';
  motivo: string;
  pasos: PasoAgente[];
  respuestaFinal?: string;
}

const ACCIONES: NombreAccion[] = ['listar', 'leer', 'escribir', 'crear_carpeta', 'borrar', 'ejecutar', 'web', 'responder'];

/** Campos admitidos. Se recortan los demás: el modelo no amplía el contrato. */
const ARGS_PERMITIDOS: Record<NombreAccion, string[]> = {
  listar: ['ruta'],
  leer: ['ruta'],
  escribir: ['ruta', 'texto'],
  crear_carpeta: ['ruta'],
  borrar: ['ruta'],
  ejecutar: ['comando', 'cwd'],
  web: ['url'],
  responder: ['texto'],
};

/** Acciones que necesitan permiso explícito del usuario en ese turno. */
function permisoDe(accion: NombreAccion): keyof PermisosPCerebro | null {
  if (accion === 'escribir' || accion === 'crear_carpeta') return 'escritura';
  if (accion === 'borrar') return 'borrado';
  if (accion === 'ejecutar') return 'ejecucion';
  return null;
}

/** Extrae el primer objeto JSON del texto, tolerando vallas ```json y prosa alrededor. */
export function extraerObjeto(texto: string): unknown | null {
  if (typeof texto !== 'string') return null;
  const limpio = texto.replace(/```(?:json)?/gi, ' ').trim();
  if(limpio.startsWith('['))return null;
  const candidatos: string[] = [limpio];
  const i = limpio.indexOf('{');
  const j = limpio.lastIndexOf('}');
  if (i >= 0 && j > i) candidatos.push(limpio.slice(i, j + 1));
  for (const c of candidatos) {
    try {
      const v = JSON.parse(c);
      if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    } catch { /* siguiente candidato */ }
  }
  return null;
}

/** Valida la forma de la acción. No ejecuta y no decide permisos. */
export function parsearAccion(texto: string): ResultadoParseo {
  const crudo = typeof texto === 'string' ? texto.slice(0, 600) : '';
  const obj = extraerObjeto(texto) as Record<string, unknown> | null;
  if (!obj) return { ok: false, motivo: 'sin-json', crudo };
  const nombre = String((obj as any).accion ?? (obj as any).action ?? '').toLowerCase().trim();
  if (!ACCIONES.includes(nombre as NombreAccion)) return { ok: false, motivo: 'accion-desconocida:' + (nombre || '(vacío)'), crudo };
  const accion = nombre as NombreAccion;
  const crudoArgs = (obj as any).args;
  const args: Record<string, string> = {};
  if (crudoArgs && typeof crudoArgs === 'object' && !Array.isArray(crudoArgs)) {
    for (const clave of ARGS_PERMITIDOS[accion]) {
      const v = (crudoArgs as any)[clave];
      if (v !== undefined && v !== null) {if(typeof v!=='string')return {ok:false,motivo:'arg-no-textual:'+clave,crudo};args[clave]=v;}
    }
  }
  // Campos imprescindibles por acción: sin ellos la acción no es ejecutable.
  // `escribir` exige texto NO vacío: un archivo vacío por omisión es el defecto
  // que ya apareció con las negaciones («no la dejes vacía» → contenido "").
  const requerido: Partial<Record<NombreAccion, string[]>> = {
    leer: ['ruta'], escribir: ['ruta', 'texto'], crear_carpeta: ['ruta'], borrar: ['ruta'],
    ejecutar: ['comando'], web: ['url'], responder: ['texto'],
  };
  for (const falta of requerido[accion] || []) {
    if (!(args[falta] && args[falta].trim())) return { ok: false, motivo: 'falta-arg:' + falta, crudo };
  }
  const motivo = typeof (obj as any).motivo === 'string' ? String((obj as any).motivo).slice(0, 200) : undefined;
  return { ok: true, accion: { accion, args, motivo } };
}

/** Comprueba permisos. Devuelve null si se puede, o el motivo del rechazo. */
export function bloqueoPorPermiso(accion: AccionPCerebro, permisos: PermisosPCerebro): string | null {
  const clave = permisoDe(accion.accion);
  if (!clave) return null;
  return permisos[clave] ? null : 'permiso:' + clave + '-no-concedido';
}

/** Huella estable de una acción, para detectar repeticiones. */
export function huella(accion: AccionPCerebro): string {
  const claves = Object.keys(accion.args).sort();
  return accion.accion + '|' + claves.map((k) => k + '=' + accion.args[k]).join('&');
}

export interface OpcionesBucle {
  /** Llamada al modelo. Debe devolver texto (idealmente JSON). */
  preguntar: (instruccion: string) => Promise<string>;
  /** Ejecución real en el puente. Debe devolver ok/salida, nunca lanzar. */
  ejecutar: (accion: AccionPCerebro) => Promise<{ ok: boolean; salida: string }>;
  permisos?: PermisosPCerebro;
  /** Tope duro de pasos. Un 0,8B no se autorregula: 3 es el techo razonable. */
  maxPasos?: number;
  /** Tope de acciones repetidas idénticas antes de cortar. */
  maxRepeticiones?: number;
  /** Traza opcional para el log del servidor. */
  traza?: (linea: string) => void;
  cancelado?: () => boolean;
  bloqueo?: () => string | null;
}

/**
 * Bucle plan → acto → observación, acotado por tres relojes: pasos, repeticiones
 * y el primer fallo que no se puede corregir. No hay reintentos infinitos.
 */
export async function bucleAgente(objetivo: string, opciones: OpcionesBucle): Promise<ResultadoBucle> {
  const permisos = opciones.permisos || PERMISOS_MINIMOS;
  const maxPasos = Math.max(1, Math.min(opciones.maxPasos ?? 3, 8));
  const maxRep = Math.max(1, opciones.maxRepeticiones ?? 2);
  const traza = (linea:string) => { try { opciones.traza?.(linea); } catch {} };
  const impedimento = () => opciones.cancelado?.() ? "Turno cancelado." : opciones.bloqueo?.();
  const pasos: PasoAgente[] = [];
  const vistas = new Map<string, number>();
  const observaciones: string[] = [];
  let contexto = `OBJETIVO: ${objetivo}`;

  for (let n = 1; n <= maxPasos; n += 1) {
    const antes=impedimento(); if(antes)return {estado:'cortado',motivo:antes,pasos};
    let crudo = '';
    try {
      crudo = await opciones.preguntar(contexto);
    } catch (e: any) {
      const motivo = 'modelo-no-respondio:' + String(e?.message || e).slice(0, 120);
      traza(`[pc-agente] paso=${n} estado=cortado motivo=${motivo}`);
      return { estado: 'cortado', motivo, pasos };
    }
    const despues=impedimento(); if(despues)return {estado:'cortado',motivo:despues,pasos};
    const parseo = parsearAccion(crudo);
    if (!parseo.ok) {
      traza(`[pc-agente] paso=${n} estado=sin-accion motivo=${parseo.motivo}`);
      return { estado: pasos.length ? 'cortado' : 'sin-accion', motivo: parseo.motivo, pasos };
    }
    const accion = parseo.accion;
    if (accion.accion === 'responder') {
      traza(`[pc-agente] paso=${n} accion=responder fin=texto`);
      return { estado: pasos.some(p=>!p.ejecucion.ok) ? 'cortado' : 'completado', motivo: pasos.some(p=>!p.ejecucion.ok) ? 'respuesta-tras-fallo-no-verificado' : 'respuesta-directa', pasos, respuestaFinal: pasos.some(p=>!p.ejecucion.ok) ? undefined : accion.args.texto };
    }
    const bloqueo = bloqueoPorPermiso(accion, permisos);
    if (bloqueo) {
      traza(`[pc-agente] paso=${n} accion=${accion.accion} estado=cortado motivo=${bloqueo}`);
      return { estado: 'cortado', motivo: bloqueo, pasos };
    }
    const h = huella(accion);
    const veces = (vistas.get(h) || 0) + 1;
    vistas.set(h, veces);
    if (veces > maxRep) {
      const motivo = 'accion-repetida:' + accion.accion;
      traza(`[pc-agente] paso=${n} estado=cortado motivo=${motivo}`);
      return { estado: 'cortado', motivo, pasos };
    }
    const previoPuente=impedimento();if(previoPuente)return {estado:'cortado',motivo:previoPuente,pasos};
    let r: { ok: boolean; salida: string };
    try {
      r = await opciones.ejecutar(accion);
    } catch (e: any) {
      r = { ok: false, salida: String(e?.message || e).slice(0, 300) };
    }
    const salida = String(r.salida ?? '').slice(0, 1200);
    pasos.push({ n, accion, ejecucion: { ok: r.ok, salida }, veredicto: r.ok ? 'sigue' : 'corta', motivo: r.ok ? 'ejecutada' : 'fallo-de-ejecucion' });
    traza(`[pc-agente] paso=${n} accion=${accion.accion} ok=${r.ok} salidaChars=${salida.length}`);
    if (!r.ok && n === maxPasos) return { estado: 'cortado', motivo: 'fallo-en-el-ultimo-paso', pasos };
    observaciones.push(`PASO ${n}: ${accion.accion} → ${r.ok ? 'OK' : 'FALLÓ'}: ${salida.slice(0, 400)}`);
    contexto = `OBJETIVO: ${objetivo}\nHECHO HASTA AHORA:\n${observaciones.join('\n')}\nDecidí el siguiente paso, o "responder" si ya está.`;
  }
  traza(`[pc-agente] estado=limite pasos=${maxPasos}`);
  return { estado: 'limite', motivo: 'tope-de-pasos', pasos };
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Puente con el ejecutor que YA existe en Cerebrónico (server/pcerebro.ts).
 * El modelo habla `accion/args`; el ejecutor de la casa habla `intent/path/content`.
 * Sin esta traducción el puente recibe campos que no conoce y la acción se pierde
 * en silencio — es el choque de nombres que hay que resolver en un solo lugar.
 * ──────────────────────────────────────────────────────────────────────────── */

export type IntencionNativa = 'write' | 'mkdir' | 'read' | 'delete' | 'list' | 'exec' | 'inspectweb';

export interface IntencionPCerebro {
  intent: IntencionNativa;
  path?: string;
  content?: string;
  command?: string;
}

const MAPA_INTENCION: Record<Exclude<NombreAccion, 'responder'>, IntencionNativa> = {
  listar: 'list', leer: 'read', escribir: 'write', crear_carpeta: 'mkdir',
  borrar: 'delete', ejecutar: 'exec', web: 'inspectweb',
};

/**
 * Traduce a la forma que consume `ejecutarPCerebro`. Devuelve null para
 * `responder`: no hay nada que ejecutar y el bucle ya la resolvió.
 */
export function aIntencionPCerebro(accion: AccionPCerebro): IntencionPCerebro | null {
  if (accion.accion === 'responder') return null;
  const intent = MAPA_INTENCION[accion.accion];
  if (!intent) return null;
  const ruta = accion.args.ruta ?? (accion.accion === 'web' ? accion.args.url : undefined);
  const salida: IntencionPCerebro = { intent };
  if (intent === 'exec') {
    salida.command = accion.args.comando;
    if (accion.args.cwd) salida.path = accion.args.cwd;
  } else if (intent === 'write') {
    salida.path = ruta;
    salida.content = accion.args.texto ?? '';
  } else {
    salida.path = ruta;
  }
  if (salida.path === undefined) delete salida.path;
  return salida;
}

/**
 * Permisos del turno autorizado. Se conceden solo cuando `pcMode` está activo y
 * `turnoPCerebro()` da un turno vivo: los pone el servidor, no el modelo.
 * `borrado` y `ejecucion` siguen exigiendo, además, que el turno no esté bloqueado.
 */
export const PERMISOS_TURNO_AUTORIZADO: PermisosPCerebro = { escritura: true, borrado: false, ejecucion: false };

/** Permisos de un turno sin PC: el modelo puede conversar, no tocar nada. */
export const PERMISOS_TURNO_SIN_PC: PermisosPCerebro = { escritura: false, borrado: false, ejecucion: false };

/** Esquema JSON que se le pasa a Ollama en `format` para forzar la forma. */
export const ESQUEMA_ACCION = {
  type: 'object',
  properties: {
    accion: { type: 'string', enum: ACCIONES },
    args: {
      type: 'object',
      properties: {
        ruta: { type: 'string' }, texto: { type: 'string' },
        comando: { type: 'string' }, cwd: { type: 'string' }, url: { type: 'string' },
      },
    },
    motivo: { type: 'string' },
  },
  required: ['accion', 'args'],
} as const;

/** Instrucción de sistema compacta: la misma para local y cloud. */
export function sistemaContrato(): string {
  return [
    'Eres el núcleo de decisión de PCerebro. Respondés SOLO un objeto JSON, sin texto antes ni después.',
    '{"accion":"listar|leer|escribir|crear_carpeta|borrar|ejecutar|web|responder","args":{"ruta":"","texto":"","comando":"","cwd":"","url":""},"motivo":"breve"}',
    'Una sola acción por respuesta. En "escribir", "texto" nunca vacío. Si no hay que tocar el disco, "responder" con el texto final en args.texto.',
  ].join('\n');
}
