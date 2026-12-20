/**
 * probar-video-r21.ts — LA PRUEBA DEL MOTOR DE VIDEO (R21)
 * =========================================================
 *
 * No necesita ffmpeg, ni red, ni Ollama: prueba el criterio (pista, guion,
 * voces, marcas, render, verificación) que es donde están los errores caros.
 *
 *   npx tsx scripts/probar-video-r21.ts
 *
 * Incluye DEFECTOS SEMBRADOS: si alguien vuelve a meter `-shortest`, si el audio
 * deja de recortarse a su hueco, si las fronteras dejan de ser contiguas o si el
 * reparto de voces deja de heredar, esto se pone rojo con nombre y número.
 */

import { aFrames, aSegundos, construirPista, decidirEncaje, verificarPista, type EscenaResuelta } from "../src/engine/video/pista";
import { parsearGuion, validarGuion, escenasResueltas, estimarSegundos, duracionEstimada } from "../src/engine/video/guion";
import { planDeSintesis, resolverVoz, partirParaVoz, guionSapi, ssmlDeLinea, repartoDeVoces, limpiarParaVoz } from "../src/engine/video/voces";
import { comandoRender, tieneShortest, rutaParaFiltro, PRESETS } from "../src/engine/video/render";
import { parsearSilencios, marcasDeFrase, grillaDeGolpes, encajarAMarca, srtDesdePista } from "../src/engine/video/marcas";
import { fpsDeCadena, interpretarFfprobe, verificarSalida, todoVerde, planHojaDeContacto } from "../src/engine/video/verificar";

let ok = 0;
const fallos: string[] = [];
function c(nombre: string, condicion: boolean, detalle = ""): void {
  if (condicion) { ok += 1; return; }
  fallos.push(`${nombre}${detalle ? ` — ${detalle}` : ""}`);
}
const cerca = (a: number, b: number, tol = 1e-6): boolean => Math.abs(a - b) <= tol;

// ─── 1. Cuantización a frames ────────────────────────────────────────────────
c("30 fps: 1 s son 30 frames", aFrames(1, 30) === 30);
c("30 fps: 3,214 s son 96 frames (redondeo, no truncado)", aFrames(3.214, 30) === 96, String(aFrames(3.214, 30)));
c("ida y vuelta exacta en un instante alineado al frame", cerca(aSegundos(aFrames(2.0, 30), 30), 2.0, 1e-9));
c("redondear 2,017 s a 30 fps no se aleja más de un frame", Math.abs(aSegundos(aFrames(2.017, 30), 30) - 2.017) <= 1 / 30 + 1e-9);
c("fps inválido devuelve 0, no NaN", aFrames(1, 0) === 0 && Number.isFinite(aFrames(1, 0)));

// ─── 2. Pista: contigüidad y suma exacta ─────────────────────────────────────
const escenas: EscenaResuelta[] = [
  {
    id: "e1",
    fuente: { modo: "generada", prompt: "mesa con harina", tipo: "imagen" },
    tramos: [
      { id: "e01-l01", segundos: 2.017, texto: "Todo empieza con harina.", personaje: "narrador", pausaDespues: 0.3 },
      { id: "e01-l02", segundos: 1.333, texto: "¿Y la sal?", personaje: "nico" },
    ],
    movimiento: true,
  },
  { id: "e2", fuente: { modo: "subida", ruta: "C:/fotos/horno.png", tipo: "imagen" }, tramos: [], segundosMudos: 2.5 },
];
const armado = construirPista(escenas, { fps: 30, ancho: 1920, alto: 1080 });
c("la pista se arma", armado.ok, armado.errores.join(" | "));
const pista = armado.pista!;
const framesClips = pista.clips.reduce((s, x) => s + x.frames, 0);
const framesAudio = pista.tramos.reduce((s, x) => s + x.frames, 0);
c("los frames de audio y de video coinciden exactamente", framesClips === framesAudio, `${framesClips} vs ${framesAudio}`);
c("la suma de clips es el total declarado", framesClips === pista.framesTotales);
c("la duración es frames/fps, sin residuo", cerca(pista.duracion, pista.framesTotales / 30));
c("los clips son contiguos (sin huecos ni solapes)", pista.clips.every((c2, i) => (i === 0 ? c2.desde === 0 : cerca(c2.desde, pista.clips[i - 1].hasta, 1e-9))));
c("el último clip termina en la duración de la pista", cerca(pista.clips[pista.clips.length - 1].hasta, pista.duracion, 1e-9));
c("cada tramo dura un entero de frames", pista.tramos.every((t) => cerca(t.segundos, t.frames / 30, 1e-9)));
c("la pausa se convirtió en un tramo de silencio propio", pista.tramos.some((t) => t.silencio && t.clave === "silencio-e01-l01"));
c("la escena muda respetó sus 2,5 s", pista.clips[1].frames === 75, String(pista.clips[1].frames));
c("hay un subtítulo por cada línea con texto", pista.subtitulos.length === 2, String(pista.subtitulos.length));
c("los subtítulos no se salen de la pista", pista.subtitulos.every((s) => s.hasta <= pista.duracion + 1e-9));
c("verificarPista no encuentra problemas en una pista sana", verificarPista(pista).length === 0, verificarPista(pista).join(" | "));

// defecto sembrado 1: hueco en el medio
const rota = { ...pista, clips: pista.clips.map((c2, i) => (i === 1 ? { ...c2, desde: c2.desde + 0.5 } : c2)) };
c("verificarPista caza un hueco entre clips", verificarPista(rota).some((e) => e.includes("Hueco o solape")));

// defecto sembrado 2: audio que no cierra con el video
const rota2 = { ...pista, tramos: pista.tramos.map((t, i) => (i === 0 ? { ...t, frames: t.frames + 1 } : t)) };
c("verificarPista caza audio que no suma como el video", verificarPista(rota2).some((e) => e.includes("El audio suma")));

// ─── 3. Errores que se atajan antes de renderizar ────────────────────────────
const sinPrompt = construirPista([{ id: "x", fuente: { modo: "generada", prompt: "  ", tipo: "imagen" }, tramos: [], segundosMudos: 2 }], { fps: 30 });
c("una escena generada sin prompt se rechaza con nombre", !sinPrompt.ok && sinPrompt.errores.some((e) => e.includes("prompt")));
const impar = construirPista([{ id: "x", fuente: { modo: "subida", ruta: "a.png", tipo: "imagen" }, tramos: [], segundosMudos: 2 }], { fps: 30, ancho: 1921, alto: 1080 });
c("una resolución impar se rechaza (yuv420p exige lados pares)", !impar.ok && impar.errores.some((e) => e.includes("impar")));
const sinNada = construirPista([], { fps: 30 });
c("una pista sin escenas se rechaza", !sinNada.ok);

// ─── 4. Encaje (recorte / velocidad / relleno) ───────────────────────────────
c("material más largo que el hueco → recorte", decidirEncaje(10, 6).encaje === "recorte");
const vel = decidirEncaje(10, 10.5);
c("falta 5% → velocidad, no relleno", vel.encaje === "velocidad" && cerca(vel.velocidad, 1 / 0.95, 1e-9), `${vel.encaje} ${vel.velocidad}`);
const rell = decidirEncaje(2, 10);
c("falta 400% → relleno declarado con aviso", rell.encaje === "kenburns" && Boolean(rell.aviso));
c("sin duración conocida → kenburns, avisado", decidirEncaje(null, 5).encaje === "kenburns");

// ─── 5. Marcas ───────────────────────────────────────────────────────────────
const stderrReal = [
  "[silencedetect @ 0x55f] silence_start: 0",
  "[silencedetect @ 0x55f] silence_end: 0.52 | silence_duration: 0.52",
  "[silencedetect @ 0x55f] silence_start: 3.214",
  "[silencedetect @ 0x55f] silence_end: 3,40 | silence_duration: 0,186",
  "[silencedetect @ 0x55f] silence_start: 7.9",
].join("\n");
const silencios = parsearSilencios(stderrReal);
c("parsea 2 silencios cerrados (el tercero está abierto)", silencios.length === 2, String(silencios.length));
c("acepta coma decimal en silence_end", silencios[1] && cerca(silencios[1].hasta, 3.4, 1e-9));
const frases = marcasDeFrase(silencios, { minPausa: 0.25 });
c("una pausa de 0,186 s NO es fin de frase", frases.length === 1 && cerca(frases[0].t, 0.52), String(frases.length));
c("sin marca cercana, el instante no se mueve", encajarAMarca(5, frases, { tolerancia: 0.2 }) === 5);
c("encajar 'antes' va a la marca previa", cerca(encajarAMarca(0.9, frases, { modo: "antes", tolerancia: 1 }), 0.52));
c("grilla de 120 bpm en 4 s da 9 golpes", grillaDeGolpes(120, 4).length === 9, String(grillaDeGolpes(120, 4).length));
const srt = srtDesdePista([{ desde: 1.5, hasta: 2.25, texto: "Hola" }]);
c("el SRT usa coma decimal y milisegundos", srt.includes("00:00:01,500 --> 00:00:02,250"), srt);

// ─── 6. Guion ────────────────────────────────────────────────────────────────
const textoGuion = [
  "# TITULO: Pan",
  "# PERSONAJE: narrador | Narrador | sapi:Microsoft Sabina Desktop|vel 0|tono 0",
  "# PERSONAJE: nico | Nico | sapi:Microsoft Helena Desktop|vel 2|tono -12",
  "# ESCENA: mesa con harina | movimiento",
  "narrador: Todo empieza con harina.",
  "nico: ¿Y la sal?",
  "# ESCENA: horno abierto | mudo 2.5",
].join("\n");
const leido = parsearGuion(textoGuion);
c("el guion de texto se parsea", leido.ok, leido.errores.join(" | "));
c("lee 2 personajes y 2 escenas", leido.guion?.personajes.length === 2 && leido.guion?.escenas.length === 2);
c("lee las voces con velocidad y tono", leido.guion?.personajes[1].voz?.velocidad === 2 && leido.guion?.personajes[1].voz?.tono === -12);
c("lee 'movimiento' y 'mudo 2.5'", leido.guion?.escenas[0].movimiento === true && leido.guion?.escenas[1].segundosMudos === 2.5);

const sinVozTotal = parsearGuion(["# ESCENA: algo | mudo 3"].join("\n"));
c("un guion sin ninguna voz se rechaza (no se entrega mudo por accidente)", !sinVozTotal.ok && sinVozTotal.errores.some((e) => e.includes("mudo")));

const mudoConLineas = parsearGuion(["# ESCENA: algo | mudo 3", "narrador: hola"].join("\n"));
c("escena con líneas y además 'mudo' se rechaza", !mudoConLineas.ok && mudoConLineas.errores.some((e) => e.includes("líneas y además")));

c("estimar es monótono y positivo", estimarSegundos("una dos tres") < estimarSegundos("una dos tres cuatro cinco seis siete ocho nueve diez") && estimarSegundos("hola") > 0);
c("la estimación del guion completo no es cero", duracionEstimada(leido.guion!) > 1);

const sinDuraciones = escenasResueltas(leido.guion!, {});
c("sin audio medido, no se inventa: error con el id de la línea", sinDuraciones.errores.length > 0 && sinDuraciones.errores[0].includes("e01-l01"));
c("validarGuion acepta un guion sano", validarGuion(leido.guion!).length === 0);

// ─── 7. Voces ────────────────────────────────────────────────────────────────
const g = leido.guion!;
const vozNico = resolverVoz(g, "nico");
const vozNadie = resolverVoz(g, "fantasma");
c("un personaje con voz la conserva", vozNico.nombre === "Microsoft Helena Desktop" && vozNico.origen === "personaje");
c("un personaje sin voz hereda la del narrador (declarado)", vozNadie.nombre === "Microsoft Sabina Desktop" && vozNadie.origen === "narrador");
c("sin narrador ni defecto, la voz es 'nada' (no se inventa)", resolverVoz({ ...g, personajes: [{ id: "x", nombre: "X" }] }, "x").motor === "nada");

const plan = planDeSintesis(g, { motor: "sapi", carpeta: "C:/tmp", separador: "\\\\" });
c("el plan de síntesis tiene una entrada por línea", plan.items.length === 2, String(plan.items.length));
c("cada wav lleva el id de su línea", plan.items.some((i) => i.ruta.endsWith("e01-l01.wav")));

const largo = "Frase uno. " + "palabra ".repeat(200) + ". Frase final.";
const partes = partirParaVoz(largo, 120);
c("un texto largo se parte en pedazos que respetan el máximo", partes.every((p) => p.length <= 120), partes.map((p) => p.length).join(","));
c("partir no pierde palabras", partes.join(" ").replace(/\s+/g, " ").trim() === limpiarParaVoz(largo).replace(/\s+/g, " ").trim());

const cmdSapi = guionSapi(plan.items[0], "C:/tmp/x.wav");
c("el script de SAPI selecciona la voz y usa SSML", cmdSapi.includes("SelectVoice") && cmdSapi.includes("SpeakSsml"));
c("el SSML lleva el tono del personaje", ssmlDeLinea(plan.items.find((i) => i.personaje === "nico") ?? plan.items[0]).includes('pitch="-12%"'));
c("las comillas no rompen el SSML ni el script", guionSapi({ ...plan.items[0], texto: "dijo 'hola'" }, "C:/tmp/x.wav").includes("&apos;hola&apos;"));
c("el reparto cuenta líneas por personaje", repartoDeVoces(g).find((r) => r.personaje === "narrador")?.lineas === 1);

// ─── 8. Render ───────────────────────────────────────────────────────────────
const duraciones: Record<string, number> = { "e01-l01": 2.017, "e01-l02": 1.333 };
const resueltas = escenasResueltas(g, duraciones);
const pistaGuion = construirPista(resueltas.escenas, { fps: 30, ancho: 1920, alto: 1080 }).pista!;
const wavs: Record<string, string> = {};
for (const t of pistaGuion.tramos) if (!t.silencio) wavs[t.clave] = `C:/tmp/${t.clave}.wav`;
const medios = [
  { escena: "escena-1", ruta: "C:/tmp/e1.png", tipo: "imagen" as const, duracionFuente: null },
  { escena: "escena-2", ruta: "C:/tmp/e2.png", tipo: "imagen" as const, duracionFuente: null },
];
const cmd = comandoRender(pistaGuion, { salida: "C:/out/pan.mp4", medios, wavs, calidad: "final" });
c("el render se arma", cmd.ok, cmd.errores.join(" | "));
c("★ la línea NO contiene -shortest (defecto sembrado)", !tieneShortest(cmd.argumentos) && !cmd.argumentos.includes("-shortest"));
c("el final se fija con -t igual a la duración de la pista", (() => { const i = cmd.argumentos.lastIndexOf("-t"); return i >= 0 && cerca(Number(cmd.argumentos[i + 1]), pistaGuion.duracion, 1e-6); })());
c("cada tramo de audio se recorta a su duración exacta (atrim)", pistaGuion.tramos.every((t) => cmd.argumentos.join(" ").includes(`atrim=0:${t.segundos.toFixed(6)}`)));
c("el audio termina en loudnorm -14 LUFS", cmd.argumentos.join(" ").includes("loudnorm=I=-14"));
c("el video cuantiza a fps constante", cmd.argumentos.join(" ").includes("-r 30"));
c("el mp4 queda con faststart", cmd.argumentos.join(" ").includes("faststart"));
c("proxy baja resolución y sube CRF", PRESETS.proxy.escala(pistaGuion).ancho === 854 && PRESETS.proxy.crf > PRESETS.final.crf);

const cmdMusica = comandoRender(pistaGuion, { salida: "o.mp4", medios, wavs, musica: "C:/tmp/musica.mp3" });
c("con música aparece el ducking por sidechain", cmdMusica.argumentos.join(" ").includes("sidechaincompress"));
c("con música la voz y la mezcla no se suman de más", cmdMusica.argumentos.join(" ").includes("amix=inputs=2"));

const cmdSubs = comandoRender(pistaGuion, { salida: "o.mp4", medios, wavs, subtitulos: { modo: "quemar", ruta: "C:\\out\\subs.srt" } });
c("los subtítulos quemados escapan la ruta de Windows", cmdSubs.argumentos.join(" ").includes("subtitles='C\\:/out/subs.srt'"));
c("rutaParaFiltro escapa los dos puntos", rutaParaFiltro("C:\\a\\b.srt") === "C\\:/a/b.srt", rutaParaFiltro("C:\\a\\b.srt"));

const faltaWav = comandoRender(pistaGuion, { salida: "o.mp4", medios, wavs: {} });
c("sin wavs, el render se niega (no renderiza mudo sin decirlo)", !faltaWav.ok && faltaWav.errores.some((e) => e.includes("wav")));
const faltaMedio = comandoRender(pistaGuion, { salida: "o.mp4", medios: [medios[0]], wavs });
c("sin medio para una escena, el render se niega con el nombre", !faltaMedio.ok && faltaMedio.errores.some((e) => e.includes("escena-2")));

// ─── 9. Verificación ─────────────────────────────────────────────────────────
c("30000/1001 se lee como 29,97 y no como 30000", cerca(fpsDeCadena("30000/1001"), 29.97002997, 1e-6));
const json = JSON.stringify({
  streams: [
    { codec_type: "video", codec_name: "h264", width: 1920, height: 1080, r_frame_rate: "30/1" },
    { codec_type: "audio", codec_name: "aac" },
  ],
  format: { duration: "12.500", bit_rate: "4000000" },
});
const leidoProbe = interpretarFfprobe(json);
c("ffprobe se interpreta (duración, cuadro, audio)", leidoProbe.ok && leidoProbe.real?.duracion === 12.5 && leidoProbe.real?.tieneAudio === true);
c("un JSON roto no rompe el programa", !interpretarFfprobe("no es json").ok);
const verde = verificarSalida({ duracion: 12.5, ancho: 1920, alto: 1080, fps: 30, tieneAudio: true }, leidoProbe.real!);
c("una salida correcta da todo verde", todoVerde(verde), verde.filter((c2) => !c2.ok).map((c2) => c2.nombre).join(","));
const desfasado = verificarSalida({ duracion: 13.0, ancho: 1920, alto: 1080, fps: 30, tieneAudio: true }, leidoProbe.real!);
c("medio segundo de diferencia se detecta como falla", !todoVerde(desfasado));
const sinAudio = verificarSalida({ duracion: 12.5, ancho: 1920, alto: 1080, fps: 30, tieneAudio: true }, { ...leidoProbe.real!, tieneAudio: false });
c("un video mudo se detecta como falla", !todoVerde(sinAudio));

const tiempos = planHojaDeContacto(pistaGuion.clips, 12);
c("la hoja de contacto no pasa de 12 frames y cae dentro del video", tiempos.length <= 12 && tiempos.every((t) => t >= 0 && t <= pistaGuion.duracion));

// ─── 10. La prueba que ata todo ──────────────────────────────────────────────
const sumaTramos = pistaGuion.tramos.reduce((s, t) => s + t.segundos, 0);
c("★ el render dura exactamente lo que suman sus tramos (sin -shortest)", cerca(sumaTramos, pistaGuion.duracion, 1e-6), `${sumaTramos} vs ${pistaGuion.duracion}`);
c("★ las duraciones estimadas del guion no entran al render (solo las medidas)", pistaGuion.duracion < duracionEstimada(g) * 2 + 1);

// ─── Resultado ───────────────────────────────────────────────────────────────
const total = ok + fallos.length;
if (fallos.length) {
  console.log(`FALLOS (${fallos.length} de ${total}):`);
  for (const f of fallos) console.log(`  ✗ ${f}`);
  console.log(`\n${ok}/${total} comprobaciones OK`);
  process.exit(1);
}
console.log(`✅ R21 · MOTOR DE VIDEO: ${ok}/${total} comprobaciones en verde.`);
console.log("   (sin ffmpeg, sin red: pista, guion, voces, marcas, render y verificación)");
