import { randomUUID } from "node:crypto";
import { fetchCloud } from "./fetchCloud";
import { endpointUnificado } from "./enjambreLlamadas";

export interface ConexionPlanHibrido {
  id: string; provider: string; modelo: string; customUrl?: string;
  revision: 1; creadaEn: number; modo: "cloud-herramientas-locales";
}
const PROVEEDORES = new Set(["custom", "gemini", "openai", "groq", "zai", "openrouter", "deepseek", "mistral", "together", "cerebras", "fireworks"]);
const secretos = new Map<string, { provider: string; modelo: string; customUrl?: string; clave: string }>();
export function errorPlanHibrido(m: string): Error {
  return Object.assign(new Error(m), { fatal: true, noReintentar: true });
}
/** Fija la selección; no deduce proveedor por el nombre ni guarda claves en el plan. */
export function fijarConexionPlanHibrido(
  seleccion: any, claves: Record<string, any>, claveEntorno: (p: string) => string | undefined,
): ConexionPlanHibrido {
  const provider = String(seleccion?.provider || claves.provider || "").trim().toLowerCase();
  const modelo = String(seleccion?.modelo || claves.modelo || "").trim();
  if (!PROVEEDORES.has(provider)) throw errorPlanHibrido("El plan híbrido requiere un proveedor cloud seleccionado. No inicia inferencia local ni elige otro proveedor automáticamente.");
  if (!modelo) throw errorPlanHibrido("Falta el modelo cloud seleccionado: el plan no sustituye la selección por GLM.");
  let customUrl: string | undefined;
  if (provider === "custom") {
    customUrl = String(seleccion?.customUrl || claves.customUrl || "").trim();
    let u: URL; try { u = new URL(customUrl); } catch { throw errorPlanHibrido("Falta una URL válida para la conexión Unificada del plan."); }
    // Este perfil es cloud: no puede convertirse accidentalmente en una llamada local.
    if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash || /^(localhost|127\.|0\.|\[?::1\]?)/i.test(u.hostname)) {
      throw errorPlanHibrido("El perfil híbrido requiere una URL cloud HTTPS sin credenciales incrustadas, consultas ni fragmentos.");
    }
    customUrl = u.toString().replace(/\/+$/, "");
  }
  const clave = String(provider === "custom" ? claves.customKey || "" : claves[provider] || claveEntorno(provider) || "").trim();
  if (!clave) throw errorPlanHibrido(`Falta la clave de ${provider}; no se cambia de proveedor para ocultarlo.`);
  if (secretos.size >= 2048) throw errorPlanHibrido("Límite de conexiones de planes alcanzado; reiniciá el servidor y volvé a crear el plan con sus credenciales.");
  const c: ConexionPlanHibrido = { id: randomUUID(), provider, modelo, ...(customUrl ? { customUrl } : {}), revision: 1, creadaEn: Date.now(), modo: "cloud-herramientas-locales" };
  secretos.set(c.id, { provider, modelo, customUrl, clave });
  return c;
}
/** Se usa solo la credencial fijada para esta ejecución. Tras reiniciar hay que reconectarla. */
export async function pedirCloudHibrido(
  c: ConexionPlanHibrido, mensajes: Array<{role: string; content: string}>, senal: AbortSignal,
  llamar: (o: any) => Promise<string>,
): Promise<string> {
  const s = secretos.get(c.id);
  if (!s || s.provider !== c.provider || s.modelo !== c.modelo || s.customUrl !== c.customUrl) {
    throw errorPlanHibrido("La conexión de este plan no está disponible o cambió. Reconectá el plan explícitamente; no se usa una selección ajena ni un respaldo local.");
  }
  if (senal.aborted) throw errorPlanHibrido("Tarea cancelada antes de llamar a cloud.");
  let texto: string;
  if (c.provider !== "custom") {
    texto = await llamar({ provider: c.provider, modelo: c.modelo, apiKey: s.clave, mensajes, temperatura: 0.2 });
  } else {
    const endpoint = endpointUnificado(c.customUrl!);
    // El cliente cloud de la casa mantiene sus controles de salida, cuota y timeout.
    const r = await fetchCloud(endpoint, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.clave}` },
      body: JSON.stringify({ model: c.modelo, messages: mensajes, temperature: 0.2, stream: false }),
    });
    if (!r.ok) { await r.body?.cancel(); throw Object.assign(new Error(`Unificada respondió HTTP ${r.status}; revisá conexión, modelo o cuota.`), { status: r.status, fatal: r.status >= 400 && r.status < 500 && r.status !== 429 }); }
    const j: any = await r.json();
    texto = String(j?.choices?.[0]?.message?.content || "");
  }
  if (senal.aborted) throw errorPlanHibrido("Tarea cancelada; la respuesta no se acepta como trabajo terminado.");
  if (!texto.trim()) throw errorPlanHibrido("El modelo cloud respondió sin texto: la tarea no está hecha.");
  return texto;
}
/** Reconexión explícita tras reinicio; solo la misma selección y credencial de su ranura. */
export function reconectarCloudHibrido(c: ConexionPlanHibrido, claves: Record<string, any>): void {
  if (String(claves.provider || "") !== c.provider || String(claves.modelo || "") !== c.modelo || (c.provider === "custom" && String(claves.customUrl || "").replace(/\/+$/, "") !== c.customUrl)) {
    throw errorPlanHibrido("Para reanudar, seleccioná la misma conexión y modelo con los que se creó el plan.");
  }
  const clave = String(c.provider === "custom" ? claves.customKey || "" : claves[c.provider] || "").trim();
  if (!clave) throw errorPlanHibrido("Falta la credencial para reconectar este plan.");
  secretos.set(c.id, { provider: c.provider, modelo: c.modelo, customUrl: c.customUrl, clave });
}
