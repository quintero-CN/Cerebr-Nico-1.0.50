import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import type express from "express";

export function comandoAbrirCarpeta(plataforma: string, ruta: string): { comando: string; args: string[] } {
  if (plataforma === "win32") return { comando: "explorer.exe", args: [ruta] };
  if (plataforma === "darwin") return { comando: "open", args: [ruta] };
  return { comando: "xdg-open", args: [ruta] };
}
export function medirCarpeta(dir: string): { archivos: number; bytes: number } {
  let archivos = 0, bytes = 0;
  const recorrer = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isSymbolicLink()) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) recorrer(p);
      else if (e.isFile()) { archivos++; bytes += fs.statSync(p).size; }
    }
  };
  if (fs.existsSync(dir)) recorrer(dir);
  return { archivos, bytes };
}
export function dentroDeRaiz(raiz: string, candidata: string): boolean {
  const rel = path.relative(path.resolve(raiz), path.resolve(candidata));
  return rel === "" || (!path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep));
}
/** Rechaza symlinks/junctions hacia fuera, también en ancestros de la carpeta. */
export function validarCarpeta(raiz: string, ruta: string): void {
  if (!dentroDeRaiz(raiz, ruta)) throw new Error("La carpeta del cerebro salió de la raíz de datos.");
  let actual = path.resolve(ruta), root = path.resolve(raiz);
  while (path.relative(root, actual) !== "") {
    if (fs.existsSync(actual) && fs.lstatSync(actual).isSymbolicLink()) throw new Error("La carpeta del cerebro no puede ser un enlace.");
    actual = path.dirname(actual);
  }
  if (fs.existsSync(ruta) && !fs.statSync(ruta).isDirectory()) throw new Error("La ruta del cerebro no es una carpeta.");
}
export function carpetaDelCerebro(raizDatos: string): string { return path.join(raizDatos, ".cerebro-db"); }
export async function consultarMotor(url: string): Promise<{ vivo: boolean; almacen?: string }> {
  try {
    const r = await fetch(`${url.replace(/\/$/, "")}/health`, { signal: AbortSignal.timeout(900) });
    if (!r.ok) return { vivo: false };
    const d = await r.json();
    return { vivo: d.ok === true, almacen: typeof d.almacen === "string" ? d.almacen : undefined };
  } catch { return { vivo: false }; }
}
export async function motorVivo(url: string): Promise<boolean> { return (await consultarMotor(url)).vivo; }
export function ejecutarApertura(comando: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const hijo = spawn(comando, args, { detached: true, stdio: "ignore", shell: false });
    hijo.once("error", reject);
    hijo.once("spawn", () => { hijo.unref(); resolve(); });
  });
}
interface Opciones {
  raizDatos: string;
  motorUrl?: string;
  autorizado: (req: express.Request) => boolean;
  ejecutar?: (comando: string, args: string[]) => Promise<void>;
  probarMotor?: (url: string) => Promise<{ vivo: boolean; almacen?: string }>;
}
export function registerCerebroDb(app: express.Express, o: Opciones): void {
  const motorUrl = o.motorUrl || "http://127.0.0.1:5103";
  const estado = async () => {
    const motor = await (o.probarMotor || consultarMotor)(motorUrl);
    const ruta = motor.almacen ? path.dirname(path.resolve(motor.almacen)) : carpetaDelCerebro(o.raizDatos);
    validarCarpeta(o.raizDatos, ruta);
    return { ruta, existe: fs.existsSync(ruta), ...medirCarpeta(ruta), motor: { url: motorUrl, vivo: motor.vivo, sincronizado: motor.vivo && !!motor.almacen } };
  };
  app.get("/api/cerebro-db/estado", async (req, res) => {
    if (!o.autorizado(req)) return res.status(401).json({ error: "Acceso no autorizado." });
    try { return res.json(await estado()); }
    catch (e: any) { return res.status(500).json({ error: String(e?.message || e) }); }
  });
  app.post("/api/cerebro-db/abrir", async (req, res) => {
    if (!o.autorizado(req)) return res.status(401).json({ error: "Acceso no autorizado." });
    const origin = req.get("origin");
    if (origin) {
      try { if (new URL(origin).host !== req.get("host")) return res.status(403).json({ error: "Origen ajeno a la IDE." }); }
      catch { return res.status(403).json({ error: "Origen inválido." }); }
    }
    try {
      // La ruta viene del motor o de la raíz del servidor, NUNCA de req.body.
      const d = await estado();
      fs.mkdirSync(d.ruta, { recursive: true });
      validarCarpeta(o.raizDatos, d.ruta);
      const { comando, args } = comandoAbrirCarpeta(process.platform, d.ruta);
      await (o.ejecutar || ejecutarApertura)(comando, args);
      return res.json({ ok: true, estado: { ...d, existe: true } });
    } catch (e: any) {
      return res.status(500).json({ error: "No se pudo abrir la carpeta: " + String(e?.message || e) });
    }
  });
}
