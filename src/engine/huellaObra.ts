/*
 * huellaObra.ts — R44 · LA HUELLA DE LA OBRA: ¿EL :3500 SIRVE LO QUE HAY EN DISCO?
 * =============================================================================
 * 🐞 EL REPORTE (Mario, 1.0.50): «en el sandbox y en el previsualizador está lo
 * mismo, pero si toco Abrir en el navegador abre OTRO proyecto viejo, y de otra
 * versión». Y el gemelo: se escribe un archivo, el editor dice «sincronizado»,
 * y el preview sigue mostrando la versión anterior.
 *
 * Los dos síntomas tienen UNA sola pregunta detrás:
 *
 *     ¿los bytes que el puerto :3500 está sirviendo son los mismos que hay
 *     ahora mismo en la carpeta del proyecto abierto?
 *
 * Hasta R43 esa pregunta NO se podía contestar con datos: se comparaba el hash
 * del index.html (media verdad: un solo archivo) y el panel mostraba el iframe
 * sin bloquear nada. Un proyecto con el index igual y el resto viejo pasaba
 * como «idéntico».
 *
 * ESTE MÓDULO ES LA RESPUESTA, Y ES PURO
 * ---------------------------------------
 * Una huella de obra = raíz + sha256 ordenado de TODOS los archivos que el
 * preview puede servir. El servidor estático la calcula en cada /__cn_info con
 * las mismas reglas (misma exclusión, mismo orden, mismo separador) y el IDE la
 * compara contra el disco. Si no coinciden, el preview NO se muestra: se dice
 * qué archivo falta, cuál sobra y cuál cambió.
 *
 * Por qué la huella NO incluye node_modules ni dist: no son la obra. Incluirlos
 * haría que `npm install` (que no cambia una sola línea del proyecto) pintara
 * una divergencia falsa — y una alarma que grita sin motivo se termina ignorando.
 */
import crypto from "node:crypto";

export interface ArchivoHuella {
  /** Ruta relativa normalizada (barras `/`, sin `./` ni `/` inicial). */
  ruta: string;
  /** sha256 hex completo del contenido. */
  sha256: string;
  bytes: number;
}

export interface HuellaObra {
  version: 1;
  raiz: string;
  archivos: ArchivoHuella[];
  total: number;
  /** sha256 (16 hex) del conjunto ordenado: la comparación barata. */
  sha256: string;
  /** Texto humano para el panel: «34 archivo(s) · 8c1f2a3b» */
  resumen: string;
}

/** Carpetas que no son obra: instalación, compilados y basura de herramientas. */
export const CARPETAS_AJENAS_A_LA_OBRA = [
  "node_modules",
  ".git",
  "dist",
  "dist_electron",
  "build",
  "out",
  "coverage",
  "__pycache__",
  "venv",
  ".vite",
  ".next",
  ".nuxt",
  ".cerebro-db",
];

/**
 * ¿Esta ruta entra en la huella? Es LA MISMA regla en los dos lados (servidor
 * estático y disco): si se separan, el preview vuelve a mentir.
 */
export function esArchivoDeObra(rel: string): boolean {
  const r = normalizarRutaObra(rel);
  if (!r) return false;
  if (r === ".." || r.startsWith("../")) return false;
  const partes = r.split("/");
  for (const parte of partes) {
    if (CARPETAS_AJENAS_A_LA_OBRA.includes(parte)) return false;
    // Nada oculto: .cn-preview, .cn-static-server.cjs, .sandbox_3500.log,
    // .r44-ultimo-respaldo.json… son artefactos de la herramienta, no la obra.
    if (parte.startsWith(".")) return false;
  }
  if (/\.(bak|log|map)$/i.test(r)) return false;
  return true;
}

/** Barras normales, sin `./`, sin `/` inicial y sin dobles barras. */
export function normalizarRutaObra(rel: string): string {
  let r = String(rel || "").replace(/\\/g, "/").trim();
  while (r.startsWith("./")) r = r.slice(2);
  r = r.replace(/^\/+/, "");
  return r;
}

/** sha256 hex de un contenido de texto o bytes. */
export function sha256Hex(contenido: string | Uint8Array): string {
  return crypto.createHash("sha256").update(contenido as any).digest("hex");
}

/**
 * Construye la huella a partir de fuentes ya leídas. Es la única función que
 * define el orden y el separador; el servidor estático la replica en su
 * plantilla (hay una valla que compara las dos salidas, no la fe).
 */
export function huellaDesdeFuentes(
  raiz: string,
  fuentes: Array<{ ruta: string; contenido: string | Uint8Array }>,
): HuellaObra {
  const archivos: ArchivoHuella[] = [];
  for (const f of fuentes) {
    const ruta = normalizarRutaObra(f.ruta);
    if (!ruta || !esArchivoDeObra(ruta)) continue;
    const bytes = typeof f.contenido === "string" ? Buffer.byteLength(f.contenido, "utf8") : f.contenido.byteLength;
    archivos.push({ ruta, sha256: sha256Hex(f.contenido), bytes });
  }
  archivos.sort((a, b) => (a.ruta < b.ruta ? -1 : a.ruta > b.ruta ? 1 : 0));
  const semilla = archivos.map((a) => `${a.ruta}\u0000${a.sha256}\n`).join("");
  const sha256 = sha256Hex(semilla).slice(0, 16);
  return {
    version: 1,
    raiz,
    archivos,
    total: archivos.length,
    sha256,
    resumen: `${archivos.length} archivo(s) · ${sha256}`,
  };
}

/** ¿Dos rutas apuntan al mismo sitio? (comparación tolerante a barras y mayúsculas de Windows) */
export function mismaRaizDeObra(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const limpiar = (s: string) => s.replace(/[\\/]+/g, "/").replace(/\/+$/, "").toLowerCase();
  return limpiar(a) === limpiar(b);
}

export interface ComparacionHuella {
  coinciden: boolean;
  /** Está en disco y NO en lo servido: el puerto sirve una copia vieja. */
  faltanEnPreview: string[];
  /** Se sirve y NO está en disco: el puerto sirve OTRA obra. */
  sobranEnPreview: string[];
  /** Misma ruta, distintos bytes. */
  distintos: string[];
  /** Motivo corto y accionable, o "" si coinciden. */
  motivo: string;
  /** Texto para el panel / log. */
  detalle: string;
}

const MAX_NOMBRES = 6;

function listar(nombres: string[]): string {
  if (nombres.length <= MAX_NOMBRES) return nombres.join(", ");
  return `${nombres.slice(0, MAX_NOMBRES).join(", ")} … +${nombres.length - MAX_NOMBRES}`;
}

/**
 * Compara lo que hay en disco (esperado) contra lo que el :3500 dice servir.
 * `servida === null` significa «el puerto no contestó / no dio acta».
 */
export function compararHuellas(esperada: HuellaObra, servida: HuellaObra | null): ComparacionHuella {
  if (!servida) {
    return {
      coinciden: false,
      faltanEnPreview: [],
      sobranEnPreview: [],
      distintos: [],
      motivo: "el :3500 no dio acta de lo que sirve (no responde o no es esta versión del servidor estático)",
      detalle: "No se puede comparar: el puerto no informó su huella.",
    };
  }
  const mapaDisco = new Map(esperada.archivos.map((a) => [a.ruta, a.sha256]));
  const mapaPreview = new Map(servida.archivos.map((a) => [a.ruta, a.sha256]));
  const faltanEnPreview: string[] = [];
  const distintos: string[] = [];
  for (const [ruta, sha] of mapaDisco) {
    const enPreview = mapaPreview.get(ruta);
    if (enPreview === undefined) faltanEnPreview.push(ruta);
    else if (enPreview !== sha) distintos.push(ruta);
  }
  const sobranEnPreview: string[] = [];
  for (const ruta of mapaPreview.keys()) if (!mapaDisco.has(ruta)) sobranEnPreview.push(ruta);
  faltanEnPreview.sort();
  sobranEnPreview.sort();
  distintos.sort();
  const coinciden = faltanEnPreview.length === 0 && sobranEnPreview.length === 0 && distintos.length === 0;
  if (coinciden) {
    return { coinciden, faltanEnPreview, sobranEnPreview, distintos, motivo: "", detalle: `El :3500 sirve exactamente la obra del disco (${esperada.resumen}).` };
  }
  const partes: string[] = [];
  if (faltanEnPreview.length) partes.push(`${faltanEnPreview.length} archivo(s) que el :3500 NO sirve (${listar(faltanEnPreview)})`);
  if (distintos.length) partes.push(`${distintos.length} archivo(s) con contenido viejo (${listar(distintos)})`);
  if (sobranEnPreview.length) partes.push(`${sobranEnPreview.length} archivo(s) de OTRA obra (${listar(sobranEnPreview)})`);
  return {
    coinciden,
    faltanEnPreview,
    sobranEnPreview,
    distintos,
    motivo: `el :3500 no está sirviendo el disco: ${partes.join("; ")}`,
    detalle: `Disco ${esperada.resumen} · :3500 ${servida.resumen}`,
  };
}
