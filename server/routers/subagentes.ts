/**
 * subagentes.ts — /api/SUBAGENTS FUERA DEL MONOLITO (v1.0.24)
 * ===========================================================
 * QUÉ ES: la topología del IDE con estado en vivo (UI :3000, Puente PC :5000,
 * Ollama :11434, Sandbox .proyectos). Es la primera ruta del log del 16/11 con
 * `ERR_HTTP_HEADERS_SENT`.
 *
 * POR QUÉ SALIÓ DEL MONOLITO, Y NO ENTRÓ COMO PARCHE
 * -------------------------------------------------
 * La cura es una línea (`abrirFicha`): la ruta que llega tarde ya no vuelve a
 * escribir sobre el socket. Pero `server.ts` tiene un TECHO DECLARADO que solo
 * se aprieta (`presupuesto_lineas`), y un parche de tres líneas ahí adentro lo
 * empuja por encima del techo que la propia casa vigila. La Fase 2 es partir,
 * no añadir: se mudó el cuerpo completo —y con él su comentario de fallback— a
 * su módulo, y el monolito se quedó con UNA línea de delegación.
 */
import type { Request, Response } from "express";
import fs from "node:fs";
import { resolverOllama } from "../../src/engine/direccionOllama";
import { abrirFicha } from "../../src/engine/fichaUnica";

export interface DepsSubagentes {
  /** Puerto de la UI (la IDE en :3000). */
  puerto: number;
  /** Misma dirección del motor usada por el servidor; sólo se consulta salud. */
  ollamaUrl?: string;
  fetchImpl?: typeof fetch;
  saludTimeoutMs?: number;
  /** Puerto del puente PC (:5000). */
  puertoPuente: number;
  /** Raíz del sandbox (.proyectos). */
  raizProyecto: string;
  /** El `bridgeFetch` del monolito: ya trae su plazo y su token. */
  puente: (ruta: string) => Promise<any>;
}

export function estadoSaludOllama(online:boolean, motivo:string): "online"|"offline"|"unknown" {
  return online ? "online" : /plazo-salud|AbortError|TimeoutError/.test(motivo) ? "unknown" : "offline";
}

export function registrarSubagentes(app: any, deps: DepsSubagentes): void {
  let healthEnCurso: Promise<any> | null = null;
  let healthCache: any = null, healthHasta = 0;
  const saludPuente = async () => {
    if (Date.now() < healthHasta) return healthCache;
    if (healthEnCurso) return healthEnCurso;
    const p = deps.puente("/api/health").catch(() => null); healthEnCurso = p;
    try { healthCache = await p; healthHasta = Date.now() + 5000; return healthCache; }
    finally { if (healthEnCurso === p) healthEnCurso = null; }
  };
  const ollamaBase = resolverOllama({ OLLAMA_URL: deps.ollamaUrl || resolverOllama(process.env).base }).base;
  let ollamaEnCurso: Promise<boolean> | null = null;
  let ollamaCache = false, ollamaHasta = 0;
  let diagnosticoOllama = { motivo: "sin-sondar", http: 0, duracionMs: 0 };
  let ultimoEstado = "";
  const saludOllama = async (): Promise<boolean> => {
    if (Date.now() < ollamaHasta) return ollamaCache;
    if (ollamaEnCurso) return ollamaEnCurso;
    const p = (async () => {
      const inicio = Date.now();
      const diagnostico = { motivo: "sin-respuesta", http: 0, duracionMs: 0 };
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        // No tags/ps/show/chat: salud del servicio sin cargar ni cambiar modelos.
        const consulta = (async () => {
          const r = await (deps.fetchImpl || fetch)(`${ollamaBase}/api/version`, {
            signal: controller.signal, redirect: "error",
          });
          if (controller.signal.aborted) return false;
          diagnostico.http = r.status;
          if (!r.ok) { diagnostico.motivo = "http-no-correcto"; return false; }
          const data = await r.json();
          if (controller.signal.aborted) return false;
          const sano = typeof data?.version === "string" && data.version.trim().length > 0;
          diagnostico.motivo = sano ? "version-confirmada" : "version-ausente-o-invalida";
          return sano;
        })();
        const limite = new Promise<boolean>((resolve) => {
          timer = setTimeout(() => { diagnostico.motivo = "plazo-salud-agotado"; controller.abort(); resolve(false); }, deps.saludTimeoutMs ?? 8000);
        });
        return await Promise.race([consulta, limite]);
      } catch (e: any) { if (diagnostico.motivo !== "plazo-salud-agotado") diagnostico.motivo = String(e?.cause?.code || e?.name || "error-de-salud"); return false; }
      finally { if (timer) clearTimeout(timer); controller.abort(); diagnostico.duracionMs = Date.now() - inicio; diagnosticoOllama = { ...diagnostico }; }
    })();
    ollamaEnCurso = p;
    try { ollamaCache = await p; ollamaHasta = Date.now() + 5000; return ollamaCache; }
    finally { if (ollamaEnCurso === p) ollamaEnCurso = null; }
  };
  // Esta comprobación no espera al puente PC, ni arranca o carga modelos.
  app.get("/api/diagnostico-ollama", async (_req: Request, res: Response) => {
    const online = await saludOllama();
    res.setHeader?.("Cache-Control", "no-store");
    abrirFicha(res, "/api/diagnostico-ollama").json({ revision: "HERRAMIENTAS1050-R1", online, estado:estadoSaludOllama(online,diagnosticoOllama.motivo), diagnosticoOllama });
  });
  app.get("/api/subagents", async (_req: Request, res: Response) => {
    // v1.0.24 · ESTA RUTA ESTABA EN EL LOG CON `ERR_HTTP_HEADERS_SENT` (server.ts:6704).
    // Orden real: el reloj de /api vencía a los 20 s (el puente :5000 estaba
    // reanimándose y `bridgeFetch` espera 12 s), el middleware contestaba 504, y
    // 1 s después llegaba el fallback y volvía a llamar `res.json()`. La ficha
    // hace que la segunda escritura sea un no-op con nombre en vez de una excepción.
    res.setHeader?.("Cache-Control", "no-store");
    const ficha = abrirFicha(res, "/api/subagents");
    const bridge = `http://127.0.0.1:${deps.puertoPuente}`;
    const [data, ollamaSano] = await Promise.all([saludPuente(), saludOllama()]);
    // La topología vive aquí; la salud del puente se consulta en su ruta real.
    const puenteSano = data?.ok === true && data?.service === "cerebronico-bridge";
    const estado = `${ollamaSano}:${diagnosticoOllama.motivo}:${diagnosticoOllama.http}`;
    if (estado !== ultimoEstado) { ultimoEstado = estado; console.log(`[pc-indicador] revision=HERRAMIENTAS1050-R1 ollama=${estadoSaludOllama(ollamaSano,diagnosticoOllama.motivo)} motivo=${diagnosticoOllama.motivo} http=${diagnosticoOllama.http} duracionMs=${diagnosticoOllama.duracionMs}`); }
    ficha.json({
      revision: "HERRAMIENTAS1050-R1",
      diagnosticoOllama,
      bridge,
      items: [
        { id: "ui", name: "Interfaz UI", port: deps.puerto, role: "Frontend React/Vite + editor y chat", status: "online" },
        { id: "bridge", name: "Puente PC (Agente 5000)", port: deps.puertoPuente, role: "Ejecución de comandos y archivos sobre la PC real", status: puenteSano ? "online" : "offline" },
        { id: "ollama", name: "Motor de Inferencia (Ollama)", port: 11434, role: "LLM local (tool-calling del chat)", status: estadoSaludOllama(ollamaSano,diagnosticoOllama.motivo) },
        { id: "sandbox", name: "Sandbox del Proyecto", port: null, path: deps.raizProyecto, role: "Área aislada .proyectos", status: fs.existsSync(deps.raizProyecto) ? "online" : "offline" },
      ],
    });
  });
}
