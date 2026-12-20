/**
 * edicion.ts — EDITAR LA PISTA SIN ROMPER EL TIEMPO (R22)
 * ========================================================
 *
 * El agente necesita iterar: "ese clip va después", "cortá el silencio del
 * final", "acá faltan 400 ms de aire antes de la respuesta". Cada operación se
 * aplica sobre la pista construida, NO sobre el guion, y devuelve una pista
 * NUEVA que pasa por las mismas validaciones de R21 (contigüidad, frames
 * enteros, audio == video). Si una operación no se puede aplicar sin romper la
 * regla del audio-manda, dice por qué con nombre de clip o tramo.
 *
 * El truco estructural: agrupar tramos por clip. El constructor de R21 emite
 * los tramos de cada escena en orden y sumando exactamente los frames del
 * clip, así que el grouping es determinístico: se consume del frente de la
 * lista hasta cerrar cada clip. Sin adivinar claves.
 *
 * PURIDAD: pista en, pista fuera.
 */

import type { ClipPista, Pista, TramoRender, FuenteMedio } from "./pista";
import { aFrames, aSegundos, verificarPista } from "./pista";
import type { Marca } from "./marcas";
import { encajarAMarca } from "./marcas";

export interface EscenaViva {
  clip: ClipPista;
  tramos: TramoRender[];
}

export type Operacion =
  | { tipo: "quitar_clip"; clip: string }
  | { tipo: "mover_clip"; clip: string; a: number }
  | { tipo: "reordenar"; orden: string[] }
  | { tipo: "insertar_escena"; despues_de?: string; fuente: FuenteMedio; silencio?: number; lineas?: Array<{ clave: string; segundos: number; texto?: string; personaje?: string; pausa?: number }> }
  | { tipo: "recortar_silencio"; clip: string; lado: "inicio" | "fin"; frames?: number; hasta?: number }
  | { tipo: "cambiar_movimiento"; clip: string; movimiento: boolean }
  | { tipo: "cambiar_fuente"; clip: string; fuente: FuenteMedio }
  | { tipo: "poner_pausa"; clip: string; linea: string; segundos: number }
  | { tipo: "reemplazar_linea"; clip: string; clave: string; segundos: number; texto?: string }
  | { tipo: "extender_escena"; clip: string; frames: number; donde?: "fin" | "inicio" }
  | { tipo: "snap_a_marcas"; marcas: Marca[]; tolerancia?: number }
  | { tipo: "fijar_fps"; fps: number };

export interface ResultadoEdicion {
  ok: boolean;
  pista?: Pista;
  errores: string[];
  avisos: string[];
  /** Qué cambió, en una línea por operación aplicada. */
  diffs: string[];
}

/** Agrupa los tramos por clip consumiendo la lista en orden (invariante del constructor). */
export function agruparPorClip(pista: Pista): EscenaViva[] | string {
  const grupos: EscenaViva[] = [];
  let i = 0;
  for (const clip of pista.clips) {
    const tramos: TramoRender[] = [];
    let faltan = clip.frames;
    while (faltan > 0 && i < pista.tramos.length) {
      const t = pista.tramos[i];
      if (t.frames > faltan) {
        // Un tramo que desborda el clip: solo puede ser el último; se parte.
        const cabeza: TramoRender = { ...t, frames: faltan, segundos: aSegundos(faltan, pista.fps) };
        tramos.push(cabeza);
        // el resto no se pierde: se ajusta en la validación final
        i += 1;
        faltan = 0;
        break;
      }
      tramos.push(t);
      i += 1;
      faltan -= t.frames;
    }
    if (faltan > 0) return `El clip «${clip.id}» (escena «${clip.escena}») espera ${faltan} frame(s) de audio que no existen en la pista.`;
    grupos.push({ clip, tramos });
  }
  return grupos;
}

/** Reconstruye la pista desde grupos: re-numera clips, tiempos y subtítulos. */
export function reconstruir(pista: Pista, grupos: EscenaViva[], avisos: string[]): Pista {
  const fps = pista.fps;
  const clips: ClipPista[] = [];
  const tramos: TramoRender[] = [];
  const subtitulos: Pista["subtitulos"] = [];
  let acum = 0;
  grupos.forEach((g, idx) => {
    const frames = g.tramos.reduce((s, t) => s + t.frames, 0);
    clips.push({
      id: `clip-${idx + 1}`,
      escena: g.clip.escena,
      fuente: g.clip.fuente,
      desde: aSegundos(acum, fps),
      hasta: aSegundos(acum + frames, fps),
      frames,
      movimiento: g.clip.movimiento,
    });
    let dentro = acum;
    for (const t of g.tramos) {
      tramos.push({ ...t, segundos: aSegundos(t.frames, fps) });
      if (!t.silencio && (t.texto ?? "").trim()) {
        subtitulos.push({ desde: aSegundos(dentro, fps), hasta: aSegundos(dentro + t.frames, fps), texto: (t.texto as string).trim(), personaje: t.personaje });
      }
      dentro += t.frames;
    }
    acum += frames;
  });
  const out: Pista = {
    fps, ancho: pista.ancho, alto: pista.alto,
    duracion: aSegundos(acum, fps),
    framesTotales: acum,
    clips, tramos, subtitulos,
    musica: pista.musica,
  };
  return out;
}

function grupoDe(grupos: EscenaViva[], clipId: string): { g: EscenaViva; i: number } | null {
  const i = grupos.findIndex((x) => x.clip.id === clipId || x.clip.escena === clipId);
  return i >= 0 ? { g: grupos[i], i } : null;
}

/** Mueve fronteras de escena hacia marcas moviendo SOLO silencios. */
function snapGrupos(grupos: EscenaViva[], fps: number, marcas: Marca[], tolerancia: number): { diffs: string[]; avisos: string[] } {
  const diffs: string[] = [];
  const avisos: string[] = [];
  for (let i = 0; i < grupos.length - 1; i++) {
    let acum = 0;
    for (let k = 0; k <= i; k++) acum += grupos[k].tramos.reduce((s, t) => s + t.frames, 0);
    const tFrontera = aSegundos(acum, fps);
    const destino = encajarAMarca(tFrontera, marcas, { tolerancia });
    if (Math.abs(destino - tFrontera) < 1 / fps) continue;
    let delta = aFrames(destino, fps) - acum; // frames a mover la frontera
    const gIzq = grupos[i];
    const gDer = grupos[i + 1];
    // Ceder del cierre de la izquierda (delta>0 alarga; delta<0 achica).
    if (delta > 0) {
      const ultimo = gIzq.tramos[gIzq.tramos.length - 1];
      if (ultimo.silencio) ultimo.frames += delta;
      else gIzq.tramos.push({ clave: `silencio-snap-${gIzq.clip.escena}`, frames: delta, segundos: aSegundos(delta, fps), silencio: true });
      diffs.push(`frontera ${i + 1} movida +${delta} frames (${tFrontera.toFixed(3)} → ${destino.toFixed(3)} s)`);
    } else {
      const falta = -delta;
      const ultimo = gIzq.tramos[gIzq.tramos.length - 1];
      if (ultimo.silencio && ultimo.frames > falta) { ultimo.frames -= falta; diffs.push(`frontera ${i + 1} movida -${falta} frames`); }
      else if (gDer.tramos[0].silencio && gDer.tramos[0].frames > falta) { gDer.tramos[0].frames -= falta; diffs.push(`frontera ${i + 1} movida -${falta} frames (desde el aire de la escena siguiente)`); }
      else {
        const disponible = Math.max(0, (ultimo.silencio ? ultimo.frames - 1 : 0) + (gDer.tramos[0].silencio ? gDer.tramos[0].frames - 1 : 0));
        avisos.push(`frontera ${i + 1} no llegó a la marca ${destino.toFixed(3)} s: solo ${disponible} frame(s) de aire para ceder.`);
      }
    }
  }
  return { diffs, avisos };
}

/** Requanticar toda la pista a otro fps, conservando los segundos de cada tramo. */
function requantizar(pista: Pista, fpsNuevo: number): { pista?: Pista; errores: string[]; avisos: string[] } {
  const avisos: string[] = [];
  const grupos = agruparPorClip(pista);
  if (typeof grupos === "string") return { errores: [grupos], avisos };
  for (const g of grupos) {
    for (const t of g.tramos) {
      const seg = aSegundos(t.frames, pista.fps);
      t.frames = Math.max(1, aFrames(seg, fpsNuevo));
      t.segundos = aSegundos(t.frames, fpsNuevo);
    }
  }
  const out = reconstruir({ ...pista, fps: fpsNuevo }, grupos, avisos);
  avisos.push(`fps ${pista.fps} → ${fpsNuevo}: ${out.framesTotales} frames, ${out.duracion.toFixed(3)} s (requantizado tramo a tramo).`);
  return { pista: out, errores: [], avisos };
}

/**
 * Aplica una lista de operaciones en orden. Si una falla, devuelve los errores
 * SIN aplicar esa operación (las anteriores ya aplicadas quedan en la copia de
 * trabajo: el llamador guarda la versión anterior, así que "no se rompe nada").
 */
export function aplicarOperaciones(pistaOriginal: Pista, operaciones: Operacion[]): ResultadoEdicion {
  const errores: string[] = [];
  const avisos: string[] = [];
  const diffs: string[] = [];
  let pista: Pista = JSON.parse(JSON.stringify(pistaOriginal));

  for (const [n, op] of operaciones.entries()) {
    const mar = `op ${n + 1} (${op.tipo})`;
    const gruposOr = agruparPorClip(pista);
    if (typeof gruposOr === "string") { errores.push(`${mar}: ${gruposOr}`); break; }
    const grupos = gruposOr;

    if (op.tipo === "quitar_clip") {
      const encontrado = grupoDe(grupos, op.clip);
      if (!encontrado) { errores.push(`${mar}: no existe el clip «${op.clip}».`); continue; }
      const g = encontrado.g;
      grupos.splice(encontrado.i, 1);
      if (!grupos.length) { errores.push(`${mar}: la pista quedaría vacía: para borrar todo, borra la pista.`); continue; }
      diffs.push(`eliminado «${g.clip.escena}» (${g.clip.frames} frames)`);
      pista = reconstruir(pista, grupos, avisos);
      continue;
    }

    if (op.tipo === "mover_clip") {
      const encontrado = grupoDe(grupos, op.clip);
      if (!encontrado) { errores.push(`${mar}: no existe el clip «${op.clip}».`); continue; }
      const g = encontrado.g;
      const destino = Math.max(0, Math.min(grupos.length - 1, Math.round(op.a)));
      const [item] = grupos.splice(encontrado.i, 1);
      grupos.splice(destino, 0, item);
      diffs.push(`«${item.clip.escena}» movido a la posición ${destino + 1}`);
      pista = reconstruir(pista, grupos, avisos);
      continue;
    }

    if (op.tipo === "reordenar") {
      const nuevos: EscenaViva[] = [];
      const copia = [...grupos];
      for (const id of op.orden) {
        const g = copia.find((x) => x.clip.id === id || x.clip.escena === id);
        if (!g) { errores.push(`${mar}: «${id}» no está en la pista.`); break; }
        nuevos.push(g);
        copia.splice(copia.indexOf(g), 1);
      }
      if (nuevos.length + copia.length !== grupos.length || copia.length > 0) {
        if (errores[errores.length - 1]?.includes(mar)) continue;
        errores.push(`${mar}: el orden no cubre todos los clips (faltan ${copia.map((c) => c.clip.escena).join(", ")}).`);
        continue;
      }
      diffs.push(`orden: ${nuevos.map((x) => x.clip.escena).join(" → ")}`);
      pista = reconstruir(pista, nuevos, avisos);
      continue;
    }

    if (op.tipo === "insertar_escena") {
      const nuevoId = `escena-x${Date.now() % 100000}-${grupos.length + 1}`.toLowerCase();
      const tramos: TramoRender[] = [];
      if (op.lineas?.length) {
        for (const l of op.lineas) {
          if (!(l.segundos > 0)) { errores.push(`${mar}: la línea «${l.clave}» no trae segundos medidos: sintetizala primero (voz_sintetizar) y pasá su duración.`); break; }
          tramos.push({ clave: l.clave, frames: Math.max(1, aFrames(l.segundos, pista.fps)), segundos: aSegundos(Math.max(1, aFrames(l.segundos, pista.fps)), pista.fps), silencio: false, texto: l.texto, personaje: l.personaje });
          if (l.pausa && l.pausa > 0) {
            const fr = aFrames(l.pausa, pista.fps);
            if (fr > 0) tramos.push({ clave: `silencio-${l.clave}`, frames: fr, segundos: aSegundos(fr, pista.fps), silencio: true });
          }
        }
        if (!tramos.length) continue;
      } else {
        const seg = op.silencio ?? 3;
        const fr = Math.max(1, aFrames(seg, pista.fps));
        tramos.push({ clave: `silencio-${nuevoId}`, frames: fr, segundos: aSegundos(fr, pista.fps), silencio: true });
      }
      const clip: ClipPista = { id: "pendiente", escena: nuevoId, fuente: op.fuente, desde: 0, hasta: 0, frames: 1, movimiento: false };
      const idx = op.despues_de ? (grupoDe(grupos, op.despues_de)?.i ?? -1) : grupos.length - 1;
      if (idx < 0 && op.despues_de) { errores.push(`${mar}: no existe el clip «${op.despues_de}» para insertar después.`); continue; }
      grupos.splice(idx + 1, 0, { clip, tramos });
      diffs.push(`insertada escena muda ${tramos.reduce((s, t) => s + t.frames, 0)} frames después de «${op.despues_de ?? "ninguno"}»`);
      pista = reconstruir(pista, grupos, avisos);
      continue;
    }

    if (op.tipo === "recortar_silencio") {
      const encontrado = grupoDe(grupos, op.clip);
      if (!encontrado) { errores.push(`${mar}: no existe el clip «${op.clip}».`); continue; }
      const g = encontrado.g;
      if (!g.tramos.length) { errores.push(`${mar}: el clip «${op.clip}» no tiene tramos.`); continue; }
      const idxT = op.lado === "inicio" ? 0 : g.tramos.length - 1;
      const t = g.tramos[idxT];
      if (!t.silencio) { errores.push(`${mar}: el ${op.lado} de «${op.clip}» no es silencio («${t.clave}» habla): no recorto voz.`); continue; }
      const objetivoFrames = op.hasta !== undefined ? Math.max(1, aFrames(op.hasta, pista.fps)) : (op.frames ?? 1);
      const nuevo = op.hasta !== undefined ? objetivoFrames : Math.max(1, t.frames - objetivoFrames);
      if (nuevo === t.frames) { avisos.push(`${mar}: «${t.clave}» ya duraba eso.`); continue; }
      diffs.push(`«${t.clave}»: ${t.frames} → ${nuevo} frames`);
      t.frames = nuevo;
      t.segundos = aSegundos(nuevo, pista.fps);
      pista = reconstruir(pista, grupos, avisos);
      continue;
    }

    if (op.tipo === "cambiar_movimiento") {
      const encontrado = grupoDe(grupos, op.clip);
      if (!encontrado) { errores.push(`${mar}: no existe el clip «${op.clip}».`); continue; }
      const g = encontrado.g;
      g.clip.movimiento = Boolean(op.movimiento);
      diffs.push(`movimiento de «${g.clip.escena}» = ${g.clip.movimiento ? "ON" : "OFF"}`);
      pista = reconstruir(pista, grupos, avisos);
      continue;
    }

    if (op.tipo === "cambiar_fuente") {
      const encontrado = grupoDe(grupos, op.clip);
      if (!encontrado) { errores.push(`${mar}: no existe el clip «${op.clip}».`); continue; }
      const g = encontrado.g;
      if (op.fuente.modo === "subida" && !op.fuente.ruta) { errores.push(`${mar}: fuente subida sin ruta.`); continue; }
      if (op.fuente.modo === "generada" && !(op.fuente.prompt ?? "").trim()) { errores.push(`${mar}: fuente generada sin prompt.`); continue; }
      diffs.push(`fuente de «${g.clip.escena}» cambiada (${op.fuente.modo})`);
      g.clip.fuente = op.fuente;
      pista = reconstruir(pista, grupos, avisos);
      continue;
    }

    if (op.tipo === "poner_pausa") {
      const encontrado = grupoDe(grupos, op.clip);
      if (!encontrado) { errores.push(`${mar}: no existe el clip «${op.clip}».`); continue; }
      const g = encontrado.g;
      const idxL = g.tramos.findIndex((t) => t.clave === op.linea);
      if (idxL < 0) { errores.push(`${mar}: la línea «${op.linea}» no está en «${op.clip}».`); continue; }
      const fr = Math.max(0, aFrames(op.segundos, pista.fps));
      const siguiente = g.tramos[idxL + 1];
      if (siguiente && siguiente.silencio && siguiente.clave === `silencio-${op.linea}`) {
        if (fr === 0) g.tramos.splice(idxL + 1, 1);
        else { siguiente.frames = fr; siguiente.segundos = aSegundos(fr, pista.fps); }
      } else if (fr > 0) {
        g.tramos.splice(idxL + 1, 0, { clave: `silencio-${op.linea}`, frames: fr, segundos: aSegundos(fr, pista.fps), silencio: true });
      }
      diffs.push(`pausa tras «${op.linea}» = ${op.segundos} s`);
      pista = reconstruir(pista, grupos, avisos);
      continue;
    }

    if (op.tipo === "reemplazar_linea") {
      const encontrado = grupoDe(grupos, op.clip);
      if (!encontrado) { errores.push(`${mar}: no existe el clip «${op.clip}».`); continue; }
      const g = encontrado.g;
      const t = g.tramos.find((x) => x.clave === op.clave);
      if (!t) { errores.push(`${mar}: no existe el tramo «${op.clave}» en «${op.clip}».`); continue; }
      if (t.silencio) { errores.push(`${mar}: «${op.clave}» es silencio: no se reemplaza un silencio con voz (insertá la línea).`); continue; }
      const fr = Math.max(1, aFrames(op.segundos, pista.fps));
      diffs.push(`línea «${op.clave}»: ${t.frames} → ${fr} frames (audio nuevo medido)`);
      t.frames = fr;
      t.segundos = aSegundos(fr, pista.fps);
      if (op.texto !== undefined) t.texto = op.texto;
      pista = reconstruir(pista, grupos, avisos);
      continue;
    }

    if (op.tipo === "extender_escena") {
      const encontrado = grupoDe(grupos, op.clip);
      if (!encontrado) { errores.push(`${mar}: no existe el clip «${op.clip}».`); continue; }
      const g = encontrado.g;
      const fr = Math.round(op.frames);
      if (!(fr >= 1 && fr <= pista.fps * 60)) { errores.push(`${mar}: extender ${op.frames} frames está fuera de 1..${pista.fps * 60}.`); continue; }
      const nuevo: TramoRender = { clave: `silencio-ext-${g.clip.escena}-${fr}`, frames: fr, segundos: aSegundos(fr, pista.fps), silencio: true };
      if (op.donde === "inicio") g.tramos.unshift(nuevo); else g.tramos.push(nuevo);
      diffs.push(`«${g.clip.escena}» extendida ${fr} frames (${op.donde ?? "fin"})`);
      pista = reconstruir(pista, grupos, avisos);
      continue;
    }

    if (op.tipo === "snap_a_marcas") {
      if (!op.marcas?.length) { errores.push(`${mar}: snap sin marcas: pasá el resultado de audio_marcas.`); continue; }
      const r = snapGrupos(grupos, pista.fps, op.marcas, op.tolerancia ?? 0.4);
      diffs.push(...r.diffs);
      avisos.push(...r.avisos);
      if (r.diffs.length) pista = reconstruir(pista, grupos, avisos);
      continue;
    }

    if (op.tipo === "fijar_fps") {
      if (!(op.fps > 0 && op.fps <= 120)) { errores.push(`${mar}: fps inválido ${op.fps}.`); continue; }
      const r = requantizar(pista, op.fps);
      if (r.errores.length) { errores.push(`${mar}: ${r.errores.join(" | ")}`); continue; }
      avisos.push(...r.avisos);
      diffs.push(`fps → ${op.fps}`);
      pista = r.pista!;
      continue;
    }

    errores.push(`${mar}: operación desconocida — no la invento.`);
  }

  if (errores.length) return { ok: false, errores, avisos, diffs };
  const problemas = verificarPista(pista);
  if (problemas.length) return { ok: false, errores: [`tras aplicar las operaciones la pista no valida: ${problemas.join(" | ")}`], avisos, diffs };
  return { ok: true, pista, errores: [], avisos, diffs };
}

/** Resumen compacto para el modelo: "9 clips · 41.7 s · …". */
export function resumenPista(pista: Pista): string {
  const hablados = pista.tramos.filter((t) => !t.silencio).length;
  const movimiento = pista.clips.filter((c) => c.movimiento).length;
  return `${pista.clips.length} clip(s) · ${hablados} línea(s) · ${pista.duracion.toFixed(2)} s = ${pista.framesTotales} frames @ ${pista.fps}`
    + ` · ${pista.ancho}x${pista.alto}${movimiento ? ` · ${movimiento} con movimiento` : ""}`;
}
