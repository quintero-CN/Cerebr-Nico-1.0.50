/**
 * estilosVideo.test.ts — LOS ESTILOS DE CINE NO PUEDEN MENTIR (R22.1)
 * ==================================================================
 *
 * Un estilo es una receta con nombre. Si la receta nombra una transición que
 * el motor no acepta, o un campo de efecto que no existe, o un tinte que no
 * está en la tabla, el usuario pide «hacelo en estilo cine mudo» y el render
 * muere adentro de ffmpeg con un error que no dice nada.
 *
 * Esta suite cruza la biblioteca contra el MOTOR REAL, sin ffmpeg y sin red:
 *   1. cada estilo tiene id, nombre, categoría, paleta de 4 y un `reserva`
 *      honesto (lo que NO hace);
 *   2. su transición está en TRANSICIONES_VALIDAS y su duración en rango;
 *   3. su receta de efectos produce filtros DE VERDAD (cadenaEfectosVideo),
 *      con la cadencia puesta a prueba contra un fps destino;
 *   4. su tinte está en TINTES_VALIDOS y su paleta son hex de verdad;
 *   5. el plan (planDeEstilo) atenúa lo graduable y NO atenúa lo estructural;
 *   6. buscarEstilo tolera acentos, mayúsculas y guiones, y no adivina;
 *   7. el catálogo se puede filtrar por categoría y no se vacía.
 */
import { ESTILOS, buscarEstilo, categoriasDeEstilos, censoDeEstilos, listarEstilos, planDeEstilo, promptDeImagen, tintesUsados } from "../src/engine/video/estilos";
import { cadenaEfectosVideo, TINTES_VALIDOS } from "../src/engine/video/efectos";
import { TRANSICIONES_VALIDAS } from "../src/engine/video/transiciones";

let correctas = 0;
const fallos: string[] = [];
const comprobar = (que: string, cond: unknown, detalle?: string) => {
  if (cond) { correctas++; console.log(`  ✓ ${que}`); }
  else { fallos.push(que + (detalle ? ` — ${detalle}` : "")); console.log(`  ✗ ${que}${detalle ? " — " + detalle : ""}`); }
};

const estilos = Object.values(ESTILOS);
console.log(`\n1) La biblioteca existe y cada estilo se presenta (${estilos.length})\n`);
comprobar("hay al menos 12 estilos", estilos.length >= 12, `${estilos.length}`);
for (const e of estilos) {
  comprobar(`${e.id}: tiene nombre, categoría y para qué sirve`, !!e.nombre && !!e.categoria && !!e.cuando);
  comprobar(`${e.id}: paleta de 4 colores hex`, e.paleta.length === 4 && e.paleta.every((c) => /^#[0-9a-fA-F]{6}$/.test(c)), e.paleta.join(" "));
  comprobar(`${e.id}: declara su motivo y su límite (reserva)`, !!e.motivo && !!e.reserva && e.reserva.length > 30);
  comprobar(`${e.id}: el id coincide con su clave`, ESTILOS[e.id] === e);
}

console.log("\n2) Las transiciones de los estilos son válidas para el motor\n");
for (const e of estilos) {
  comprobar(`${e.id}: «${e.transicion.nombre}» está en la lista blanca`, (TRANSICIONES_VALIDAS as readonly string[]).includes(e.transicion.nombre), e.transicion.nombre);
  comprobar(`${e.id}: duración ${e.transicion.duracion}s en 0.03..3`, e.transicion.duracion >= 0.03 && e.transicion.duracion <= 3);
  comprobar(`${e.id}: volumen de música 0..1`, e.audio.volumenMusica >= 0 && e.audio.volumenMusica <= 1);
}

console.log("\n3) La receta de efectos produce filtros de verdad\n");
for (const e of estilos) {
  const r = cadenaEfectosVideo(e.efectos, { ancho: 1920, alto: 1080 }, 60, 30);
  comprobar(`${e.id}: sin errores de efectos`, r.errores.length === 0, r.errores.join(" | "));
  comprobar(`${e.id}: produce al menos un filtro`, r.filtros.length > 0, `${r.filtros.length}`);
  comprobar(`${e.id}: sin avisos de cadencia`, r.avisos.length === 0, r.avisos.join(" | "));
}

console.log("\n4) Los tintes usados existen y son los cuatro de la tabla\n");
for (const t of tintesUsados()) comprobar(`tinte «${t}» es válido`, (TINTES_VALIDOS as readonly string[]).includes(t));
comprobar("la biblioteca usa al menos tres tintes distintos", tintesUsados().length >= 3, tintesUsados().join(", "));

console.log("\n5) El plan atenúa lo graduable y respeta lo estructural\n");
const crt = ESTILOS["terminal-crt"];
const entero = planDeEstilo(crt, { intensidad: 1 });
const medio = planDeEstilo(crt, { intensidad: 0.5 });
comprobar("plan completo sin errores", entero.ok, entero.errores.join(" | "));
comprobar("plan completo conserva el tinte", entero.efectos.tinte === crt.efectos.tinte);
comprobar("a media intensidad el tinte NO cambia (es estructural)", medio.efectos.tinte === crt.efectos.tinte);
comprobar("a media intensidad la cadencia NO cambia", medio.efectos.cadencia === crt.efectos.cadencia);
comprobar("a media intensidad el grano baja a la mitad", Math.abs((medio.efectos.grano ?? 0) - (crt.efectos.grano ?? 0) / 2) < 1e-6, `${medio.efectos.grano}`);
comprobar("a media intensidad las scanlines bajan a la mitad", Math.abs((medio.efectos.lineasCRT ?? 0) - (crt.efectos.lineasCRT ?? 0) / 2) < 1e-6, `${medio.efectos.lineasCRT}`);
comprobar("a media intensidad se avisa qué no se atenuó", medio.avisos.some((a) => a.includes("NO se atenúa")), medio.avisos.join(" | "));
comprobar("el plan trae subtitulo, transición y música listos para video_render", !!entero.subtitulos?.estilo && !!entero.transicion?.nombre && entero.musica.volumen > 0);
comprobar("el plan trae la cadena de voz del estilo", !!entero.audioFxVoz);

console.log("\n6) Buscar un estilo tolera cómo lo escribe la gente (y no adivina)\n");
comprobar("por id exacto", buscarEstilo("terminal-crt")?.id === "terminal-crt");
comprobar("con espacios y mayúsculas", buscarEstilo("  Tinta China ")?.id === "tinta-china");
comprobar("con guion bajo", buscarEstilo("tinta_china")?.id === "tinta-china");
comprobar("por nombre con acentos", buscarEstilo("Xilografía / grabado")?.id === "xilografia", String(buscarEstilo("Xilografía / grabado")?.id));
comprobar("un estilo que no existe devuelve undefined (no adivina)", buscarEstilo("estilo-que-no-existe") === undefined);
comprobar("texto vacío devuelve undefined", buscarEstilo("   ") === undefined);

console.log("\n7) El catálogo se filtra y no se vacía\n");
const pantallas = listarEstilos("pantallas");
comprobar("filtrar por categoría devuelve algo", pantallas.length >= 3, `${pantallas.length}`);
comprobar("el filtro no se come categorías ajenas", pantallas.every((e) => e.categoria.toLowerCase().includes("pantalla")));
comprobar("sin filtro devuelve todos", listarEstilos().length === estilos.length);
comprobar("hay al menos 8 categorías", categoriasDeEstilos().length >= 8, categoriasDeEstilos().join(", "));
const c = censoDeEstilos();
comprobar("el censo cuenta los efectos que usa la biblioteca", c.camposDeEfecto.length >= 6, c.camposDeEfecto.join(", "));
comprobar("el censo nombra tinte, grano y cadencia", ["tinte", "grano", "cadencia"].every((k) => c.camposDeEfecto.includes(k)));

console.log("\n8) El prompt de imagen lleva el estilo adentro\n");
const p = promptDeImagen(ESTILOS["cine-mudo"], "una panadería a las seis de la mañana");
comprobar("el prompt nombra el estilo", p.includes(ESTILOS["cine-mudo"].nombre));
comprobar("el prompt lleva la paleta", ESTILOS["cine-mudo"].paleta.every((hex) => p.includes(hex)));
comprobar("el prompt pide sin texto en la imagen", /sin texto/i.test(p));
comprobar("el prompt conserva el sujeto pedido", p.includes("panadería"));

console.log(`\n═══ ESTILOS DE VIDEO: ${correctas} correctas · ${fallos.length} fallidas ═══\n`);
if (fallos.length) {
  console.log("FALLOS:");
  for (const f of fallos) console.log("  · " + f);
  process.exit(1);
}
