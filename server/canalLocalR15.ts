/**
 * canalLocalR15.ts — R15-CANAL · EL MODELO CALIENTE, MEDIDO
 * =========================================================
 * No promete velocidad: la mide. Tres piezas:
 *   · raíces de modelos declaradas (no copiar gigas al sandbox);
 *   · precalentado con el MISMO contexto y keep_alive que usará el turno;
 *   · métricas de tiempo al primer token, total y tokens/s, con p50/p95.
 *
 * LÍMITES: no reemplaza el stream de server.ts ni la cola de inferencia.
 * Es un canal de-control y precalentado para comparar antes/después. El día
 * que las métricas demuestren ganancia, se enchufa al proveedor local.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export interface RaizModelosR15 { ruta: string; origen: string; existe?: boolean; }
export interface ModeloInventarioR15 { nombre: string; formato: string; bytes: number; ruta: string; }
export interface InventarioR15 {
  raices: RaizModelosR15[];
  modelos: ModeloInventarioR15[];
  totalBytes: number;
  truncado: boolean;
  ms: number;
  error?: string;
}
export interface ModeloResidenteR15 { model: string; sizeBytes: number | null; vramBytes: number | null; until: string; }
export interface EstadoPsR15 { vivo: boolean; modelos: ModeloResidenteR15[]; residenteMb: number; muestreadoEn: number; error?: string; }
export interface MuestraR15 {
  tipo: 'calentamiento' | 'medicion' | 'stream';
  modelo: string;
  ruta: string;
  ttftMs: number;
  totalMs: number;
  tokens: number;
  tokensPorSegundo: number;
  ok: boolean;
  error?: string;
  cuando: number;
}
export interface ResumenMetricasR15 {
  muestras: number;
  ttftP50Ms: number;
  ttftP95Ms: number;
  totalP50Ms: number;
  tokensPorSegundoP50: number;
  recientes: MuestraR15[];
}
export interface OpcionesCanalR15 {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  ahora?: () => number;
  maxConcurrentes?: number;
  maxCola?: number;
  timeoutMs?: number;
  ttlPsMs?: number;
  ttlInventarioMs?: number;
}

export function esLoopbackR15(valor: string): boolean {
  try { const u = new URL(valor); return ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(u.hostname.toLowerCase()); } catch { return false; }
}

/** Raíces candidatas, en orden. No toca disco: se testea en seco. */
export function candidatasRaicesModelosR15(env: Record<string, string | undefined>, cwd = process.cwd(), home = os.homedir()): RaizModelosR15[] {
  const out: RaizModelosR15[] = [];
  const add = (ruta: string | undefined, origen: string) => { if (!ruta || !String(ruta).trim()) return; const abs = path.resolve(String(ruta).trim()); if (!out.some(x => x.ruta === abs)) out.push({ ruta: abs, origen }); };
  add(env.CN_MODELOS_DIR, 'CN_MODELOS_DIR');
  add(env.OLLAMA_MODELS, 'OLLAMA_MODELS');
  add(path.join(cwd, 'models'), 'models');
  add(path.join(cwd, 'modelos'), 'modelos');
  add(path.join(home, '.ollama', 'models'), 'ollama-home');
  add(path.join(cwd, '.ollama', 'models'), 'ollama-cwd');
  return out;
}

const SALTAR = new Set(['node_modules', '.git', 'dist', 'build', 'src', 'vendor', '.cache', 'temp', '.r14-backup', 'blobs']);
const EXT = new Set(['.gguf', '.safetensors', '.onnx', '.bin']);
const MAX_MODELOS = 200;
const MAX_ENTRADAS = 6000;
const PRESUPUESTO_MS = 700;

async function modeloOllamaR15(ruta: string, raiz: RaizModelosR15): Promise<ModeloInventarioR15 | null> {
  const base = path.join(raiz.ruta, 'manifests');
  const rel = path.relative(base, ruta);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  const partes = rel.split(path.sep).filter(Boolean);
  if (partes.length < 3) return null;
  const tag = partes[partes.length - 1]; const nombre = partes[partes.length - 2];
  if (!nombre || !tag) return null;
  let bytes = 0;
  try {
    const j = JSON.parse(await fs.readFile(ruta, 'utf8'));
    for (const capa of Array.isArray(j?.layers) ? j.layers : []) {
      if (Number.isFinite(Number(capa?.size))) bytes += Number(capa.size);
    }
  } catch {}
  return { nombre: `${nombre}:${tag}`, formato: 'ollama', bytes, ruta };
}

async function recorrerRaiz(raiz: RaizModelosR15, deadline: number): Promise<{ modelos: ModeloInventarioR15[]; truncado: boolean; error?: string }> {
  const modelos: ModeloInventarioR15[] = [];
  let entradas = 0, truncado = false;
  const pila: Array<{ dir: string; prof: number }> = [{ dir: raiz.ruta, prof: 0 }];
  while (pila.length) {
    if (Date.now() > deadline || entradas > MAX_ENTRADAS || modelos.length >= MAX_MODELOS) { truncado = true; break; }
    const { dir, prof } = pila.pop()!;
    let hijos: any[];
    try { hijos = await fs.readdir(dir, { withFileTypes: true }); } catch (e: any) { if (prof === 0) return { modelos, truncado, error: e?.message || 'No se pudo leer la raíz' }; continue; }
    for (const h of hijos) {
      entradas++;
      const ruta = path.join(dir, h.name);
      if (h.isDirectory()) { if (prof < 5 && !SALTAR.has(h.name)) pila.push({ dir: ruta, prof: prof + 1 }); continue; }
      if (!h.isFile()) continue;
      const deOllama = await modeloOllamaR15(ruta, raiz);
      if (deOllama) {
        modelos.push(deOllama);
        if (modelos.length >= MAX_MODELOS) { truncado = true; break; }
        continue;
      }
      const ext = path.extname(h.name).toLowerCase();
      let formato = '';
      if (EXT.has(ext)) formato = ext.slice(1);
      else if (path.basename(path.dirname(ruta)) === 'blobs' && /^[a-f0-9]{12,}$/i.test(h.name)) formato = 'ollama-blob';
      if (!formato) continue;
      let bytes = 0; try { bytes = (await fs.stat(ruta)).size; } catch {}
      modelos.push({ nombre: h.name.replace(ext, ''), formato, bytes, ruta });
      if (modelos.length >= MAX_MODELOS) { truncado = true; break; }
    }
  }
  return { modelos, truncado };
}

/** Inventario acotado: no lee el contenido de los pesos ni sigue enlaces. */
export async function inventariarModelosR15(env: Record<string, string | undefined> = process.env, cwd = process.cwd(), home = os.homedir()): Promise<InventarioR15> {
  const inicio = Date.now();
  const raices = candidatasRaicesModelosR15(env, cwd, home);
  const deadline = inicio + PRESUPUESTO_MS;
  const modelos: ModeloInventarioR15[] = [];
  let truncado = false; let error: string | undefined;
  for (const r of raices) {
    try { await fs.access(r.ruta); r.existe = true; } catch { r.existe = false; continue; }
    const sub = await recorrerRaiz(r, deadline);
    modelos.push(...sub.modelos); truncado = truncado || sub.truncado; error = error || sub.error;
    if (modelos.length >= MAX_MODELOS) { truncado = true; break; }
  }
  const vistos = new Set<string>(); const unicos = modelos.filter(m => { const k = m.ruta.toLowerCase(); if (vistos.has(k)) return false; vistos.add(k); return true; });
  return { raices, modelos: unicos, totalBytes: unicos.reduce((n, m) => n + m.bytes, 0), truncado, ms: Date.now() - inicio, ...(error ? { error } : {}) };
}

export function percentilR15(valores: number[], p: number): number {
  if (!valores.length) return 0;
  const s = [...valores].filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return 0;
  const i = (s.length - 1) * Math.max(0, Math.min(1, p));
  const lo = Math.floor(i), hi = Math.ceil(i);
  return Math.round((s[lo] + (s[hi] - s[lo]) * (i - lo)) * 100) / 100;
}

export function resumirMetricasR15(muestras: MuestraR15[]): ResumenMetricasR15 {
  const ttft = muestras.map(m => m.ttftMs).filter(n => n > 0);
  const total = muestras.map(m => m.totalMs).filter(n => n > 0);
  const tps = muestras.map(m => m.tokensPorSegundo).filter(n => n > 0);
  return { muestras: muestras.length, ttftP50Ms: percentilR15(ttft, .5), ttftP95Ms: percentilR15(ttft, .95), totalP50Ms: percentilR15(total, .5), tokensPorSegundoP50: percentilR15(tps, .5), recientes: muestras.slice(-20) };
}

export class CanalLocalR15 {
  private baseUrl: string; private fetchImpl: typeof fetch; private ahora: () => number;
  private maxConcurrentes: number; private maxCola: number; private timeoutMs: number;
  private ttlPsMs: number; private ttlInventarioMs: number;
  private activos = 0; private cola: Array<{ fn: () => Promise<any>; resolve: (v: any) => void; reject: (e: any) => void }> = [];
  private psCache: EstadoPsR15 | null = null; private inventarioCache: { en: number; valor: InventarioR15 } | null = null;
  private muestras: MuestraR15[] = [];

  constructor(opciones: OpcionesCanalR15) {
    if (!esLoopbackR15(opciones.baseUrl)) throw new Error('R15-CANAL solo habla con loopback (127.0.0.1/localhost/::1).');
    this.baseUrl = opciones.baseUrl.replace(/\/$/, '');
    this.fetchImpl = opciones.fetchImpl || globalThis.fetch;
    this.ahora = opciones.ahora || Date.now;
    this.maxConcurrentes = Math.max(1, Math.min(8, opciones.maxConcurrentes ?? 2));
    this.maxCola = Math.max(0, Math.min(64, opciones.maxCola ?? 8));
    this.timeoutMs = Math.max(1000, opciones.timeoutMs ?? 300_000);
    this.ttlPsMs = Math.max(0, opciones.ttlPsMs ?? 2000);
    this.ttlInventarioMs = Math.max(0, opciones.ttlInventarioMs ?? 30_000);
    if (typeof this.fetchImpl !== 'function') throw new Error('R15-CANAL necesita fetch. Node 18+ o un fetch inyectado.');
  }

  private ejecutar<T>(fn: () => Promise<T>): Promise<T> {
    if (this.activos < this.maxConcurrentes) return this.correr(fn);
    if (this.cola.length >= this.maxCola) return Promise.reject(new Error('R15-CANAL: cola llena; se rechaza antes de saturar la máquina.'));
    return new Promise<T>((resolve, reject) => this.cola.push({ fn, resolve, reject }));
  }
  private async correr<T>(fn: () => Promise<T>): Promise<T> {
    this.activos++;
    try { return await fn(); } finally { this.activos--; const n = this.cola.shift(); if (n) void this.correr(n.fn).then(n.resolve, n.reject); }
  }

  private async pedirJson(ruta: string, payload: any, timeoutMs = this.timeoutMs): Promise<{ ok: boolean; status: number; data: any; totalMs: number; error?: string }> {
    const inicio = this.ahora(); const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await this.fetchImpl(this.baseUrl + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctrl.signal });
      const texto = await res.text(); let data: any = {}; try { data = texto ? JSON.parse(texto) : {}; } catch { data = { crudo: texto.slice(0, 400) }; }
      const detalle = String(data?.error ?? data?.message ?? '').trim().slice(0, 240);
      return { ok: res.ok, status: res.status, data, totalMs: this.ahora() - inicio, ...(res.ok ? {} : { error: `HTTP ${res.status}${detalle ? `: ${detalle}` : ''}` }) };
    } catch (e: any) { return { ok: false, status: 0, data: {}, totalMs: this.ahora() - inicio, error: e?.message || String(e) }; } finally { clearTimeout(t); }
  }

  async estadoPs(forzar = false): Promise<EstadoPsR15> {
    const ahora = this.ahora();
    if (!forzar && this.psCache && ahora - this.psCache.muestreadoEn < this.ttlPsMs) return this.psCache;
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await this.fetchImpl(this.baseUrl + '/api/ps', { signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json(); const lista = Array.isArray(data?.models) ? data.models : [];
      const modelos: ModeloResidenteR15[] = lista.map((m: any) => ({
        model: String(m?.model ?? m?.name ?? ''), sizeBytes: Number.isFinite(Number(m?.size)) ? Number(m.size) : null,
        vramBytes: Number.isFinite(Number(m?.size_vram)) ? Number(m.size_vram) : null,
        until: String(m?.expires_at ?? m?.until ?? '')
      })).filter((m: ModeloResidenteR15) => m.model);
      const out: EstadoPsR15 = { vivo: true, modelos, residenteMb: Math.round(modelos.reduce((n, m) => n + (m.sizeBytes || 0), 0) / 1048576), muestreadoEn: ahora };
      this.psCache = out; return out;
    } catch (e: any) {
      const out: EstadoPsR15 = { vivo: false, modelos: [], residenteMb: 0, muestreadoEn: ahora, error: e?.message || 'Ollama no respondió a /api/ps' };
      this.psCache = out; return out;
    } finally { clearTimeout(t); }
  }

  estaCargado(estado: EstadoPsR15, modelo: string): boolean {
    const base = (m: string) => m.replace(/:latest$/, '').toLowerCase();
    return estado.modelos.some(m => base(m.model) === base(modelo));
  }

  async calentar(modelo: string, opciones: { keepAlive?: string | number; numCtx?: number; timeoutMs?: number; pensar?: boolean } = {}): Promise<{ ok: boolean; modelo: string; ms: number; yaCargado: boolean; error?: string }> {
    const inicio = this.ahora();
    const keep = opciones.keepAlive ?? '30m';
    const payload: any = { model: modelo, prompt: '', stream: false, keep_alive: keep };
    if (opciones.numCtx) payload.options = { num_ctx: opciones.numCtx };
    const r = await this.ejecutar(() => this.pedirJson('/api/generate', payload, opciones.timeoutMs ?? this.timeoutMs));
    const ms = this.ahora() - inicio;
    this.registrar({ tipo: 'calentamiento', modelo, ruta: '/api/generate', ttftMs: 0, totalMs: ms, tokens: 0, tokensPorSegundo: 0, ok: r.ok, ...(r.error ? { error: r.error } : {}), cuando: this.ahora() });
    this.psCache = null;
    return { ok: r.ok, modelo, ms, yaCargado: false, ...(r.ok ? {} : { error: r.error }) };
  }

  async asegurarModelo(modelo: string, opciones: { keepAlive?: string | number; numCtx?: number; timeoutMs?: number; forzar?: boolean } = {}): Promise<{ ok: boolean; modelo: string; yaCargado: boolean; ms: number; error?: string }> {
    if (/-cloud|:cloud|cloud\b/i.test(modelo)) return { ok: true, modelo, yaCargado: false, ms: 0 };
    const ps = await this.estadoPs();
    if (!opciones.forzar && ps.vivo && this.estaCargado(ps, modelo)) return { ok: true, modelo, yaCargado: true, ms: 0 };
    const r = await this.calentar(modelo, opciones);
    return { ok: r.ok, modelo, yaCargado: false, ms: r.ms, ...(r.error ? { error: r.error } : {}) };
  }

  async inventario(): Promise<InventarioR15> {
    const ahora = this.ahora();
    if (this.inventarioCache && ahora - this.inventarioCache.en < this.ttlInventarioMs) return this.inventarioCache.valor;
    const valor = await inventariarModelosR15(); this.inventarioCache = { en: ahora, valor }; return valor;
  }

  async estado() {
    const [ps, inv] = await Promise.all([this.estadoPs(true), this.inventario()]);
    return { ok: true, version: 'R15-CANAL', baseUrl: this.baseUrl, ps, inventario: { raices: inv.raices, modelos: inv.modelos.slice(0, 50), totalBytes: inv.totalBytes, truncado: inv.truncado, ms: inv.ms }, metricas: resumirMetricasR15(this.muestras), cola: { activos: this.activos, pendientes: this.cola.length, maxConcurrentes: this.maxConcurrentes, maxCola: this.maxCola } };
  }

  async medir(modelo: string, opciones: { keepAlive?: string | number; numCtx?: number } = {}): Promise<{ ok: boolean; modelo: string; calentamientoMs: number; ttftMs: number; totalMs: number; tokensPorSegundo: number; respuesta: string; error?: string }> {
    const cal = await this.asegurarModelo(modelo, { ...opciones, forzar: true });
    if (!cal.ok) return { ok: false, modelo, calentamientoMs: cal.ms, ttftMs: 0, totalMs: cal.ms, tokensPorSegundo: 0, respuesta: '', error: cal.error };
    const inicio = this.ahora();
    const r = await this.pedirJson('/api/generate', { model: modelo, prompt: 'Responde solo: ok', stream: false, keep_alive: opciones.keepAlive ?? '30m', options: { num_predict: 2, ...(opciones.numCtx ? { num_ctx: opciones.numCtx } : {}) } }, 120_000);
    // Esta medición es no-stream: no se inventa TTFT. El TTFT real se mide en el stream.
    const respuesta = String(r.data?.response || ''); const evalCount = Number(r.data?.eval_count || 0); const total = this.ahora() - inicio;
    const tps = evalCount > 0 && total > 0 ? Math.round((evalCount / (total / 1000)) * 100) / 100 : 0;
    this.registrar({ tipo: 'medicion', modelo, ruta: '/api/generate', ttftMs: 0, totalMs: total, tokens: evalCount, tokensPorSegundo: tps, ok: r.ok, ...(r.error ? { error: r.error } : {}), cuando: this.ahora() });
    return { ok: r.ok, modelo, calentamientoMs: cal.ms, ttftMs: 0, totalMs: total, tokensPorSegundo: tps, respuesta, ...(r.ok ? {} : { error: r.error }) };
  }

  /** Mide TTFT de verdad: lee el stream NDJSON y marca el primer trozo con contenido. */
  async medirStream(modelo: string, opciones: { keepAlive?: string | number; numCtx?: number; timeoutMs?: number; pensar?: boolean } = {}): Promise<{ ok: boolean; modelo: string; calentamientoMs: number; ttftMs: number; totalMs: number; tokens: number; tokensPorSegundo: number; respuesta: string; error?: string }> {
    const cal = await this.asegurarModelo(modelo, opciones);
    if (!cal.ok) return { ok: false, modelo, calentamientoMs: cal.ms, ttftMs: 0, totalMs: cal.ms, tokens: 0, tokensPorSegundo: 0, respuesta: '', error: cal.error };
    const inicio = this.ahora(); const ctrl = new AbortController(); const timeout = Math.max(1000, opciones.timeoutMs ?? this.timeoutMs);
    const t = setTimeout(() => ctrl.abort(), timeout); let ttft = 0, texto = '';
    try {
      const salida = await this.ejecutar(async () => {
        const res = await this.fetchImpl(this.baseUrl + '/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal, body: JSON.stringify({ model: modelo, messages: [{ role: 'system', content: 'Responde en una sola palabra, sin explicar.' }, { role: 'user', content: 'Responde solo: ok' }], stream: true, keep_alive: opciones.keepAlive ?? '30m', ...(opciones.pensar === true ? {} : { think: false }), options: { num_predict: 8, ...(opciones.numCtx ? { num_ctx: opciones.numCtx } : {}) } }) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const cuerpo: any = (res as any).body;
        if (!cuerpo || typeof cuerpo.getReader !== 'function') throw new Error('La respuesta no trae stream legible');
        const lector = cuerpo.getReader(); const dec = new TextDecoder(); let buf = ''; let primero = 0, ultimo = 0, evalCount = 0, evalDurationNs = 0, textoInterno = '', huboPensamiento = false;
        for (;;) {
          const { done, value } = await lector.read(); if (done) break;
          const ahora = this.ahora(); buf += dec.decode(value, { stream: true });
          let corte = -1;
          while ((corte = buf.indexOf('\n')) >= 0) {
            const linea = buf.slice(0, corte).trim(); buf = buf.slice(corte + 1); if (!linea) continue;
            let o: any; try { o = JSON.parse(linea); } catch { continue; }
            const contenido = String(o?.message?.content || o?.response || '');
            const pensamiento = String(o?.message?.thinking || o?.thinking || '');
            const trozo = contenido || pensamiento;
            if (trozo) { if (!primero) { primero = ahora; ttft = Math.max(1, ahora - inicio); } ultimo = ahora; if (contenido) textoInterno += contenido; if (pensamiento) huboPensamiento = true; }
            if (Number.isFinite(Number(o?.eval_count))) evalCount = Number(o.eval_count);
            if (Number.isFinite(Number(o?.eval_duration)) && Number(o.eval_duration) > 0) evalDurationNs = Number(o.eval_duration);
          }
        }
        const total = this.ahora() - inicio;
        if (!primero && evalCount <= 0) throw new Error('El stream terminó sin contenido; no se puede medir TTFT');
        // Fuente primaria: eval_duration de Ollama. Si no vino, se usa el
        // tiempo desde el primer token; nunca un denominador de 1 ms.
        const generacion = evalDurationNs > 0 ? evalDurationNs / 1e6 : Math.max(1, total - (primero ? ttft : 0));
        const tps = evalCount > 0 ? Math.round((evalCount / (generacion / 1000)) * 100) / 100 : 0;
        return { total, evalCount, evalDurationNs, tps, textoInterno, huboPensamiento, sinTTFT: !primero };
      });
      texto = salida.textoInterno;
      this.registrar({ tipo: 'stream', modelo, ruta: '/api/chat', ttftMs: ttft, totalMs: salida.total, tokens: salida.evalCount, tokensPorSegundo: salida.tps, ok: true, cuando: this.ahora() });
      const aviso = salida.sinTTFT
        ? 'El stream no expuso el primer token; se midieron tokens sobre el total, sin TTFT.'
        : (salida.huboPensamiento && !texto ? 'El modelo emitió pensamiento pero no contenido con num_predict=8; el TTFT y los tokens sí se midieron.' : undefined);
      return { ok: true, modelo, calentamientoMs: cal.ms, ttftMs: ttft, totalMs: salida.total, tokens: salida.evalCount, tokensPorSegundo: salida.tps, respuesta: texto, ...(aviso ? { aviso } : {}) };
    } catch (e: any) {
      const total = this.ahora() - inicio; const error = e?.name === 'AbortError' ? 'Timeout esperando el stream' : (e?.message || String(e));
      this.registrar({ tipo: 'stream', modelo, ruta: '/api/chat', ttftMs: ttft, totalMs: total, tokens: 0, tokensPorSegundo: 0, ok: false, error, cuando: this.ahora() });
      return { ok: false, modelo, calentamientoMs: cal.ms, ttftMs: ttft, totalMs: total, tokens: 0, tokensPorSegundo: 0, respuesta: texto, error };
    } finally { clearTimeout(t); }
  }

  registrar(m: MuestraR15): void { this.muestras.push(m); if (this.muestras.length > 100) this.muestras.shift(); }
  metricas(): ResumenMetricasR15 { return resumirMetricasR15(this.muestras); }
  cerrar(): void { this.cola.splice(0).forEach(x => x.reject(new Error('R15-CANAL cerrado'))); this.psCache = null; this.inventarioCache = null; }
}

export function crearCanalLocalR15(baseUrl: string, opciones: Omit<OpcionesCanalR15, 'baseUrl'> = {}): CanalLocalR15 {
  return new CanalLocalR15({ baseUrl, ...opciones });
}
