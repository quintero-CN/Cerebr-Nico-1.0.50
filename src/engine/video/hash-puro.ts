/**
 * hash-puro.ts — UNA HUELLA DETERMINISTA, SIN DEPENDENCIAS (R22)
 * ===============================================================
 *
 * Para el caché de render y la integridad del estado alcanza con una hash no
 * criptográfica determinista: FNV-1a de 64 bits (en BigInt), escrita en hex.
 * Mismo texto → misma huella en cualquier máquina y cualquier versión de Node.
 *
 * NO es para seguridad: es para "¿cambió algo que afecta al resultado?".
 * Está acá y no en node:crypto porque este módulo vive del lado puro del motor
 * y las vallas de pureza no quieren imports de runtime en src/engine.
 */

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIMO = 0x100000001b3n;
const MASK64 = 0xffffffffffffffffn;

export function createHash(texto: string): string {
  let h = FNV_OFFSET;
  // Iteramos code points: mismo resultado pase lo que pase con la normalización.
  for (const ch of texto) {
    h ^= BigInt(ch.codePointAt(0) ?? 0);
    h = (h * FNV_PRIMO) & MASK64;
  }
  return h.toString(16).padStart(16, "0");
}

/** Segunda vuelta con longitud al final: dos textos de igual prefijo no colisionan fácil. */
export function createHashLargo(texto: string): string {
  return `${createHash(texto)}${createHash(`${texto}#${texto.length}`)}`;
}
