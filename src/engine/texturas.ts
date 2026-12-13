import {MANUAL_TEXTURAS,AVISO_POLLINATIONS} from './manualTexturas';
export {MANUAL_TEXTURAS};
import { generarImagen, validarDatosImagen, type PeticionImagen } from "./imageGen";

export const AVISO_TEXTURAS = AVISO_POLLINATIONS;
export const GUIA_RENDER = [
  "1. Define escala real, UV y densidad de texel antes de generar; para este equipo empieza con 512 px y prueba una sola textura.",
  "2. Describe superficie, color y desgaste; pide vista ortogonal, luz uniforme, sin sombras, texto ni perspectiva. El prompt solicita repetición, no la garantiza.",
  "3. Guarda albedo/base color en public/textures. Revisa mosaico 3×3: elimina costuras y variaciones de iluminación antes de usarlo.",
  "4. El albedo usa sRGB; roughness, metalness, normal, AO y height son datos lineales. No copies el albedo a todos los mapas ni inventes un normal certificado.",
  "5. En Three.js carga la ruta real devuelta; configura SRGBColorSpace, RepeatWrapping y repeat según escala. Mantén color base neutro al aplicar el mapa.",
  "6. En Blender usa UV, Principled BSDF y Color para albedo; Non-Color para datos y nodo Normal Map para normales. Confirma convención OpenGL/DirectX.",
  "7. Comprueba bajo luz neutra y rasante. Añade iluminación, cámara y geometría: el generador produce una imagen, no renderiza tu escena.",
  "8. En hardware antiguo reduce resolución, sombras y luces; mide FPS y memoria. No presupongas WebGL2 ni un render GPU moderno.",
  "9. Conserva semilla, prompt, proveedor y modelo real. Verifica términos/licencia actuales y permiso comercial; sin garantía por ser anónimo. No envíes secretos al proveedor.",
] as const;

export function prepararTextura(datos: Record<string, unknown>) {
  const v = validarDatosImagen({ ...datos, ancho: datos.ancho ?? 512, alto: datos.alto ?? 512 });
  if (!v.ok) throw new Error(v.error);
  const nombre = datos.nombre === undefined ? "textura" : String(datos.nombre);
  // Entrada hostil: traversal, rutas absolutas, extensiones y controles no entran.
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(nombre)) throw new Error("Nombre inválido: usa letras, números, guion o guion bajo, sin ruta ni extensión.");
  const prompt = `${v.prompt}. Seamless tileable surface texture, orthographic top view, even neutral lighting, no cast shadows, no text, no watermark, no perspective. Base color only, not a normal map.`;
  if (prompt.length > 4000) throw new Error("Acorta la descripción: el prompt completo supera 4000 caracteres.");
  return { ...v, prompt, nombre, salida: `public/textures/${nombre}.jpg` };
}

export async function generarTextura(datos: Record<string, unknown>, dependencias: Pick<PeticionImagen, "fetchImpl" | "timeoutMs" | "dormir" | "senal"> = {}) {
  const p = prepararTextura(datos);
  // Lista blanca: ni body ni entorno pueden activar proveedor con saldo.
  const resultado = await generarImagen({ prompt: p.prompt, ancho: p.ancho, alto: p.alto, modelo: p.modelo ?? "flux", seed: p.seed, intentos: 2, ...dependencias });
  return { ...resultado, advertencias: [AVISO_TEXTURAS, ...resultado.advertencias], peticion: p };
}
