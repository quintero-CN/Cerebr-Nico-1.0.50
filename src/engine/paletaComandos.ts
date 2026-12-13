// ============================================================================
// v1.0.49 · PALETA DE COMANDOS — criterio de búsqueda puro
// ----------------------------------------------------------------------------
// Mejora de INTERFAZ inspirada en el harness de escritorio (licencia MIT,
// copyright 2026 DeepSeek): su referencia de atajos busca «una subsecuencia
// ordenada dentro de una etiqueta o de una combinación de teclas, ignorando
// mayúsculas», y descarta duplicados conservando el orden de registro.
//
// Aquí NO se copia su código: se reimplementa el criterio en funciones puras,
// en español y sin dependencias, para que la paleta y el buscador de chats
// compartan UNA sola regla y se pueda probar sin navegador.
//
// Reglas:
//  · Sin consulta, se conserva el orden declarado (no se reordena nada).
//  · Se ignoran tildes y mayúsculas: «configuracion» encuentra «Configuración».
//  · Los caracteres buscados aparecen EN ORDEN pero no tienen que ser seguidos.
//  · Emparejar caracteres contiguos puntúa mejor que saltar: al escribir «mod»
//    primero sale «Modelo» antes que «Modo limpio»… y si no, el orden manda.
//  · Un acierto en el prefijo puntúa mejor que uno perdido en medio.
//  · Nunca se inventan resultados: si falta un carácter, no hay coincidencia.
// ============================================================================

export interface ComandoPaleta {
  id: string;
  titulo: string;
  grupo: string;
  atajo?: string;
  alias?: string[];
  detalle?: string;
}

/** Minúsculas y sin tildes, para que la búsqueda no dependa del teclado. */
export const normalizar = (texto: string): string =>
  (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/**
 * Puntúa una etiqueta contra la consulta. `null` = no coincide.
 * Menor puntuación = mejor candidato.
 */
export const puntuar = (texto: string, consulta: string, atajo?: string): number | null => {
  const q = normalizar(consulta).replace(/\s+/g, " ").trim();
  if (!q) return 0;

  const candidatos = [normalizar(texto), normalizar(atajo || "")].filter(Boolean);
  let mejor: number | null = null;

  for (const t of candidatos) {
    let desde = 0;
    let ultimo = -2;
    let puntos = 0;
    let fallo = false;

    for (const ch of q) {
      if (ch === " ") continue;
      const idx = t.indexOf(ch, desde);
      if (idx < 0) {
        fallo = true;
        break;
      }
      puntos += idx === ultimo + 1 ? 0.4 : 1.8;
      puntos += idx * 0.02;
      ultimo = idx;
      desde = idx + 1;
    }

    if (!fallo) {
      if (t.startsWith(q)) puntos -= 2;
      if (mejor === null || puntos < mejor) mejor = puntos;
    }
  }

  return mejor;
};

/** true/false, para filtros de listas (buscador de chats). */
export const coincide = (texto: string, consulta: string): boolean => puntuar(texto, consulta) !== null;

/**
 * Filtra y ordena por relevancia. Empate = orden declarado.
 * Devuelve una lista NUEVA: no muta la entrada.
 */
export const filtrarComandos = <T extends ComandoPaleta>(comandos: readonly T[], consulta: string): T[] => {
  const vistos = new Set<string>();
  const conPuntos: { item: T; puntos: number; orden: number }[] = [];

  comandos.forEach((item, orden) => {
    if (vistos.has(item.id)) return;
    const alias = (item.alias || []).reduce<number | null>((mejor, a) => {
      const p = puntuar(a, consulta);
      if (p === null) return mejor;
      return mejor === null || p < mejor ? p : mejor;
    }, null);
    const propio = puntuar(item.titulo, consulta, item.atajo);
    const puntos = [propio, alias].filter((p): p is number => p !== null).sort((a, b) => a - b)[0];
    if (puntos === undefined) return;
    vistos.add(item.id);
    conPuntos.push({ item, puntos, orden });
  });

  conPuntos.sort((a, b) => a.puntos - b.puntos || a.orden - b.orden);
  return conPuntos.map((x) => x.item);
};

/**
 * Mueve la selección con envoltura, sin salir del rango.
 * `total === 0` devuelve -1 (nada seleccionable).
 */
export const moverSeleccion = (actual: number, delta: number, total: number): number => {
  if (total <= 0) return -1;
  const base = actual < 0 || actual >= total ? 0 : actual;
  return (((base + delta) % total) + total) % total;
};

/** «Ctrl+Shift+P» → ["Ctrl", "Shift", "P"] para pintar teclas sueltas. */
export const partirAtajo = (atajo?: string): string[] =>
  (atajo || "")
    .split("+")
    .map((t) => t.trim())
    .filter(Boolean);
