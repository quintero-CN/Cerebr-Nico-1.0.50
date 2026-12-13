/** Credential scoped to one Ollama origin; redirects must not leak tokens. */
export function crearFetchOllama(base: string, clave = "", impl: typeof fetch = globalThis.fetch): typeof fetch {
  const origen = new URL(base).origin;
  return (async (input: any, init: any = {}) => {
    const destino = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (destino.origin === origen && ['127.0.0.1','localhost','[::1]'].includes(destino.hostname) && /\/api\/(?:chat|embed|embeddings)$/.test(destino.pathname) && typeof init.body === 'string') {
      try { const cuerpo = JSON.parse(init.body); if (cuerpo.keep_alive === undefined) cuerpo.keep_alive = -1; init = {...init, body:JSON.stringify(cuerpo)}; } catch { /* el servidor validará JSON inválido */ }
    }
    const headers = new Headers(init.headers);
    if (clave && destino.origin === origen) {
      if (destino.protocol !== "https:" && !["127.0.0.1", "localhost", "[::1]"].includes(destino.hostname)) throw new Error("La clave Ollama requiere HTTPS fuera de localhost.");
      headers.set("Authorization", `Bearer ${clave.trim()}`);
    }
    return impl(input, { ...init, headers, redirect: clave ? "error" : init.redirect });
  }) as typeof fetch;
}
