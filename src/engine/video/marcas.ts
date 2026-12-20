/**
 * marcas.ts — DE DÓNDE SALEN LOS TIEMPOS QUE IMPORTAN (R21)
 * ==========================================================
 *
 * Una marca es un instante del audio que significa algo: empieza una frase,
 * hay un silencio, cae un golpe de la música. La pista se arma contra marcas,
 * no contra "3 segundos por imagen".
 *
 * De más barata a más fina:
 *   1. SILENCIOS  — `ffmpeg -af silencedetect`. Cero dependencias, local, y con
 *                   eso ya se corta "cuando termina la idea".
 *   2. GRILLA BPM — para música: el corte va al golpe.
 *   3. ALINEACIÓN  — con faster-whisper salen los tiempos por palabra (el
 *                   orquestador puede pedirlos); acá se consumen igual: son
 *                   marcas.
 *
 * PURIDAD: criterio puro. Parsea texto de ffmpeg y devuelve números.
 */

export interface Silencio {
  desde: number;
  hasta: number;
  duracion: number;
}

export interface Marca {
  t: number;
  tipo: "frase" | "golpe" | "silencio" | "manual";
}

/**
 * Parsea la salida real de `silencedetect`, que llega por stderr y con prefijo
 * `[silencedetect @ 0x...]`. Tolera coma o punto decimal: hay builds que
 * imprimen con la configuración regional.
 */
export function parsearSilencios(salida: string): Silencio[] {
  const silencios: Silencio[] = [];
  let desde: number | null = null;
  for (const linea of salida.split(/\r?\n/)) {
    const ini = linea.match(/silence_start:\s*(-?\d+(?:[.,]\d+)?)/);
    if (ini) { desde = Number(ini[1].replace(",", ".")); continue; }
    const fin = linea.match(/silence_end:\s*(-?\d+(?:[.,]\d+)?)/);
    if (fin && desde !== null) {
      const hasta = Number(fin[1].replace(",", "."));
      const dur = linea.match(/silence_duration:\s*(-?\d+(?:[.,]\d+)?)/);
      const duracion = dur ? Number(dur[1].replace(",", ".")) : hasta - desde;
      if (hasta > desde) silencios.push({ desde, hasta, duracion });
      desde = null;
    }
  }
  return silencios;
}

/**
 * Marcas de frase: cada final de silencio es un comienzo de habla. Se descartan
 * las pausas cortas (respirar no es terminar una idea) y el silencio inicial.
 */
export function marcasDeFrase(silencios: Silencio[], opciones: { minPausa?: number; desde?: number } = {}): Marca[] {
  const minPausa = opciones.minPausa ?? 0.25;
  const desde = opciones.desde ?? 0;
  return silencios
    .filter((s) => s.duracion >= minPausa && s.hasta > desde + 0.05)
    .map((s) => ({ t: Number(s.hasta.toFixed(3)), tipo: "frase" as const }));
}

/** Grilla de golpes a partir de un BPM declarado. Sin detector: sin invento. */
export function grillaDeGolpes(bpm: number, duracion: number, opciones: { desde?: number; cada?: number } = {}): Marca[] {
  if (!(bpm > 0) || !(duracion > 0)) return [];
  const negra = 60 / bpm;
  const paso = negra * Math.max(1, opciones.cada ?? 1);
  const marcas: Marca[] = [];
  for (let t = opciones.desde ?? 0; t <= duracion + 1e-9; t += paso) {
    marcas.push({ t: Number(t.toFixed(3)), tipo: "golpe" });
  }
  return marcas;
}

export type ModoEncaje = "cerca" | "antes" | "despues";

/**
 * Encaja un instante en la marca más conveniente. Si ninguna cae dentro de la
 * tolerancia, devuelve el instante original: **no se inventa una marca**.
 */
export function encajarAMarca(t: number, marcas: Marca[], opciones: { modo?: ModoEncaje; tolerancia?: number } = {}): number {
  const modo = opciones.modo ?? "cerca";
  const tol = opciones.tolerancia ?? 0.4;
  const ordenadas = [...marcas].sort((a, b) => a.t - b.t);
  const candidatas = ordenadas.filter((m) => Math.abs(m.t - t) <= tol);
  if (!candidatas.length) return t;
  if (modo === "antes") {
    const antes = candidatas.filter((m) => m.t <= t);
    return antes.length ? antes[antes.length - 1].t : t;
  }
  if (modo === "despues") {
    const despues = candidatas.filter((m) => m.t >= t);
    return despues.length ? despues[0].t : t;
  }
  return candidatas.reduce((mejor, m) => (Math.abs(m.t - t) < Math.abs(mejor.t - t) ? m : mejor), candidatas[0]).t;
}

/** SRT desde los subtítulos de la pista: los mismos tiempos que el video. */
export function srtDesdePista(subtitulos: Array<{ desde: number; hasta: number; texto: string }>): string {
  const marca = (seg: number): string => {
    const total = Math.max(0, seg);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = Math.floor(total % 60);
    const ms = Math.round((total - Math.floor(total)) * 1000);
    const dos = (n: number) => String(n).padStart(2, "0");
    return `${dos(h)}:${dos(m)}:${dos(s)},${String(ms).padStart(3, "0")}`;
  };
  return subtitulos
    .map((s, i) => `${i + 1}\n${marca(s.desde)} --> ${marca(s.hasta)}\n${s.texto.replace(/\s+/g, " ").trim()}\n`)
    .join("\n");
}

/** Resumen de marcas para el informe: no hace falta verlas todas, sí su ritmo. */
export function resumenMarcas(marcas: Marca[]): string {
  if (!marcas.length) return "sin marcas";
  const ordenadas = [...marcas].sort((a, b) => a.t - b.t);
  const huecos = ordenadas.slice(1).map((m, i) => m.t - ordenadas[i].t);
  const media = huecos.length ? huecos.reduce((a, b) => a + b, 0) / huecos.length : 0;
  const min = huecos.length ? Math.min(...huecos) : 0;
  const max = huecos.length ? Math.max(...huecos) : 0;
  return `${ordenadas.length} marca(s) · cada ${media.toFixed(2)} s (mín ${min.toFixed(2)} / máx ${max.toFixed(2)})`;
}
