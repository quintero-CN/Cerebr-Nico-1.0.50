/**
 * subtitulos.ts — EL MISMO TIEMPO EN TRES FORMATS (R22)
 * ======================================================
 *
 * Los subtítulos que genera la pista (SRT) alcanzan para muxear, pero para
 * QUEMAR con estilo (vertical, tamaño grande, margen alto) hace falta ASS, y
 * para la web hace falta VTT. Este módulo convierte entre los tres, mueve
 * tiempos, reenvuelve líneas largas y fusiona cue pegadas — todo con los
 * tiempos de la pista, que es la dueña del tiempo.
 *
 * Regla: ninguna conversión cambia un tiempo salvo que se pida explícitamente
 * (`desplazar`, `fusionarGap`, `reenvolver`). Un parse → escribir sin opciones
 * tiene que dar el mismo reloj.
 *
 * PURIDAD: texto en, texto fuera.
 */

export interface Cue {
  n: number;
  desde: number;
  hasta: number;
  texto: string;
}

export interface ResultadoParse {
  cues: Cue[];
  errores: string[];
}

function tSegundos(ts: string): number {
  const m = ts.trim().match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/);
  if (!m) return NaN;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, "0")) / 1000;
}

function tsSrt(seg: number): string {
  const total = Math.max(0, seg);
  const h = Math.floor(total / 3600);
  const mi = Math.floor((total % 3600) / 60);
  const s = Math.floor(total % 60);
  const ms = Math.round((total - Math.floor(total)) * 1000);
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${dos(h)}:${dos(mi)}:${dos(s)},${String(Math.min(999, ms)).padStart(3, "0")}`;
}

export function parsearSrt(texto: string): ResultadoParse {
  const errores: string[] = [];
  const cues: Cue[] = [];
  const bloques = texto.replace(/^\uFEFF/, "").split(/\r?\n\r?\n+/);
  for (const [i, b] of bloques.entries()) {
    const lineas = b.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lineas.length) continue;
    const lineaTs = lineas.find((l) => l.includes("-->"));
    if (!lineaTs) { errores.push(`Bloque ${i + 1} sin línea de tiempos.`); continue; }
    const partes = lineaTs.split("-->");
    const desde = tSegundos(partes[0]);
    const hasta = tSegundos(partes[1] ?? "");
    if (!Number.isFinite(desde) || !Number.isFinite(hasta)) { errores.push(`Tiempos ilegibles en el bloque ${i + 1}.`); continue; }
    if (hasta <= desde) { errores.push(`El bloque ${i + 1} termina antes de empezar.`); continue; }
    const idxTs = lineas.indexOf(lineaTs);
    const nBruto = Number(lineas[0]);
    cues.push({ n: Number.isFinite(nBruto) && idxTs === 1 ? nBruto : cues.length + 1, desde, hasta, texto: lineas.slice(idxTs + 1).join(" ").replace(/\{\\[^}]*\}/g, "").trim() });
  }
  if (!cues.length && !errores.length) errores.push("El archivo no tiene ningún subtítulo.");
  return { cues, errores };
}

export function escribirSrt(cues: Cue[]): string {
  return cues.map((c, i) => `${i + 1}\n${tsSrt(c.desde)} --> ${tsSrt(c.hasta)}\n${c.texto}\n`).join("\n");
}

export function aVtt(cues: Cue[]): string {
  return `WEBVTT\n\n${cues.map((c, i) => `${i + 1}\n${tsSrt(c.desde).replace(",", ".")} --> ${tsSrt(c.hasta).replace(",", ".")}\n${c.texto}\n`).join("\n")}`;
}

export function desplazar(cues: Cue[], segundos: number): Cue[] {
  return cues
    .map((c) => ({ ...c, desde: Number(Math.max(0, c.desde + segundos).toFixed(3)), hasta: Number(Math.max(0.001, c.hasta + segundos).toFixed(3)) }))
    .filter((c) => c.hasta > c.desde);
}

/** Corta textos largos en líneas de `maxChars`, repartiendo tiempo por caracteres. */
export function reenvolver(cues: Cue[], maxChars = 42, maxLineas = 2): Cue[] {
  const out: Cue[] = [];
  for (const c of cues) {
    const palabras = c.texto.split(/\s+/).filter(Boolean);
    if (c.texto.length <= maxChars * maxLineas) {
      const lineas: string[] = [];
      let actual = "";
      for (const p of palabras) {
        if ((actual + " " + p).trim().length > maxChars && actual) { lineas.push(actual); actual = p; }
        else actual = (actual + " " + p).trim();
      }
      if (actual) lineas.push(actual);
      out.push({ ...c, texto: lineas.join("\n") });
      continue;
    }
    const segmentos: string[] = [];
    let actual = "";
    for (const p of palabras) {
      if ((actual + " " + p).trim().length > maxChars && actual) { segmentos.push(actual); actual = p; }
      else actual = (actual + " " + p).trim();
    }
    if (actual) segmentos.push(actual);
    const totalChars = segmentos.reduce((s, x) => s + x.length, 0) || 1;
    const dur = c.hasta - c.desde;
    let t = c.desde;
    for (const seg of segmentos) {
      const d = Number((dur * (seg.length / totalChars)).toFixed(3));
      out.push({ n: 0, desde: Number(t.toFixed(3)), hasta: Number(Math.min(c.hasta, t + Math.max(d, 0.6)).toFixed(3)), texto: seg });
      t += d;
    }
  }
  return out.map((c, i) => ({ ...c, n: i + 1 }));
}

/** Une cues separadas por menos de `gap` s: dos líneas de aliento se leen como una. */
export function fusionarCercanas(cues: Cue[], gap = 0.12): Cue[] {
  const out: Cue[] = [];
  for (const c of cues) {
    const ultimo = out[out.length - 1];
    if (ultimo && c.desde - ultimo.hasta < gap) {
      ultimo.hasta = Math.max(ultimo.hasta, c.hasta);
      ultimo.texto = `${ultimo.texto} ${c.texto}`.replace(/\s+/g, " ").trim();
    } else out.push({ ...c });
  }
  return out.map((c, i) => ({ ...c, n: i + 1 }));
}

export interface EstiloAss {
  nombre?: string;
  fuente?: string;            // "Arial", "DejaVu Sans"…
  tamano?: number;            // en px sobre el cuadro de PlayResY
  color?: string;             // "&HAABBGGRR" o nombre simple convertido
  contorno?: number;          // px
  sombra?: number;            // px
  margenVertical?: number;    // px desde abajo
  alineacion?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9; // numpad: 2=abajo-centro, 5=centro, 8=arriba-centro
}

/** Nombres CSS simples a ASS &HAABBGGRR (ASS es BGR). */
export function colorAss(color: string): string {
  const map: Record<string, string> = {
    white: "&H00FFFFFF", black: "&H00000000", yellow: "&H0000FFFF", red: "&H000000FF",
    green: "&H0000FF00", blue: "&H00FF0000", cyan: "&H00FFFF00",
  };
  const limpio = color.trim().toLowerCase();
  if (map[limpio]) return map[limpio];
  if (/^&h[0-9a-f]{8}$/i.test(limpio)) return limpio.toUpperCase();
  const hex = limpio.match(/^#?([0-9a-f]{6})([0-9a-f]{2})?$/);
  if (hex) {
    const [r, g, b] = [hex[1].slice(0, 2), hex[1].slice(2, 4), hex[1].slice(4, 6)];
    const aa = hex[2] ?? "00";
    return `&H${aa.toUpperCase()}${b.toUpperCase()}${g.toUpperCase()}${r.toUpperCase()}`;
  }
  return map.white;
}

function tsAss(seg: number): string {
  const total = Math.max(0, seg);
  const h = Math.floor(total / 3600);
  const mi = Math.floor((total % 3600) / 60);
  const s = Math.floor(total % 60);
  const cs = Math.round((total - Math.floor(total)) * 100);
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${h}:${dos(mi)}:${dos(s)}.${String(Math.min(99, cs)).padStart(2, "0")}`;
}

/**
 * ASS completo para quemar con `subtitles=file.ass` (libass). Los tiempos son
 * los de la pista; el estilo vive en [V4+ Styles].
 */
export function aAss(cues: Cue[], cuadro: { ancho: number; alto: number }, estilo: EstiloAss = {}): string {
  const e: Required<Pick<EstiloAss, "nombre" | "fuente" | "tamano" | "contorno" | "sombra" | "margenVertical" | "alineacion">> & { color: string } = {
    nombre: estilo.nombre ?? "R22",
    fuente: estilo.fuente ?? "Arial",
    tamano: Math.max(14, Math.round(estilo.tamano ?? cuadro.alto / 28)),
    color: colorAss(estilo.color ?? "white"),
    contorno: Math.round(estilo.contorno ?? Math.max(2, cuadro.alto / 360)),
    sombra: Math.round(estilo.sombra ?? 0),
    margenVertical: Math.round(estilo.margenVertical ?? cuadro.alto * 0.05),
    alineacion: estilo.alineacion ?? 2,
  };
  const lineas = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${cuadro.ancho}`,
    `PlayResY: ${cuadro.alto}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, BackColour, Bold, Italic, Underline, StrikeOut, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV",
    `Style: ${e.nombre},${e.fuente},${e.tamano},${e.color},&H00000000,-1,0,0,0,1,${e.contorno},${e.sombra},${e.alineacion},40,40,${e.margenVertical}`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  for (const c of cues) {
    const texto = c.texto.replace(/\r?\n/g, "\\N").replace(/[{]/g, "(").replace(/[}]/g, ")");
    lineas.push(`Dialogue: 0,${tsAss(c.desde)},${tsAss(c.hasta)},${e.nombre},,0,0,0,,${texto}`);
  }
  return lineas.join("\n") + "\n";
}
