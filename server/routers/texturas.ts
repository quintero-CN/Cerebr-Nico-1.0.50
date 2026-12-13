import fs from "node:fs";
import path from "node:path";
import type { Express } from "express";
import { generarTextura, prepararTextura, AVISO_TEXTURAS, GUIA_RENDER, MANUAL_TEXTURAS } from "../../src/engine/texturas";
import { rutaConExtensionReal } from "../../src/engine/imageGen";

export function registrarTexturas(app: Express, deps: { autorizado: (req: any) => boolean; resolver: (rel: string) => string; generar?: typeof generarTextura }) {
  app.get("/api/engine/texturas/manual", (_req, res) => res.json({ ok: true, aviso: AVISO_TEXTURAS, pasos: GUIA_RENDER, manual: MANUAL_TEXTURAS, version: "R47" }));
  app.post("/api/engine/texturas", async (req, res) => {
    if (!deps.autorizado(req)) return res.status(401).json({ ok: false, error: "No autorizado para escribir en el proyecto." });
    let p: ReturnType<typeof prepararTextura>;
    let raiz: string;
    try { p = prepararTextura(req.body ?? {}); raiz = deps.resolver("."); }
    catch (e: any) { return res.status(400).json({ ok: false, error: e.message }); }
    const ctrl = new AbortController();
    const cerrar = () => { if (!res.writableEnded) ctrl.abort(); };
    res.on("close", cerrar);
    try {
      const r = await (deps.generar ?? generarTextura)(req.body ?? {}, { senal: ctrl.signal });
      if (!r.ok || !r.bytes) return res.status(502).json({ ok: false, error: r.error, fallos: r.fallos, advertencias: r.advertencias });
      if (deps.resolver(".") !== raiz) return res.status(409).json({ ok: false, error: "Cambió el proyecto durante la generación; no se escribió en ninguna obra." });
      const ruta = rutaConExtensionReal(p.salida, r.bytes).ruta;
      const abs = deps.resolver(ruta);
      if (path.relative(raiz, abs).replaceAll("\\", "/") !== ruta) throw new Error("Ruta fuera de la obra actual.");
      // El resolver valida rutas lógicas, no enlaces físicos: no seguirlos al escribir.
      let dir = raiz;
      for (const parte of ruta.split("/").slice(0, -1)) {
        dir = path.join(dir, parte);
        try { if (fs.lstatSync(dir).isSymbolicLink()) throw new Error("No se escribe una textura a través de enlaces simbólicos."); }
        catch (e: any) { if (e.code !== "ENOENT") throw e; }
      }
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      // No sobrescribe materiales existentes, incluidos enlaces en el destino.
      fs.writeFileSync(abs, r.bytes, { flag: "wx" });
      return res.json({ ok: true, ruta, tipoMime: r.tipoMime, bytes: r.bytes.length, proveedor: r.proveedor, modeloUsado: r.modeloUsado, seed: r.seed, prompt: p.prompt, ms: r.ms, advertencias: r.advertencias, fallos: r.fallos, materialCompleto: false });
    } catch (e: any) { return res.status(e.code === "EEXIST" ? 409 : 500).json({ ok: false, error: e.code === "EEXIST" ? "Ya existe esa textura; elige otro nombre. No se sobrescribió." : e.message }); }
    finally { res.off("close", cerrar); }
  });
}
