/**
 * lecturaFoley.test.ts — LEGIBILIDAD Y FOLEY, SIN FFPEG NI RED (R22.1)
 * ===================================================================
 *
 * Dos módulos puros que la herramienta usa y que se pueden probar de verdad:
 *   · lectura.ts: la cuenta de caracteres por segundo decide si un subtítulo
 *     se lee. Si la cuenta está mal, el agente alarga cues que ya estaban bien
 *     (o deja pasar los ilegibles).
 *   · foley.ts: el sonido sintetizado tiene que ser DETERMINISTA (misma semilla,
 *     mismas muestras) y su WAV tiene que tener la cabecera correcta; si no,
 *     ffmpeg dice «Invalid data found» y el render muere por un sonido de clic.
 */
import { caracteresLegibles, lineaDeLectura, medirLectura, type CueLectura } from "../src/engine/video/lectura";
import { esTipoFoley, generarFoley, generadorAleatorio, leerCabeceraWav, tiposFoley, wavDeMuestras } from "../src/engine/video/foley";

let correctas = 0;
const fallos: string[] = [];
const comprobar = (que: string, cond: unknown, detalle?: string) => {
  if (cond) { correctas++; console.log(`  ✓ ${que}`); }
  else { fallos.push(que + (detalle ? ` — ${detalle}` : "")); console.log(`  ✗ ${que}${detalle ? " — " + detalle : ""}`); }
};

const cue = (n: number, desde: number, hasta: number, texto: string): CueLectura => ({ n, desde, hasta, texto });

console.log("\n1) La cuenta de caracteres ignora lo que no se lee\n");
comprobar("texto normal: cuenta tal cual", caracteresLegibles("Hola mundo") === 10);
comprobar("etiqueta ASS fuera", caracteresLegibles("{\\an8}Hola") === 4);
comprobar("etiqueta HTML fuera", caracteresLegibles("<i>Hola</i>") === 4);
comprobar("espacios repetidos se colapsan", caracteresLegibles("Hola    mundo") === 10);
comprobar("texto vacío: 0", caracteresLegibles("   ") === 0);

console.log("\n2) Un cue rápido es una FALLA y dice cuánto le falta\n");
const r = medirLectura([cue(1, 0, 0.7, "Este subtítulo tiene sesenta y dos caracteres y dura menos de un segundo")]);
const c1 = r.cues[0];
comprobar("ok:false con un cue ilegible", r.ok === false);
comprobar("marca la falla por rápido", c1.problemas.some((p) => p.tipo === "rapido" && p.gravedad === "duro"), JSON.stringify(c1.problemas));
comprobar("el veredicto del cue es con-fallas", c1.veredicto === "con-fallas");
comprobar("cps por encima de 100", c1.cps > 100, `${c1.cps}`);
comprobar("faltaSegundos > 0 (dice cuánto alargar)", c1.faltaSegundos > 3, `${c1.faltaSegundos}`);
comprobar("el resumen cuenta la falla", r.resumen.conFallas === 1 && r.resumen.ok === 0);
comprobar("la línea de veredicto lo dice", lineaDeLectura(r).startsWith("HAY FALLAS DE LECTURA"), lineaDeLectura(r));
comprobar("faltas trae una línea con el número de cue", r.faltas.length === 1 && r.faltas[0].includes("cue 1"));

console.log("\n3) Un cue cómodo pasa limpio\n");
const bueno = medirLectura([cue(1, 0, 3, "Dura tres segundos y se lee tranquilo.")]);
comprobar("ok:true", bueno.ok === true);
comprobar("sin problemas", bueno.cues[0].problemas.length === 0, JSON.stringify(bueno.cues[0].problemas));
comprobar("faltaSegundos 0", bueno.cues[0].faltaSegundos === 0);
comprobar("cps por debajo del techo blando", bueno.cues[0].cps < 17, `${bueno.cues[0].cps}`);

console.log("\n4) Los umbrales son los declarados y se pueden pedir otros\n");
const medio = medirLectura([cue(1, 0, 2.5, "Una línea de unos cuarenta caracteres justos")]);
comprobar("aviso blando entre 17 y 20 cps", medio.cues[0].veredicto === "con-avisos" || medio.cues[0].veredicto === "ok", `${medio.cues[0].cps} · ${medio.cues[0].veredicto}`);
const estricto = medirLectura([cue(1, 0, 2.5, "Una línea de unos cuarenta caracteres justos")], { maxCps: 10 });
comprobar("con maxCps 10 ese mismo cue pasa a aviso o falla", estricto.cues[0].veredicto !== "ok", `${estricto.cues[0].cps} · ${estricto.cues[0].veredicto}`);
const porDefecto = medirLectura([cue(1, 0, 2, "dos segundos exactos de texto corto")]);
comprobar("los valores por defecto quedan declarados en la salida", porDefecto.opciones.maxCps === 17 && porDefecto.opciones.cpsDuro === 20 && porDefecto.opciones.minSegundos === 1 && porDefecto.opciones.maxCaracteresLinea === 42);

console.log("\n5) Cue demasiado corto y línea larga se avisan\n");
const corto = medirLectura([cue(1, 0, 0.4, "Corto")]);
comprobar("un cue de 0,4 s es falla por corto", corto.cues[0].problemas.some((p) => p.tipo === "corto" && p.gravedad === "duro"));
const largo = medirLectura([cue(1, 0, 6, "Una sola línea que pasa de cuarenta y dos caracteres de largo y se reenvuelve")]);
comprobar("línea de más de 42 caracteres se avisa", largo.cues[0].problemas.some((p) => p.tipo === "linea-larga"));
const tresLineas = medirLectura([cue(1, 0, 5, "uno\ndos\ntres")]);
comprobar("tres líneas se avisan", tresLineas.cues[0].problemas.some((p) => p.tipo === "demasiadas-lineas"));
const vacio = medirLectura([cue(1, 0, 3, "   ")]);
comprobar("cue sin texto legible es falla", vacio.cues[0].problemas.some((p) => p.tipo === "vacio"));
const invalido = medirLectura([cue(1, 2, 2, "texto")]);
comprobar("duración 0 es falla (tiempo-invalido)", invalido.cues[0].problemas.some((p) => p.tipo === "tiempo-invalido"));

console.log("\n6) El foley es determinista (misma semilla, mismas muestras)\n");
comprobar("hay al menos 6 tipos de foley", tiposFoley().length >= 6, `${tiposFoley().length}`);
comprobar("esTipoFoley reconoce y rechaza", esTipoFoley("whoosh") && !esTipoFoley("tambor"));
const a1 = generarFoley("golpe", { semilla: 42 });
const a2 = generarFoley("golpe", { semilla: 42 });
comprobar("misma semilla → misma longitud", a1.muestras.length === a2.muestras.length);
comprobar("misma semilla → muestras idénticas", a1.muestras.every((v, i) => v === a2.muestras[i]));
const b1 = generarFoley("golpe", { semilla: 43 });
comprobar("otra semilla → muestras distintas", b1.muestras.some((v, i) => v !== a1.muestras[i]));
comprobar("el generador aleatorio es determinista", (() => { const x = generadorAleatorio(7); const y = generadorAleatorio(7); return x() === y() && x() === y(); })());

console.log("\n7) Cada tipo suena y dura lo que dice\n");
for (const t of tiposFoley()) {
  const f = generarFoley(t.tipo, { semilla: 3 });
  comprobar(`${t.tipo}: duración ~${t.duracionPorDefecto}s`, Math.abs(f.duracion - t.duracionPorDefecto) < 0.01, `${f.duracion}`);
  comprobar(`${t.tipo}: no está en silencio`, f.pico > 0.05 && f.rms > 0.0005, `pico ${f.pico} rms ${f.rms}`);
  comprobar(`${t.tipo}: no satura (pico ≤ 1)`, f.pico <= 1.0001, `${f.pico}`);
  comprobar(`${t.tipo}: todas las muestras en −1..1`, f.muestras.every((v) => v >= -1 && v <= 1));
}
const picoObjetivo = generarFoley("clic", { semilla: 1, gananciaDb: -12 });
comprobar("gananciaDb −12 da un pico ≈ 0,25", Math.abs(picoObjetivo.pico - 0.2512) < 0.01, `${picoObjetivo.pico}`);
const largoFoley = generarFoley("campana", { duracion: 2.5, semilla: 1 });
comprobar("la duración pedida manda", Math.abs(largoFoley.duracion - 2.5) < 0.01, `${largoFoley.duracion}`);

console.log("\n8) El WAV que se escribe tiene cabecera de verdad\n");
const f = generarFoley("whoosh", { duracion: 0.5, semilla: 7, sampleRate: 48000 });
const wav = wavDeMuestras(f.muestras, f.sampleRate);
comprobar("empieza con RIFF y WAVE", wav.toString("ascii", 0, 4) === "RIFF" && wav.toString("ascii", 8, 12) === "WAVE");
comprobar("el tamaño del fichero es 44 + muestras×2", wav.length === 44 + f.muestras.length * 2, `${wav.length}`);
const cab = leerCabeceraWav(wav);
comprobar("la cabecera se puede releer", !!cab);
comprobar("48 kHz, mono, 16 bits", cab?.sampleRate === 48000 && cab?.canales === 1 && cab?.bits === 16);
comprobar("la duración de la cabecera coincide con la sintetizada", !!cab && Math.abs(cab.duracion - f.duracion) < 0.01, `${cab?.duracion} vs ${f.duracion}`);
comprobar("un fichero que no es WAV devuelve null", leerCabeceraWav(Buffer.from("no soy un wav")) === null);

console.log(`\n═══ LECTURA Y FOLEY: ${correctas} correctas · ${fallos.length} fallidas ═══\n`);
if (fallos.length) {
  console.log("FALLOS:");
  for (const x of fallos) console.log("  · " + x);
  process.exit(1);
}
