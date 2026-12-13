import fs from "node:fs";
import path from "node:path";
import type express from "express";
/** Interruptor de FORJA, no una concesión de permisos ni un apagado del sandbox. */
export class CreadorEnCaliente {
  private activo = true;
  constructor(private archivo: string) {
    if (fs.existsSync(archivo)) {
      try { this.activo = JSON.parse(fs.readFileSync(archivo, "utf8")).activo === true; }
      catch { this.activo = false; }
    }
  }
  habilitado() { return this.activo; }
  cambiar(activo: boolean) {
    fs.mkdirSync(path.dirname(this.archivo), { recursive: true });
    const tmp = this.archivo + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify({ activo }), "utf8");
    fs.renameSync(tmp, this.archivo);
    this.activo = activo;
  }
}
export function registrarCreadorEnCaliente(app: express.Express, estado: CreadorEnCaliente,
  autorizado: (req: express.Request) => boolean) {
  app.get("/api/extensions/creador-estado", (_req, res) => res.json({ activo: estado.habilitado() }));
  app.post("/api/extensions/creador-estado", (req, res) => {
    if (!autorizado(req)) return res.status(401).json({ error: "Acceso no autorizado." });
    if (typeof req.body?.activo !== "boolean") return res.status(400).json({ error: "Se requiere activo booleano." });
    try { estado.cambiar(req.body.activo); return res.json({ ok: true, activo: estado.habilitado() }); }
    catch { return res.status(500).json({ error: "No se pudo guardar el interruptor." }); }
  });
}
