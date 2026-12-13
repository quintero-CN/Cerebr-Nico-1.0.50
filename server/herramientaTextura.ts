import { registerToolPack } from "../src/engine/toolRegistry";
import { prepararTextura } from "../src/engine/texturas";

export const SPEC_GENERAR_TEXTURA = {
  type: "function",
  function: {
    name: "generar_textura",
    description: "Genera y guarda una textura base color en public/textures de la obra actual con Pollinations anónimo, sin claves ni respaldo pago. No produce material PBR completo ni garantiza continuidad. Devuelve ruta real y modelo declarado. No sobrescribe; usa otro nombre si existe. No renderiza la escena.",
    parameters: { type: "object", properties: {
      prompt: { type: "string", description: "Superficie, color y desgaste. Sin secretos." },
      nombre: { type: "string", description: "Nombre simple sin ruta ni extensión." },
      ancho: { type: "number", description: "256–2048 px pedidos, defecto 512." },
      alto: { type: "number", description: "256–2048 px pedidos, defecto 512." },
      seed: { type: "number", description: "Semilla opcional no negativa." }
    }, required: ["prompt", "nombre"] }
  }
} as const;

export async function ejecutarTextura(args: Record<string, unknown>, puerto: number, token?: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  try {
    const p = prepararTextura(args);
    const res = await fetchImpl(`http://127.0.0.1:${puerto}/api/engine/texturas`, {
      method: "POST", headers: { "Content-Type": "application/json", ...(token ? { "x-access-token": token } : {}) },
      body: JSON.stringify({prompt: args.prompt, nombre:p.nombre, ancho:p.ancho, alto:p.alto, seed:p.seed})
    });
    return JSON.stringify(await res.json());
  } catch (e: any) { return JSON.stringify({ok:false,error:e.message}); }
}

export function registrarPackTexturas() {
  registerToolPack({ id: "texturas", label: "Texturas sin respaldo pago", description: "Pollinations anónimo y material base color", tools: [{
    ...SPEC_GENERAR_TEXTURA.function, parameters: { ...SPEC_GENERAR_TEXTURA.function.parameters, required: [...SPEC_GENERAR_TEXTURA.function.parameters.required] }, pack: "texturas", requires: { network: true, sandbox: true }, cheap: false
  }] });
}
