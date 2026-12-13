/**
 * pcerebroCerebro.ts — v1.0.50 · EVO-PCEREBRO-2
 * ============================================
 * Enrutador OPCIONAL para PCerebro. No ejecuta, no autoriza y no inventa
 * contenido: sólo propone. El ejecutor de pcerebro.ts sigue siendo el único que
 * toca el puente, y las guardas de ruta siguen siendo las suyas.
 *
 * Correcciones sobre EVO-1 (revisión del 2026-12-05):
 *  1. No llama a Ollama por su cuenta: recibe `razonar` (en producción, por
 *     `fetchInferenciaLocal`, la cola compartida) y respeta `senal` del turno.
 *  2. Devuelve una REFERENCIA de carpeta de una lista cerrada y un nombre
 *     simple. Nunca una ruta absoluta: `resolverDestinoPCerebro` confina lo
 *     relativo ('Desktop\\x') y devuelve lo absoluto tal cual.
 *  3. No devuelve contenido: el texto lo aporta quien llama, extraído de la
 *     solicitud. Sin contenido explícito, write pide aclaración.
 *  4. Cuatro salidas: accion, aclaracion, pregunta, delegar.
 *  5. No trunca la orden: si excede el tope, delega en vez de cortar.
 */
import type { ParsedAction } from './quickParser';
import { fetchInferenciaLocal } from './inferenciaLocal';

export type CarpetaRef = 'Desktop' | 'Documents' | 'Downloads';
export const CARPETAS_PERMITIDAS: readonly CarpetaRef[] = ['Desktop', 'Documents', 'Downloads'];
export const INTENTS_SEGUROS = ['read', 'list', 'write', 'mkdir'] as const;
export type IntentSeguro = typeof INTENTS_SEGUROS[number];

export type Salida =
  | { tipo: 'accion'; intent: IntentSeguro; carpeta: CarpetaRef; nombre: string | null; contenido: string | null; regla: string }
  | { tipo: 'aclaracion'; pregunta: string; regla: string }
  | { tipo: 'pregunta'; regla: string }
  | { tipo: 'delegar'; regla: string };

export interface InfoPC { [k: string]: unknown }
export type Puente = (ruta: string, datos?: any, plazo?: number) => Promise<any>;
export type Razonar = (sistema: string, usuario: string, senal?: AbortSignal) => Promise<string>;

const MAX_ORDEN = 4000;
const MAX_CONTENIDO = 100_000;
const RESERVADOS = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\..*)?$/i;

/** Nombre simple de archivo/carpeta. Null si no es seguro. */
export function nombreSeguro(crudo: unknown): string | null {
  if (typeof crudo !== 'string') return null;
  const n = crudo.trim();
  if (!n || n.length > 120) return null;
  if (/[\u0000-\u001f]/.test(n)) return null;
  if (/[\\/:*?"<>|]/.test(n)) return null;
  if (n === '.' || n === '..' || n.includes('..')) return null;
  if (/^[a-z]:/i.test(n)) return null;
  if (/[. ]$/.test(n)) return null;
  if (RESERVADOS.test(n)) return null;
  return n;
}

/** Contenido declarado: se distingue "no dijo", "dijo vacío" y "ambiguo". */
export type Contenido =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'vacio' }
  | { tipo: 'ambiguo' }
  | { tipo: 'ausente' };

/**
 * Extrae el texto a escribir SIN inventarlo y SIN confundirlo con el nombre.
 *  - «contenido:» / «texto:» / «que diga:» manda sobre cualquier comilla.
 *  - Si no hay etiqueta, se aceptan comillas que NO sean un nombre de archivo.
 *  - Dos candidatos → ambiguo (se pregunta). Cero → ausente.
 *  - «vacío» / «sin contenido» / etiqueta sin texto → vacío explícito.
 *  - El texto se devuelve literal: no se recortan espacios internos.
 */
export function detectarContenido(prompt: string): Contenido {
  const p = String(prompt || '');

  // Forma etiquetada: consume el separador (':' y como mucho UN espacio).
  const et = /(?:contenido|texto)\s*:([\s\S]*)$/i.exec(p);
  if (et) {
    let t = et[1].replace(/\r\n/g, '\n');
    if (t.startsWith(' ')) t = t.slice(1);          // el separador, no el contenido
    return t.trim() === '' ? { tipo: 'vacio' } : { tipo: 'texto', texto: t };
  }
  const qd = /que\s+(?:diga|contenga)\s*:?[ ]?([\s\S]*)$/i.exec(p);
  if (qd) {
    const t = qd[1].replace(/\r\n/g, '\n');
    return t.trim() === '' ? { tipo: 'vacio' } : { tipo: 'texto', texto: t };
  }

  // Comillas que no sean un nombre de archivo (con acentos: \p{L} y flag u).
  const ES_NOMBRE = /^[\p{L}\p{N} _.\-]{1,120}\.\p{L}[\p{L}\p{N}]{0,5}$/u;
  const cands: string[] = [];
  for (const m of p.matchAll(/"([^"]{1,2000})"|«([^»]{1,2000})»|“([^”]{1,2000})”/g)) {
    const t = m[1] ?? m[2] ?? m[3];
    if (!t || !t.trim()) continue;
    if (ES_NOMBRE.test(t.trim())) continue;
    cands.push(t);
  }
  if (cands.length === 1) return { tipo: 'texto', texto: cands[0] };
  if (cands.length > 1) return { tipo: 'ambiguo' };

  return autorizaVacioExplicito(p) ? { tipo: 'vacio' } : { tipo: 'ausente' };
}

/**
 * Autoriza únicamente una orden afirmativa de creación, no una mención de vacío.
 * El marcador completo "sin contenido" se excluye de los bloqueadores; cualquier
 * otro "sin" y cualquier negación/matiz se mantienen. Se inspecciona también lo
 * posterior al marcador. Las comillas son datos, no autorización.
 */
export function autorizaVacioExplicito(prompt: string): boolean {
  const p = String(prompt || '').normalize('NFC')
    .replace(/"[^"\n]*"|«[^»\n]*»|“[^”\n]*”|'[^'\n]*'/g, ' ')
    // Un nombre declarado es dato: su punto no separa la cláusula de creación.
    // No se ocultan tokens arbitrarios como "no.escribas" fuera de una declaración.
    .replace(/((?<![\p{L}\p{N}_])(?:llamad[oa]|(?:con\s+(?:el\s+)?)?nombre)\s+)[\p{L}\p{N}_-][\p{L}\p{N}_.-]*\.\p{L}[\p{L}\p{N}]{0,9}(?=[\s,;:!?]|\.(?:\s|$)|$)/giu, '$1 ');
  const marcadores = [...p.matchAll(/(?<![\p{L}\p{N}_])(vac[ií][oa]|sin\s+contenido)(?![\p{L}\p{N}_])/giu)];
  if (marcadores.length !== 1) return false;
  const m = marcadores[0];
  const index = m.index!;
  const inicio = Math.max(...['.', ',', ';', ':', '!', '?'].map((c) => p.lastIndexOf(c, index - 1))) + 1;
  const finRel = p.slice(index + m[0].length).search(/[.,;:!?]/);
  const fin = finRel < 0 ? p.length : index + m[0].length + finRel;
  const clausula = p.slice(inicio, fin).trim();
  // Gramática deliberadamente acotada: el verbo es una orden, no una subcadena.
  if (!/^(?:por\s+favor\s+)?(?:cre[aá]|crear|hac[eé]|hacer|gener[aá]|generar|guard[aá]|guardar)(?![\p{L}\p{N}_])/iu.test(clausula)) return false;
  // Sólo se retira EL marcador reconocido: "no sin contenido" conserva "no".
  const contexto = p.slice(0, index) + ' ' + p.slice(index + m[0].length);
  if (/(?<![\p{L}\p{N}_])(?:no|nunca|jam[aá]s|sin|dejes|dejar|est[eé]|sea|contenga)(?![\p{L}\p{N}_])/iu.test(contexto)) return false;
  return true;
}

/** Prompt cerrado: enumera sólo carpetas reales y prohíbe rutas/contenido. */
export function construirPrompt(prompt: string, info: InfoPC): { sistema: string; usuario: string } {
  const reales = CARPETAS_PERMITIDAS.filter((c) => {
    const v = info[c.toLowerCase()];
    return typeof v === 'string' && v.trim() !== '';
  });
  const sistema =
    'Sos el enrutador de PCerebro. Devolvés SOLO JSON, sin markdown.\n' +
    'Forma: {"tipo":"accion|aclaracion|pregunta|delegar","intent":"read|list|write|mkdir","carpeta":"Desktop|Documents|Downloads","nombre":"","motivo":""}\n' +
    'Si no es una orden de archivos → "delegar". Si falta destino o nombre → "aclaracion" con "motivo". Si es una consulta → "pregunta".\n' +
    'Nunca devuelvas rutas, unidades, separadores, contenido ni comandos. Nunca propongas exec ni delete.';
  const usuario = `Carpetas disponibles: ${reales.join(', ') || '(ninguna)'}\nOrden: ${prompt}`;
  return { sistema, usuario };
}

/** Convierte la propuesta en una salida validada. Cualquier duda → delegar. */
export function interpretar(texto: string, opts: { contenido?: Contenido } = {}): Salida {
  let j: any;
  try { j = JSON.parse(String(texto).trim()); } catch { return { tipo: 'delegar', regla: 'json-invalido' }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { tipo: 'delegar', regla: 'no-objeto' };

  const tipo = String(j.tipo || '').toLowerCase();
  if (tipo === 'delegar') return { tipo: 'delegar', regla: 'modelo-delega' };
  if (tipo === 'pregunta') return { tipo: 'pregunta', regla: 'modelo-pregunta' };
  if (tipo === 'aclaracion') {
    const q = String(j.motivo || '').slice(0, 300).trim();
    return { tipo: 'aclaracion', pregunta: q || '¿En qué carpeta y con qué nombre?', regla: 'modelo-aclaracion' };
  }
  if (tipo !== 'accion') return { tipo: 'delegar', regla: 'tipo-desconocido' };

  const intent = String(j.intent || '');
  if (!(INTENTS_SEGUROS as readonly string[]).includes(intent)) return { tipo: 'delegar', regla: 'intent-no-permitido' };

  const carpeta = String(j.carpeta || '') as CarpetaRef;
  if (!CARPETAS_PERMITIDAS.includes(carpeta)) {
    return { tipo: 'aclaracion', pregunta: '¿En Desktop, Documents o Downloads?', regla: 'carpeta-fuera-de-lista' };
  }

  const bruto = j.nombre;
  const vacio = bruto === undefined || bruto === null || bruto === '';
  const nombre = vacio ? null : nombreSeguro(bruto);
  if (!vacio && !nombre) {
    return { tipo: 'aclaracion', pregunta: '¿Qué nombre le pongo? (sin barras ni caracteres especiales)', regla: 'nombre-invalido' };
  }
  if ((intent === 'write' || intent === 'mkdir') && !nombre) {
    return { tipo: 'aclaracion', pregunta: '¿Con qué nombre?', regla: 'falta-nombre' };
  }

  let contenido: string | null = null;
  let regla = 'ok';
  if (intent === 'write') {
    const c = opts.contenido;
    if (!c || c.tipo === 'ausente') return { tipo: 'aclaracion', pregunta: '¿Qué texto guardo?', regla: 'falta-contenido' };
    if (c.tipo === 'ambiguo') return { tipo: 'aclaracion', pregunta: '¿Qué texto exacto guardo? (citá el contenido)', regla: 'contenido-ambiguo' };
    if (c.tipo === 'vacio') { contenido = ''; regla = 'vacio-explicito'; }
    else {
      if (c.texto.length > MAX_CONTENIDO) return { tipo: 'delegar', regla: 'contenido-demasiado-grande' };
      contenido = c.texto;
    }
  }

  return { tipo: 'accion', intent: intent as IntentSeguro, carpeta, nombre, contenido, regla };
}

/** Acción para el ejecutor: ruta RELATIVA, que pcerebro.ts confina. */
export function aAccion(s: Salida): ParsedAction | null {
  if (s.tipo !== 'accion') return null;
  const path = `${s.carpeta}\\${s.nombre ?? ''}`;   // 'Desktop\' para la raíz: el resolver exige el separador
  return { intent: s.intent, path, content: s.contenido ?? undefined } as ParsedAction;
}

/** Punto de entrada. Sin `razonar`, orden larga, turno abortado o error → null. */
export async function proponerPCerebro(
  prompt: string,
  deps: { puente: Puente; razonar?: Razonar; senal?: AbortSignal; contenido?: Contenido },
): Promise<Salida | null> {
  const orden = String(prompt ?? '');
  if (orden.trim().length < 4) return null;
  if (orden.length > MAX_ORDEN) return null;
  if (deps.senal?.aborted) return null;
  if (!deps.razonar) return null;

  let info: InfoPC;
  try {
    const r = await deps.puente('/api/pc/info', undefined, 4000);
    if (!r || typeof r !== 'object') return null;
    info = r as InfoPC;
  } catch { return null; }

  if (deps.senal?.aborted) return null;          // pudo cancelarse durante /api/pc/info

  const { sistema, usuario } = construirPrompt(orden, info);
  const s = deps.senal;
  let cortar: (() => void) | null = null;
  const cancelacion = s
    ? new Promise<string>((_, rechazar) => {
        cortar = () => rechazar(new Error('abortado'));
        if (s.aborted) cortar();
        else s.addEventListener('abort', cortar, { once: true });
      })
    : null;
  let texto: string;
  try {
    texto = await (cancelacion ? Promise.race([deps.razonar(sistema, usuario, s), cancelacion]) : deps.razonar(sistema, usuario, s));
  } catch { return null; }
  finally {
    if (cancelacion && s && cortar) s.removeEventListener('abort', cortar);
  }

  const contenido = deps.contenido ?? detectarContenido(orden);
  return interpretar(texto, { contenido });
}

/** C3: conversación no es autorización. La intención viene del usuario, no del JSON. */
export function intencionExplicitaPCerebro(prompt: string): IntentSeguro | null {
  const t = String(prompt || '').normalize('NFC').trim();
  // El contenido literal no participa en el análisis de la instrucción.
  const instruccion = t.split(/(?:contenido|texto)\s*:|que\s+(?:diga|contenga)\s*:/iu)[0]
    .replace(/"[^"\n]*"|«[^»\n]*»|“[^”\n]*”|'[^'\n]*'/g, ' ');
  if (/(?<![\p{L}\p{N}_])(?:no|nunca|jam[aá]s)(?![\p{L}\p{N}_])/iu.test(instruccion)) return null;
  const m = /^(?:¿\s*)?(?:por\s+favor\s+)?(?:(?:pod[eé]s|puedes|podr[ií]as)\s+)?(cre[aá]r?|gener[aá]r?|guard[aá]r?|hac[eé]r?|escrib[ií]r?|lee[ré]?|le[eé]|mostr[aá]r?|list[aá]r?|enumer[aá]r?)(?![\p{L}\p{N}_])\s+([\s\S]+)/iu.exec(instruccion);
  if (!m) return null;
  const verbo = m[1].toLowerCase();
  const resto = m[2];
  const contextoArchivo = /(?<![\p{L}\p{N}_])(?:archivo[s]?|carpeta[s]?|directorio[s]?|escritorio|desktop|documentos|documents|descargas|downloads)(?![\p{L}\p{N}_])/iu.test(resto)
    || /[\p{L}\p{N}_-]+\.[\p{L}\p{N}]{1,10}/u.test(t);
  if (/^(?:list|enumer)/u.test(verbo)) return contextoArchivo ? 'list' : null;
  if (/^(?:le|mostr)/u.test(verbo)) return contextoArchivo ? 'read' : null;
  if (!/(?<![\p{L}\p{N}_])(?:archivo|txt|nota|documento|carpeta|directorio)(?![\p{L}\p{N}_])/iu.test(resto)) return null;
  if (/^(?:cre|gener|hac)/u.test(verbo) && /(?<![\p{L}\p{N}_])(?:carpeta|directorio)(?![\p{L}\p{N}_])/iu.test(resto)) return 'mkdir';
  return 'write';
}

type PedidoPC = { intent: IntentSeguro; carpeta: CarpetaRef | null; nombre: string | null; contenido: Contenido; orden: string; expira: number };
type CampoPC = 'carpeta' | 'nombre' | 'contenido';
function carpetaDeclarada(texto: string): CarpetaRef | null {
  const limpio = texto.replace(/(?:contenido|texto)\s*:[\s\S]*$|que\s+(?:diga|contenga)\s*:[\s\S]*$/iu, '')
    .replace(/"[^"\n]*"|«[^»\n]*»|“[^”\n]*”|'[^'\n]*'/g, ' ');
  const refs = CARPETAS_PERMITIDAS.filter(c => new RegExp('(?<![\\p{L}\\p{N}_])' + ({Desktop:'(?:escritorio|desktop)',Documents:'(?:documentos|documents)',Downloads:'(?:descargas|downloads)'}[c]) + '(?![\\p{L}\\p{N}_])', 'iu').test(limpio));
  return refs.length === 1 ? refs[0] : null;
}
function nombreDeclarado(texto: string): string | null {
  const instruccion = texto.split(/(?:contenido|texto)\s*:|que\s+(?:diga|contenga)\s*:/iu)[0];
  const m = /(?:llamad[oa]|(?:con\s+(?:el\s+)?)?nombre(?:\s+es)?)\s+(?:"([^"\n]+)"|«([^»\n]+)»|“([^”\n]+)”|'([^'\n]+)'|([^\s,;!?]+))/iu.exec(instruccion);
  if (m) return nombreSeguro((m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]).replace(/[.]$/, ''));
  const candidatos = [...instruccion.matchAll(/(?<![\p{L}\p{N}_\\/])([\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+)(?=[\s,;!?]|\.(?:\s|$)|$)/gu)];
  return candidatos.length === 1 ? nombreSeguro(candidatos[0][1]) : null;
}
function campoPendiente(p: PedidoPC): CampoPC | null {
  if (!p.carpeta) return 'carpeta';
  if (!p.nombre && p.intent !== 'list') return 'nombre';
  if (p.intent === 'write' && (p.contenido.tipo === 'ausente' || p.contenido.tipo === 'ambiguo')) return 'contenido';
  return null;
}
/** Estado efímero por sesión. No usa otras conversaciones ni concede permisos. */
export class CerebroSesionPCerebro {
  private pendiente: PedidoPC | null = null;
  limpiar(): void { this.pendiente = null; }
  async resolver(prompt: string, deps: { puente: Puente; senal?: AbortSignal; ahora?: number }): Promise<Salida | null> {
    const ahora = deps.ahora ?? Date.now();
    if (deps.senal?.aborted) { this.limpiar(); return null; }
    if (this.pendiente && this.pendiente.expira <= ahora) this.limpiar();
    const literal = String(prompt || '');
    const texto = literal.trim();
    if (!texto || texto.length > MAX_ORDEN) { this.limpiar(); return null; }
    const intent = intencionExplicitaPCerebro(texto);
    let p: PedidoPC;
    if (intent) {
      p = { intent, carpeta: carpetaDeclarada(texto), nombre: nombreDeclarado(texto), contenido: detectarContenido(literal), orden: literal, expira: ahora + 300_000 };
    } else {
      const previo = this.pendiente;
      if (!previo) return null;
      const campo = campoPendiente(previo);
      p = { ...previo };
      if (campo === 'nombre') {
        const m = /^(?:(?:el\s+)?nombre\s+es\s+|ll[aá]malo\s+)?(?:"([^"\n]+)"|([^"\n]+))$/iu.exec(texto);
        const candidato = m ? nombreSeguro(m[1] ?? m[2]) : null;
        // Sin prefijo sólo aceptamos un token con extensión; no un saludo o prosa.
        if (!candidato || (!/^(?:(?:el\s+)?nombre\s+es|ll[aá]malo)\s/iu.test(texto) && !/^[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+$/u.test(candidato))) { this.limpiar(); return null; }
        p.nombre = candidato;
      } else if (campo === 'carpeta') {
        if (!/^(?:en\s+(?:el\s+|los\s+|las\s+)?)?(?:escritorio|desktop|documentos|documents|descargas|downloads)[.!]?$/iu.test(texto)) { this.limpiar(); return null; }
        p.carpeta = carpetaDeclarada(texto);
      } else if (campo === 'contenido') {
        if (/^(?:vac[ií][oa]|sin\s+contenido)[.!]?$/iu.test(texto)) p.contenido = { tipo: 'vacio' };
        else if (/^(?:contenido|texto)\s*:|^que\s+(?:diga|contenga)\s*:/iu.test(texto) || /^"[^"\n]*"$|^«[^»\n]*»$/u.test(texto)) p.contenido = detectarContenido(literal);
        else { this.limpiar(); return null; }
      } else { this.limpiar(); return null; }
    }
    if (deps.senal?.aborted) { this.limpiar(); return null; }
    const falta = campoPendiente(p);
    if (falta) {
      this.pendiente = p;
      return { tipo: 'aclaracion', pregunta: ({carpeta:'¿En el escritorio, documentos o descargas?',nombre:'¿Con qué nombre?',contenido:'¿Qué texto exacto guardo? Podés indicar contenido: … o sin contenido.'})[falta], regla: 'pendiente-' + falta };
    }
    // Nunca se toman carpeta/nombre/contenido del modelo. Sólo campos del usuario.
    let info: any;
    try { info = await deps.puente('/api/pc/info', undefined, 4000); }
    catch { this.limpiar(); return null; }
    if (deps.senal?.aborted) { this.limpiar(); return null; }
    if (!info || info.ok !== true || typeof info[p.carpeta!.toLowerCase()] !== 'string' || !info[p.carpeta!.toLowerCase()].trim()) {
      this.limpiar(); return { tipo: 'aclaracion', pregunta: 'El puente no confirmó esa carpeta; no ejecuto la acción.', regla: 'carpeta-no-confirmada' };
    }
    this.limpiar();
    return interpretar(JSON.stringify({ tipo: 'accion', intent: p.intent, carpeta: p.carpeta, nombre: p.nombre }), { contenido: p.contenido });
  }
}

/** Cerebro por el transporte existente: cola local compartida + señal del turno. */
export function razonarPorCola(modelo: string, base = 'http://127.0.0.1:11434'): Razonar {
  return async (sistema, usuario, senal) => {
    const r = await fetchInferenciaLocal(`${base.replace(/\/+$/, '')}/api/chat`, {
      method: 'POST',
      signal: senal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: modelo,
        stream: false,
        format: 'json',
        options: { temperature: 0, num_predict: 96, num_ctx: 2048 },
        messages: [
          { role: 'system', content: sistema },
          { role: 'user', content: usuario },
        ],
      }),
    } as RequestInit);
    if (!r.ok) throw new Error(`Ollama HTTP ${r.status}`);
    const j: any = await r.json();
    return String(j?.message?.content ?? '');
  };
}

/** Gancho para pcerebro.ts. Autorización y cancelación ya vienen resueltas. */
export async function enrutarPCerebro(
  prompt: string,
  deps: { puente: Puente; modelo: string; senal?: AbortSignal; contenido?: Contenido },
): Promise<Salida | null> {
  // Sin sesión explícita esta entrada es de un solo turno y nunca clasifica
  // conversaciones como acciones. El ejecutor mantiene la sesión por hilo.
  return new CerebroSesionPCerebro().resolver(prompt, deps);
}

export const PCEREBRO_TOOL_SPEC = {
  name: 'pcerebro_accion',
  pack: 'pc',
  description: 'Ejecuta una acción de archivos en la PC real (leer, listar, crear carpeta, escribir), confinada a Desktop/Documents/Downloads.',
  parameters: {
    type: 'object',
    required: ['intent', 'carpeta'],
    properties: {
      intent: { type: 'string', enum: [...INTENTS_SEGUROS] },
      carpeta: { type: 'string', enum: [...CARPETAS_PERMITIDAS] },
      nombre: { type: 'string', description: 'Nombre simple, sin rutas ni separadores.' },
      contenido: { type: 'string', description: 'Texto a escribir (sólo intent=write).' },
    },
  },
  requires: { pcMode: true },
  cheap: false,
  destructive: true,
} as const;
