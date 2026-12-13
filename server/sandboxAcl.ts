import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import type express from "express";

/**
 * sandboxAcl.ts — BROKER DE EJECUCIÓN CONFINADA (Windows)
 * =======================================================
 * La regla de la casa: no se anuncia un sandbox que no se probó. Este módulo es
 * la mitad TypeScript del broker; la mitad nativa (token restringido + Job Object
 * + ACL acotada) está en `scripts/sandbox-acl.ps1`.
 *
 * Ciclo real:
 *   - `probar()` ejecuta la PRUEBA del script (escribe dentro: debe poder;
 *     escribe fuera: debe fallar). Solo si ambas cosas son ciertas se marca
 *     `disponible`.
 *   - `ejecutar()` se niega si la prueba no pasó, si la plataforma no es Windows
 *     o si la política rechaza la solicitud. Nunca «cae» al ejecutor sin confinar
 *     en silencio: devuelve el motivo.
 *   - `networkRestricted` es SIEMPRE false: las ACL de archivos no bloquean red y
 *     no hay capa WFP/AppContainer implementada. Se dice, no se disimula.
 */

export type Perfil = "read-only" | "workspace-write" | "full";

export interface Solicitud {
  executable: string;
  argv?: string[];
  cwd: string;
  profile: Perfil;
  timeoutMs?: number;
}

export interface Contexto {
  raices: string[];
  plataforma?: NodeJS.Platform;
}

export interface PlanEjecucion {
  ok: boolean;
  motivo?: string;
  perfil?: Perfil;
  ejecutable?: string;
  argv?: string[];
  cwd?: string;
  timeoutMs?: number;
  confinado?: boolean;
}

export const PERFILES: Record<Perfil, { lectura: string; escritura: string; aprobacion: string }> = {
  "read-only": { lectura: "workspace + toolchain", escritura: "temporal privado (no workspace)", aprobacion: "concesión explícita" },
  "workspace-write": { lectura: "workspace + toolchain", escritura: "workspace + temporal privado", aprobacion: "concesión explícita" },
  full: { lectura: "permisos del usuario", escritura: "permisos del usuario", aprobacion: "confirmación por ejecución; aviso «sin sandbox»" },
};

const NOMBRE_OK = /^[A-Za-z0-9._-]+$/;
const LIMITE_ARGV = 64, LIMITE_ARG = 4096, LIMITE_LINEA = 16000;

function dentroDe(raiz: string, candidato: string): boolean {
  const rel = path.relative(path.resolve(raiz), path.resolve(candidato));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

/** Política pura: sin fs salvo las comprobaciones de existencia que se piden. */
export function evaluarSolicitud(sol: Solicitud, ctx: Contexto): PlanEjecucion {
  const plataforma = ctx.plataforma || process.platform;
  if (plataforma !== "win32") return { ok: false, motivo: "el confinamiento ACL solo está implementado para Windows" };
  if (!sol || typeof sol !== "object") return { ok: false, motivo: "solicitud inválida" };
  if (!PERFILES[sol.profile]) return { ok: false, motivo: "perfil desconocido" };
  const exe = String(sol.executable || "");
  if (!exe) return { ok: false, motivo: "falta el ejecutable" };
  if (/[\0\r\n]/.test(exe)) return { ok: false, motivo: "ejecutable inválido" };
  // El ejecutable se nombra, no se compone: sin shell, sin metacaracteres.
  const base = path.basename(exe).replace(/\.exe$/i, "");
  if (!NOMBRE_OK.test(base)) return { ok: false, motivo: "nombre de ejecutable no permitido" };
  if (path.isAbsolute(exe) && !ctx.raices.some(r => dentroDe(r, exe))) {
    return { ok: false, motivo: "el ejecutable está fuera de las raíces autorizadas" };
  }
  const argv = Array.isArray(sol.argv) ? sol.argv.map(String) : [];
  if (argv.length > LIMITE_ARGV) return { ok: false, motivo: "demasiados argumentos" };
  for (const a of argv) {
    if (a.length > LIMITE_ARG) return { ok: false, motivo: "argumento demasiado largo" };
    if (/[\0\r\n]/.test(a)) return { ok: false, motivo: "argumento con caracteres de control" };
  }
  const cwd = String(sol.cwd || "");
  if (!cwd || !ctx.raices.some(r => dentroDe(r, cwd))) return { ok: false, motivo: "el directorio de trabajo está fuera del workspace" };
  const timeoutMs = Math.min(Math.max(Number(sol.timeoutMs) || 30000, 1000), 600000);
  const linea = [exe, ...argv].join(" ");
  if (linea.length > LIMITE_LINEA) return { ok: false, motivo: "línea de comando demasiado larga" };
  if (sol.profile === "full" && (sol as { confirmar?: boolean }).confirmar !== true) {
    return { ok: false, motivo: "el perfil full exige confirmación por ejecución (sin sandbox)" };
  }
  return { ok: true, perfil: sol.profile, ejecutable: exe, argv, cwd: path.resolve(cwd), timeoutMs, confinado: sol.profile !== "full" };
}

/** Reglas de cita de Windows (la misma que usa CreateProcess con CommandLineToArgvW). */
export function citarWindows(arg: string): string {
  if (arg === "") return '""';
  if (!/[\s"]/.test(arg)) return arg;
  let out = '"', barras = 0;
  for (const ch of arg) {
    if (ch === "\\") { barras++; continue; }
    if (ch === '"') { out += "\\".repeat(barras * 2 + 1) + '"'; barras = 0; continue; }
    out += "\\".repeat(barras) + ch; barras = 0;
  }
  return out + "\\".repeat(barras * 2) + '"';
}

export interface EstadoAcl {
  disponible: boolean;
  probado: boolean;
  motivo?: string;
  isolation: { tokenRestricted: boolean; jobAssigned: boolean; aclVerified: boolean; networkRestricted: false };
  insideWrite?: boolean;
  outsideBlocked?: boolean;
  cuando?: string;
}

const SIN_PRUEBA: EstadoAcl = {
  disponible: false, probado: false, motivo: "no se ejecutó la prueba de confinamiento",
  isolation: { tokenRestricted: false, jobAssigned: false, aclVerified: false, networkRestricted: false },
};

export class BrokerAcl {
  private estadoActual: EstadoAcl = SIN_PRUEBA;
  private script: string;
  constructor(private raizInstalacion: string, private deps: { plataforma?: NodeJS.Platform; spawn?: typeof spawnSync } = {}) { this.script = path.join(raizInstalacion, "scripts", "sandbox-acl.ps1"); }

  estado(): EstadoAcl { return { ...this.estadoActual, isolation: { ...this.estadoActual.isolation } }; }

  /** Ejecuta la prueba REAL en Windows. En otra plataforma informa y no finge. */
  probar(): EstadoAcl {
    if ((this.deps.plataforma ?? process.platform) !== "win32") {
      this.estadoActual = { ...SIN_PRUEBA, probado: true, motivo: "plataforma no Windows: el broker no puede probarse acá", cuando: new Date().toISOString() };
      return this.estado();
    }
    if (!fs.existsSync(this.script)) {
      this.estadoActual = { ...SIN_PRUEBA, probado: true, motivo: "no se encontró scripts/sandbox-acl.ps1", cuando: new Date().toISOString() };
      return this.estado();
    }
    const r = (this.deps.spawn ?? spawnSync)("powershell", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", this.script, "-Mode", "Probe"], { encoding: "utf8", timeout: 120000, windowsHide: true });
    let datos: Record<string, unknown> = {};
    try { datos = JSON.parse(String(r.stdout || "{}").trim()); } catch { datos = {}; }
    const iso = (datos.isolation as EstadoAcl["isolation"] | undefined) || SIN_PRUEBA.isolation;
    this.estadoActual = {
      disponible: datos.ok === true && iso.tokenRestricted === true && iso.jobAssigned === true && iso.aclVerified === true && datos.outsideBlocked === true,
      probado: true,
      motivo: typeof datos.motivo === "string" ? datos.motivo : (datos.ok === true ? undefined : "la prueba no devolvió ok"),
      isolation: { tokenRestricted: !!iso.tokenRestricted, jobAssigned: !!iso.jobAssigned, aclVerified: !!iso.aclVerified, networkRestricted: false },
      insideWrite: datos.insideWrite === true,
      outsideBlocked: datos.outsideBlocked === true,
      cuando: new Date().toISOString(),
    };
    return this.estado();
  }

  ejecutar(plan: PlanEjecucion): { ok: boolean; motivo?: string; exitCode?: number; stdout?: string; isolation?: EstadoAcl["isolation"] } {
    if (!plan.ok || !plan.ejecutable) return { ok: false, motivo: plan.motivo || "plan inválido" };
    const estado = this.estado();
    if (!estado.disponible) return { ok: false, motivo: "el confinamiento no está disponible: " + (estado.motivo || "sin prueba"), isolation: estado.isolation };
    const linea = [citarWindows(plan.ejecutable), ...(plan.argv || []).map(citarWindows)].join(" ");
    const r = (this.deps.spawn ?? spawnSync)("powershell", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", this.script,
      "-Mode", "Exec", "-CommandLine", linea, "-WorkingDirectory", plan.cwd || "", "-TimeoutMs", String(plan.timeoutMs || 30000)],
      { encoding: "utf8", timeout: (plan.timeoutMs || 30000) + 60000, windowsHide: true });
    let datos: Record<string, unknown> = {};
    try { datos = JSON.parse(String(r.stdout || "{}").trim()); } catch { return { ok: false, motivo: "respuesta ilegible del broker" }; }
    const iso = (datos.isolation as EstadoAcl["isolation"] | undefined) || estado.isolation;
    return {
      ok: datos.ok === true,
      motivo: typeof datos.motivo === "string" ? datos.motivo : undefined,
      exitCode: typeof datos.exitCode === "number" ? datos.exitCode : undefined,
      stdout: typeof datos.stdout === "string" ? datos.stdout.slice(0, 20000) : undefined,
      isolation: { tokenRestricted: !!iso.tokenRestricted, jobAssigned: !!iso.jobAssigned, aclVerified: !!iso.aclVerified, networkRestricted: false },
    };
  }
}

/** Rutas: estado, prueba explícita y ejecución. La bandera por defecto es APAGADA. */
export function registerSandboxAcl(app: express.Express, broker: BrokerAcl, autorizado: (req: express.Request) => boolean, raices: () => string[]) {
  const activo = () => process.env.CN_SANDBOX_ACL === "1";
  app.get("/api/sandbox/acl/estado", (req, res) => {
    if (!autorizado(req)) return res.status(401).json({ error: "No autorizado" });
    return res.json({ schema: 1, activo: activo(), broker: broker.estado(), perfiles: PERFILES });
  });
  app.post("/api/sandbox/acl/probar", (req, res) => {
    if (!autorizado(req)) return res.status(401).json({ error: "No autorizado" });
    if (!activo()) return res.status(403).json({ ok: false, motivo: "CN_SANDBOX_ACL no está activado" });
    return res.json({ ok: broker.probar().disponible, broker: broker.estado() });
  });
  app.post("/api/sandbox/acl/exec", (req, res) => {
    if (!autorizado(req)) return res.status(401).json({ error: "No autorizado" });
    if (!activo()) return res.status(403).json({ ok: false, motivo: "CN_SANDBOX_ACL no está activado" });
    const plan = evaluarSolicitud(req.body as Solicitud, { raices: raices(), plataforma: process.platform });
    if (!plan.ok) return res.status(400).json({ ok: false, motivo: plan.motivo });
    const r = broker.ejecutar(plan);
    return res.status(r.ok ? 200 : 409).json(r);
  });
}
