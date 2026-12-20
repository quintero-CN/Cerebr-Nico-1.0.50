/** R15-CANAL · rutas de estado, inventario, precalentado y medición local. */
import type express from 'express';
import type { Request, Response } from 'express';
import { crearCanalLocalR15, type CanalLocalR15 } from '../canalLocalR15';
import { getModelProfile } from '../../src/engine/modelTiers';

export interface DepsCanalLocalR15 { ollamaUrl: string; ramGb?: number; }

const canales = new Map<string, CanalLocalR15>();
export function obtenerCanalLocalR15(ollamaUrl: string): CanalLocalR15 {
  const base = ollamaUrl.replace(/\/$/, '');
  let c = canales.get(base);
  if (!c) { c = crearCanalLocalR15(base, { maxConcurrentes: 2, maxCola: 8 }); canales.set(base, c); }
  return c;
}

export function registrarCanalLocalR15(app: express.Express, deps: DepsCanalLocalR15): void {
  const canal = obtenerCanalLocalR15(deps.ollamaUrl);

  app.get("/api/ollama/canal/estado", async (_req: Request, res: Response) => {
    try { return res.json(await canal.estado()); }
    catch (e: any) { return res.status(502).json({ ok: false, error: e?.message || 'No se pudo leer el canal local' }); }
  });

  app.get("/api/ollama/canal/modelos", async (_req: Request, res: Response) => {
    try { return res.json({ ok: true, version: 'R15-CANAL', ...(await canal.inventario()) }); }
    catch (e: any) { return res.status(502).json({ ok: false, error: e?.message || 'No se pudo inventariar' }); }
  });

  app.post("/api/ollama/canal/calentar", async (req: Request, res: Response) => {
    const modelo = String(req.body?.modelo || req.body?.model || '').trim();
    if (!modelo) return res.status(400).json({ ok: false, error: 'Falta modelo' });
    const perfil = getModelProfile(modelo, deps.ramGb);
    const keepAlive = req.body?.keepAlive ?? perfil.keepAlive;
    const numCtx = Number(req.body?.numCtx || perfil.numCtx) || undefined;
    const r = await canal.calentar(modelo, { keepAlive, numCtx, timeoutMs: 120_000 });
    return res.status(r.ok ? 200 : 502).json({ ...r, keepAlive, numCtx, version: 'R15-CANAL' });
  });

  app.post("/api/ollama/canal/medir", async (req: Request, res: Response) => {
    const modelo = String(req.body?.modelo || req.body?.model || '').trim();
    if (!modelo) return res.status(400).json({ ok: false, error: 'Falta modelo' });
    const perfil = getModelProfile(modelo, deps.ramGb);
    const r = await canal.medirStream(modelo, { keepAlive: req.body?.keepAlive ?? perfil.keepAlive, numCtx: Number(req.body?.numCtx || perfil.numCtx) || undefined, timeoutMs: 120_000 });
    return res.status(r.ok ? 200 : 502).json({ ...r, version: 'R15-CANAL' });
  });
}
