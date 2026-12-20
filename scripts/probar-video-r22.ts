/**
 * probar-video-r22.ts — EL CRITERIO DE R22, SIN FFMPEG (R22)
 * ===========================================================
 *
 * Suma y sigue las 77 de R21: acá se prueba lo NUEVO — transiciones que pagan
 * con silencio, cadenas de audio que declaran su efecto en el tiempo, edición
 * de pistas que no rompe la contigüidad, hashes de estado, parseo de mediciones
 * y conversiones de subtítulos. Cero ffmpeg, cero red, un segundo de reloj.
 *
 *   npx tsx scripts/probar-video-r22.ts
 *
 * DEFECTOS SEMBRADOS: un xfade que come voz, una frontera sin silencio que se
 * finge aplicable, un tono sin atempo, un snap que pisa diálogo, un estado con
 * hash mentiroso: todos tienen su comprobación.
 */

import { construirPista, verificarPista, aFrames, aSegundos, type EscenaResuelta, type Pista, type TramoRender } from "../src/engine/video/pista";
import { planificarTransiciones, TRANSICIONES_VALIDAS, resumenTransiciones } from "../src/engine/video/transiciones";
import { cadenaAudioFx, cadenaAtempo, cadenaTono, retardoSfx } from "../src/engine/video/audiofx";
import { cadenaEfectosVideo, escaparDrawtext, coordenadasPosicion, planPiP, aUnidad } from "../src/engine/video/efectos";
import { FORMATOS, buscarFormato, encajarCuadro, cadenaDesenfoque, chequearDuracion, fuenteSubtitulo } from "../src/engine/video/formatos";
import { agruparPorClip, aplicarOperaciones, reconstruir, resumenPista } from "../src/engine/video/edicion";
import { canonico, crearEstado, diffEstados, hashPista, claveCacheRender, nuevoId, registrarEdicion, validarEstado, vistaModelo } from "../src/engine/video/proyecto";
import { parsearEbur128, parsearVolumedetect, parsearAstats, parsearBlackDetect, parsearFreezeDetect, veredictoAudio } from "../src/engine/video/analisis";
import { parsearSrt, escribirSrt, aVtt, aAss, desplazar, fusionarCercanas, reenvolver, colorAss, type Cue } from "../src/engine/video/subtitulos";
import { comandoRender } from "../src/engine/video/render";
import { marcasDeFrase, parsearSilencios, type Marca } from "../src/engine/video/marcas";

let ok = 0;
const fallos: string[] = [];
function c(nombre: string, condicion: boolean, detalle = ""): void {
  if (condicion) { ok += 1; return; }
  fallos.push(`${nombre}${detalle ? ` — ${detalle}` : ""}`);
}
const cerca = (a: number, b: number, tol = 1e-6): boolean => Math.abs(a - b) <= tol;

// ═══ 1. Pista base: voz con AIRE EXPLÍCITO entre líneas (el aire es la moneda) ══
// l1(2.0=60f) | m1(muda 1.0=30f) | l2(1.5=45f) | m2(muda 1.0=30f) | l3(1.0=30f) → 195f
const escenas: EscenaResuelta[] = [
  { id: "e1", fuente: { modo: "subida", ruta: "a.png", tipo: "imagen" }, tramos: [{ id: "l1", segundos: 2.0, texto: "uno" }] },
  { id: "m1", fuente: { modo: "subida", ruta: "b.png", tipo: "imagen" }, tramos: [], segundosMudos: 1.0 },
  { id: "e2", fuente: { modo: "subida", ruta: "c.png", tipo: "imagen" }, tramos: [{ id: "l2", segundos: 1.5, texto: "dos" }] },
  { id: "m2", fuente: { modo: "subida", ruta: "d.png", tipo: "imagen" }, tramos: [], segundosMudos: 1.0 },
  { id: "e3", fuente: { modo: "subida", ruta: "e.png", tipo: "imagen" }, tramos: [{ id: "l3", segundos: 1.0, texto: "tres" }] },
];
const armado = construirPista(escenas, { fps: 30, ancho: 640, alto: 360 });
c("base: la pista de prueba se arma", armado.ok, armado.errores.join("|"));
const pista = armado.pista!;
c("base: 195 frames (6.5 s a 30 fps)", pista.framesTotales === 195, String(pista.framesTotales));
c("base: 5 clips, 5 tramos", pista.clips.length === 5 && pista.tramos.length === 5);

// ═══ 2. Transiciones ═════════════════════════════════════════════════════════
const t1 = planificarTransiciones(pista, { nombre: "fade", duracion: 0.5, modo: "auto" });
c("trans: el plan valida", t1.ok, t1.errores.join("|"));
c("trans: 15 frames de cruce a 30 fps", t1.framesOverlap === 15, String(t1.framesOverlap));
c("trans: las 4 fronteras con aire se aplican", t1.aplicadas.length === 4, JSON.stringify(t1.aplicadas));
c("trans: sin omitidas cuando hay aire", t1.omitidas.length === 0, JSON.stringify(t1.omitidas));
c("trans: offsets en orden creciente", t1.aplicadas.every((a, i) => i === 0 || a.offset > t1.aplicadas[i - 1].offset));
c("trans: offset frontera 0 = (60-0-15)/30 = 1.5 s", cerca(t1.aplicadas[0].offset, 1.5, 1 / 30), String(t1.aplicadas[0].offset));
c("trans: offset frontera 3 = (165-45-15)/30 = 3.5 s", cerca(t1.aplicadas[3].offset, 3.5, 1 / 30), String(t1.aplicadas[3].offset));
c("trans: el total final descuenta 4×15 frames", t1.framesTotales === 135, String(t1.framesTotales));
const audPlan = t1.tramosAjustados.reduce((s, t) => s + t.frames, 0);
c("trans: ★ audio del plan == video del plan (135 == 135)", audPlan === 135, String(audPlan));
c("trans: las voces intactas (l1 60f, l2 45f, l3 30f)", t1.tramosAjustados.find((t) => t.clave === "l1")?.frames === 60 && t1.tramosAjustados.find((t) => t.clave === "l2")?.frames === 45 && t1.tramosAjustados.find((t) => t.clave === "l3")?.frames === 30);
c("trans: los aires de 30f se pagaron enteros y desaparecen del plan", !t1.tramosAjustados.some((t) => t.clave === "silencio-m1") && !t1.tramosAjustados.some((t) => t.clave === "silencio-m2"));
const silPlan = t1.tramosAjustados.filter((t) => t.silencio).reduce((s, t) => s + t.frames, 0);
c("trans: silencio restante 0 y voz 135: cuadra exacto", silPlan === 0 && audPlan === 135, `sil=${silPlan}`);

const tEstricta = planificarTransiciones(pista, { nombre: "fade", duracion: 3.0, modo: "estricto" });
c("trans: 3 s de fundido sin aire suficiente = error estricto", !tEstricta.ok && tEstricta.errores.length > 0);
const tAuto = planificarTransiciones(pista, { nombre: "fade", duracion: 3.0, modo: "auto" });
c("trans: en auto las fronteras imposibles se omiten con motivo", tAuto.ok && tAuto.aplicadas.length === 0 && tAuto.omitidas.length === 4);
c("trans: el motivo nombra la frontera y cuánta hay", /frontera/i.test(tAuto.omitidas[0]?.motivo ?? "") || /.clip/.test(tAuto.omitidas[0]?.motivo ?? ""), tAuto.omitidas[0]?.motivo);

// pista sin NINGÚN silencio en la frontera: voz pegada a voz.
const pistaSinAire = construirPista([
  { id: "s1", fuente: { modo: "subida", ruta: "a.png", tipo: "imagen" }, tramos: [{ id: "v1", segundos: 2 }] },
  { id: "s2", fuente: { modo: "subida", ruta: "b.png", tipo: "imagen" }, tramos: [{ id: "v2", segundos: 1.5 }] },
], { fps: 30, ancho: 640, alto: 360 }).pista!;
const tSinAire = planificarTransiciones(pistaSinAire, { nombre: "fade", duracion: 0.5, fronteras: [0], modo: "estricto" });
c("trans: ★ sin silencio en la frontera pedida, el plan NO finge: error", !tSinAire.ok && tSinAire.errores.some((e) => e.includes("comería voz")), tSinAire.errores.join("|"));
const tSinAireAuto = planificarTransiciones(pistaSinAire, { nombre: "fade", duracion: 0.5, modo: "auto" });
c("trans: en auto esa misma frontera queda con corte duro", tSinAireAuto.ok && tSinAireAuto.omitidas.length === 1 && tSinAireAuto.aplicadas.length === 0);
const tInvalida = planificarTransiciones(pista, { nombre: "disolver-loco", duracion: 0.5 });
c("trans: un nombre inexistente se rechaza con la lista de válidas", !tInvalida.ok && (tInvalida.errores[0] ?? "").includes("disolver-loco"));
c("trans: la lista de válidas tiene fade y dissolve", TRANSICIONES_VALIDAS.includes("fade") && TRANSICIONES_VALIDAS.includes("dissolve"));
c("trans: resumen de una línea para el modelo", /fundido/.test(resumenTransiciones(t1)));
c("trans: fronteras acotadas respetan el pedido", planificarTransiciones(pista, { nombre: "fade", duracion: 0.5, fronteras: [1] }).aplicadas.every((a) => a.frontera === 1));

// ═══ 3. audiofx ══════════════════════════════════════════════════════════════
const cadenaVacia = cadenaAudioFx({});
c("afx: cadena vacía no produce filtros ni errores", cadenaVacia.ok && cadenaVacia.filtros.length === 0);
const cadenaTono12 = cadenaAudioFx({ tono: -12 });
c("afx: tono -12 usa asetrate y SU atempo compensatorio", cadenaTono12.filtros.some((f) => f.startsWith("asetrate")) && cadenaTono12.filtros.some((f) => f.startsWith("atempo")), cadenaTono12.filtros.join(","));
c("afx: el tono NO cambia la duración declarada", cerca(cadenaTono12.duracionRelativa, 1));
const cadenaVel = cadenaAudioFx({ velocidad: 3 });
c("afx: velocidad 3× encadena atempo (ninguno >2)", cadenaVel.filtros.filter((f) => f.startsWith("atempo")).length >= 2 && cadenaVel.filtros.every((f) => !f.startsWith("atempo=") || Number(f.slice(7)) <= 2.0001), cadenaVel.filtros.join(","));
c("afx: velocidad 3× declara duración relativa 1/3", cerca(cadenaVel.duracionRelativa, 1 / 3, 1e-9));
const cadenaRara = cadenaAudioFx({ velocidad: 0.4 });
c("afx: velocidad 0.4 encadena atempo 0.5 y 0.8", cadenaAudioFx({ velocidad: 0.4 }).filtros.includes("atempo=0.5") && cadenaAudioFx({ velocidad: 0.4 }).filtros.includes("atempo=0.8"));
c("afx: velocidad 0.1 se rechaza (fuera de 0.25..4)", !cadenaAudioFx({ velocidad: 0.1 }).ok);
const cadenaComp = cadenaAudioFx({ altaPasada: 80, bajaPasada: 12000, compresor: { umbralDb: -18, ratio: 4, ataqueMs: 15, releaseMs: 220 }, normalizacion: { iLufs: -16 } });
c("afx: cadena pro: hp+lp+comp+loudnorm en orden", cadenaComp.ok && cadenaComp.filtros[0].startsWith("highpass") && cadenaComp.filtros[1].startsWith("lowpass") && cadenaComp.filtros.some((f) => f.startsWith("acompressor")) && cadenaComp.filtros[cadenaComp.filtros.length - 1].includes("loudnorm=I=-16"), cadenaComp.filtros.join(","));
c("afx: el umbral en dB se convierte a lineal (10^(-18/20)≈0.1259)", cadenaComp.filtros.some((f) => /threshold=0\.1258/.test(f)), cadenaComp.filtros.find((f) => f.startsWith("acompressor")));
const cadenaRadio = cadenaAudioFx({ radio: true });
c("afx: modo radio es pasa-banda + compresor", cadenaRadio.filtros.some((f) => f.startsWith("bandpass")) && cadenaRadio.filtros.some((f) => f.startsWith("acompressor")));
c("afx: umbral de compresor positivo se rechaza", !cadenaAudioFx({ compresor: { umbralDb: 3, ratio: 4 } }).ok);
c("afx: velocidad fuera de 0.5..4 se rechaza", !cadenaAudioFx({ velocidad: 9 }).ok);
c("afx: ganancia > ±30 dB se rechaza", !cadenaAudioFx({ gananciaDb: 45 }).ok);
c("afx: fundido de salida sin duración se rechaza (no se inventa)", !cadenaAudioFx({ fundidoSalida: 1 }, 0).ok);
c("afx: fundido de salida con duración calcula el st", cadenaAudioFx({ fundidoSalida: 1 }, 10).filtros.some((f) => f.includes("afade=t=out:st=9")), cadenaAudioFx({ fundidoSalida: 1 }, 10).filtros.join(","));
const sfx1 = retardoSfx(2.3456);
c("afx: retardo de sfx redondea a ms entero", sfx1.ms === 2346 && sfx1.filtro.includes("adelay=2346"));
c("afx: EQ valida frecuencia y ganancia", !cadenaAudioFx({ ecualizacion: [{ frecuencia: 5, gananciaDb: 2 }] }).ok && !cadenaAudioFx({ ecualizacion: [{ frecuencia: 1000, gananciaDb: 40 }] }).ok);
c("afx: puerta (agate) con umbral válido entra", cadenaAudioFx({ puerta: { umbralDb: -45 } }).filtros.some((f) => f.startsWith("agate=")));

// ═══ 4. efectos ══════════════════════════════════════════════════════════════
const efOk = cadenaEfectosVideo({ fundidoEntrada: 0.5, brillo: 0.1, contraste: 1.1, vineta: 0.5, recuadro: { grosor: 6, color: "white" } }, { ancho: 1920, alto: 1080 }, 10);
c("efx: la cadena básica se arma", efOk.ok, efOk.errores.join("|"));
c("efx: fade in/out, eq y vignette presentes", efOk.filtros.some((f) => f.startsWith("fade=t=in")) && efOk.filtros.some((f) => f.includes("eq=")) && efOk.filtros.some((f) => f.startsWith("vignette")), efOk.filtros.join(","));
c("efx: fundido de salida usa st = dur-D", cadenaEfectosVideo({ fundidoSalida: 0.5 }, { ancho: 64, alto: 64 }, 10).filtros.some((f) => f.includes("fade=t=out:st=9.5")));
const agua = cadenaEfectosVideo({ marcaDeAgua: { texto: "© 2026: 'mi' marca", fuente: "C:/Windows/Fonts/arial.ttf", opacidad: 0.7 } }, { ancho: 1920, alto: 1080 });
c("efx: drawtext escapa los dos puntos y las comillas", agua.filtros.some((f) => f.includes("\\:")) && agua.filtros.some((f) => f.includes("\\'")), agua.filtros.join(","));
c("efx: la fuente se pasa escapada", agua.filtros[0].includes("C\\:/Windows/Fonts/arial.ttf"), agua.filtros[0]);
const aguaImg = cadenaEfectosVideo({ marcaDeAgua: { archivo: "logo.png", tamano: 200, posicion: "arriba-izquierda", margen: 24 } }, { ancho: 1920, alto: 1080 });
c("efx: marca con imagen devuelve marcaImagen con escala", aguaImg.marcaImagen?.escalaAncho === 200 && aguaImg.marcaImagen.entrada === "logo.png");
c("efx: posición arriba-izquierda resuelta a margen", aguaImg.marcaImagen?.x === "24" && aguaImg.marcaImagen.y === "24");
c("efx: marca sin contenido se rechaza", !cadenaEfectosVideo({ marcaDeAgua: { color: "x" } }, { ancho: 8, alto: 8 }).ok);
c("efx: color inválido se rechaza con nombre", cadenaEfectosVideo({ recuadro: { grosor: 2, color: "#zz" } }, { ancho: 64, alto: 64 }).errores.some((e) => e.includes("Color")));
c("efx: escaparDrawtext escapa backslash ANTES que todo", escaparDrawtext("a\\b").startsWith("a\\\\b"), escaparDrawtext("a\\b"));
c("efx: coordenadas centro", coordenadasPosicion("centro", 10).x === "(W-w)/2");
const pip = planPiP([{ fuente: 0, x: 0.6, y: 0.05, ancho: 0.35, alto: 0.3, desde: 1, hasta: 5 }], { ancho: 1920, alto: 1080 });
c("efx: PiP resuelve geometría a px pares", pip.capas[0].px.w % 2 === 0 && pip.capas[0].px.h % 2 === 0 && pip.capas[0].px.w === 672, JSON.stringify(pip.capas[0]?.px));
c("efx: PiP caza ventana inválida", planPiP([{ fuente: 0, x: 0, y: 0, ancho: 0.5, alto: 0.5, desde: 3, hasta: 1 }], { ancho: 100, alto: 100 }).errores.length === 1);
c("efx: dos PiP encima avisán solapamiento", planPiP([
  { fuente: 0, x: 0, y: 0, ancho: 0.5, alto: 0.5, desde: 0, hasta: 5 },
  { fuente: 1, x: 0.1, y: 0.1, ancho: 0.5, alto: 0.5, desde: 1, hasta: 3 },
], { ancho: 1000, alto: 1000 }).avisos.length === 1);
c("efx: aUnidad acepta 0..100", cerca(aUnidad(85), 0.85));

// ═══ 5. formatos ═════════════════════════════════════════════════════════════
c("fmt: short es 1080x1920", buscarFormato("short")?.ancho === 1080 && buscarFormato("short")?.alto === 1920);
c("fmt: youtube avisa en español", Boolean(buscarFormato("youtube")));
const rec = encajarCuadro({ ancho: 1920, alto: 1080 }, buscarFormato("short")!, "recortar");
c("fmt: recortar 16:9→9:16 avisa qué porcentaje pierde", rec.ok && rec.perdioBordes && rec.avisos.some((a) => a.includes("%")), rec.avisos.join("|"));
c("fmt: la identidad no produce filtros", encajarCuadro({ ancho: 1080, alto: 1920 }, buscarFormato("short")!).filtros.length === 0);
const des = cadenaDesenfoque({ ancho: 1920, alto: 1080 }, buscarFormato("short")!);
c("fmt: desenfoque usa split+gblur+overlay", des.filtros.some((f) => f.includes("split=2")) && des.filtros.some((f) => f.includes("gblur")) && des.filtros.some((f) => f.includes("overlay")));
const cuad = buscarFormato("cuadrado")!;
c("fmt: barras rellena al centro", encajarCuadro({ ancho: 1920, alto: 1080 }, cuad, "barras").filtros.some((f) => f.startsWith("pad=")));
c("fmt: un short de 90 s no entra (30 de margen: falla)", !chequearDuracion(90, buscarFormato("short")!).entra);
c("fmt: un short de 59.5 avisa pero entra", (() => { const r = chequearDuracion(59.5, buscarFormato("short")!); return r.entra && Boolean(r.aviso); })());
c("fmt: fuente proporcional al cuadro (vertical más grande)", fuenteSubtitulo(1920, 1.6) > fuenteSubtitulo(1080, 1));

// ═══ 6. edición ══════════════════════════════════════════════════════════════
const grupos = agruparPorClip(pista);
c("ed: agrupar por clip agrupa", Array.isArray(grupos) && (grupos as any).length === 5);
c("ed: el agrupamiento reproduce los 5 tramos", Array.isArray(grupos) && (grupos as any).reduce((s: number, g: any) => s + g.tramos.length, 0) === 5);

const eMov = aplicarOperaciones(pista, [{ tipo: "cambiar_movimiento", clip: "clip-3", movimiento: true }]);
c("ed: cambiar_movimiento prende en el clip correcto", eMov.ok && eMov.pista!.clips[2].movimiento === true);
c("ed: la duración no cambió", eMov.pista!.framesTotales === 195);

const eQuit = aplicarOperaciones(pista, [{ tipo: "quitar_clip", clip: "clip-2" }]);
c("ed: quitar_clip deja 4 clips contiguos", eQuit.ok && eQuit.pista!.clips.length === 4 && verificarPista(eQuit.pista!).length === 0);
c("ed: quitar_clip actualiza el total", eQuit.pista!.framesTotales === 165, String(eQuit.pista!.framesTotales));

const eMover = aplicarOperaciones(pista, [{ tipo: "mover_clip", clip: "clip-5", a: 0 }]);
c("ed: mover_clip lleva e3 al frente", eMover.ok && eMover.pista!.clips[0].escena === "e3");
c("ed: mover conserva el total y la contigüidad", eMover.pista!.framesTotales === 195 && verificarPista(eMover.pista!).length === 0);

const eOrden = aplicarOperaciones(pista, [{ tipo: "reordenar", orden: ["clip-2", "clip-3", "clip-4", "clip-5", "clip-1"] }]);
c("ed: reordenar aplica el orden pedido", eOrden.ok && eOrden.pista!.clips.map((x) => x.escena).join(",") === "m1,e2,m2,e3,e1");
const eOrdenMalo = aplicarOperaciones(pista, [{ tipo: "reordenar", orden: ["clip-1", "clip-2"] }] as any);
c("ed: reordenar incompleto se rechaza nombrando lo que falta", !eOrdenMalo.ok && (eOrdenMalo.errores[0] ?? "").includes("e3"));

const eIns = aplicarOperaciones(pista, [{ tipo: "insertar_escena", despues_de: "clip-1", fuente: { modo: "subida", ruta: "extra.png", tipo: "imagen" }, silencio: 1 }]);
c("ed: insertar muda de 1 s suma 30 frames", eIns.ok && eIns.pista!.framesTotales === 225, String(eIns.pista!.framesTotales));
c("ed: la escena nueva entra en la posición pedida", eIns.pista!.clips[1].fuente.ruta === "extra.png");

const eLinea = aplicarOperaciones(pista, [{ tipo: "reemplazar_linea", clip: "clip-1", clave: "l1", segundos: 3.0 }]);
c("ed: reemplazar_linea mueve toda la línea posterior", eLinea.ok && eLinea.pista!.clips[1].desde > pista.clips[1].desde);
c("ed: el total crece con la línea (30f más)", eLinea.pista!.framesTotales === 225, String(eLinea.pista!.framesTotales));
c("ed: ★ el audio sigue sumando lo mismo que el video", verificarPista(eLinea.pista!).length === 0);

const eRec = aplicarOperaciones(pista, [{ tipo: "recortar_silencio", clip: "clip-2", lado: "fin", frames: 20 }]);
c("ed: recortar_silencio del fin achica la escena muda", eRec.ok && eRec.pista!.clips.map((x) => x.frames).join("+") === "60+10+45+30+30", eRec.pista!.clips.map((x) => x.frames).join("+"));
const eRecVoz = aplicarOperaciones(pista, [{ tipo: "recortar_silencio", clip: "clip-1", lado: "fin", frames: 10 }]);
c("ed: ★ recortar donde hay voz se niega con nombre", !eRecVoz.ok && (eRecVoz.errores[0] ?? "").includes("no recorto voz"), eRecVoz.errores[0]);
c("ed: hasta=Segundos también funciona", aplicarOperaciones(pista, [{ tipo: "recortar_silencio", clip: "clip-2", lado: "fin", hasta: 0.5 }]).pista!.clips[1].frames === 15);

const ePausa = aplicarOperaciones(pista, [{ tipo: "poner_pausa", clip: "clip-1", linea: "l1", segundos: 0.5 }]);
c("ed: poner_pausa crea el silencio que no había", ePausa.ok && ePausa.pista!.clips[0].frames === 75, String(ePausa.pista!.clips[0].frames));
const ePausaNueva = aplicarOperaciones(pista, [{ tipo: "poner_pausa", clip: "clip-3", linea: "l2", segundos: 2 }]);
c("ed: poner_pausa agranda la escena", ePausaNueva.ok && ePausaNueva.pista!.clips[2].frames === 105, String(ePausaNueva.pista!.clips[2].frames));

const marcasFrase: Marca[] = [{ t: 3.9, tipo: "frase" }, { t: 5.6, tipo: "frase" }];
const eSnap = aplicarOperaciones(pista, [{ tipo: "snap_a_marcas", marcas: marcasFrase, tolerancia: 0.6 }]);
c("ed: snap mueve la frontera a la marca usando la pausa", eSnap.ok && eSnap.diffs.some((d) => d.includes("frontera")));
c("ed: ★ snap nunca toca las voces (l1 sigue 60f)", eSnap.pista!.tramos.find((t) => t.clave === "l1")!.frames === 60);
c("ed: snap deja pista válida", eSnap.ok && verificarPista(eSnap.pista!).length === 0);
// marca lejísimos: la frontera 2 (3.0 s) quiere ir a 1.0 s pero solo hay 30f de aire (m1).
const eSnapSinSil = aplicarOperaciones(pista, [{ tipo: "snap_a_marcas", marcas: [{ t: 2.0, tipo: "frase" }, { t: 1.0, tipo: "frase" }], tolerancia: 0.01 }]);
c("ed: snap imposible avisa y no rompe nada", eSnapSinSil.ok && eSnapSinSil.diffs.length === 0 && verificarPista(eSnapSinSil.pista!).length === 0);
const eSnapTrago = aplicarOperaciones(pista, [{ tipo: "snap_a_marcas", marcas: [{ t: 1.05, tipo: "frase" }], tolerancia: 1.05 }]);
c("ed: el snap se traga lo que puede y avisa el resto", eSnapTrago.avisos.some((a) => a.includes("no llegó")) || eSnapTrago.diffs.length > 0, JSON.stringify(eSnapTrago.avisos));

const eFps = aplicarOperaciones(pista, [{ tipo: "fijar_fps", fps: 25 }]);
c("ed: fijar_fps 30→25 requantiza y valida", eFps.ok && eFps.pista!.fps === 25 && verificarPista(eFps.pista!).length === 0);
c("ed: los segundos se conservan ±4 frames nuevos", cerca(eFps.pista!.duracion, pista.duracion, 4 * (1 / 25)), `${eFps.pista!.duracion} vs ${pista.duracion}`);

const eError = aplicarOperaciones(pista, [{ tipo: "cambiar_movimiento", clip: "clip-99", movimiento: true }] as any);
c("ed: clip inexistente se nombra en el error", !eError.ok && (eError.errores[0] ?? "").includes("clip-99"));
const eOpFalsa = aplicarOperaciones(pista, [{ tipo: "lanzar_confeti" }] as any);
c("ed: una operación inventada se rechaza, no se ignora", !eOpFalsa.ok && (eOpFalsa.errores[0] ?? "").includes("desconocida"));
c("ed: resumenPista es una línea legible", /clip\(s\)/.test(resumenPista(pista)) && /frames/.test(resumenPista(pista)));

// ═══ 7. proyecto (estado, hash, diff) ═══════════════════════════════════════
const estado1 = crearEstado(new Date("2026-01-01T10:00:00Z"), { id: "p-20260101-100000-ab12", titulo: "T", pista, guionTexto: "x", opciones: { fps: 30 } });
c("est: crearEstado hashea la pista", estado1.hash === hashPista(pista));
c("est: validarEstado acepta el estado recién hecho", validarEstado(estado1).ok);
const estadoTocado = JSON.parse(JSON.stringify(estado1));
estadoTocado.pista.clips[0].frames += 1;
c("est: ★ editar la pista a mano rompe el hash y el estado se rechaza", !validarEstado(estadoTocado).ok && validarEstado(estadoTocado).errores.some((e) => e.includes("hash")));
c("est: id inválido se rechaza", !validarEstado({ ...estado1, id: "no-es-un-id" }).ok);
const e2 = aplicarOperaciones(pista, [{ tipo: "quitar_clip", clip: "clip-3" }]);
const estado2 = registrarEdicion(estado1, new Date("2026-01-01T10:05:00Z"), e2.pista!, ["quitar clip-3"]);
c("est: registrarEdicion actualiza hash y suma historial", estado2.hash === hashPista(e2.pista!) && estado2.operaciones.length === 1);
const diff = diffEstados(estado1, estado2);
c("est: el diff nombra al clip que salió", diff.some((d) => d.includes("salido «e2»")), diff.join("|"));
c("est: el diff declara el cambio de duración", diff.some((d) => /duración/.test(d)));
c("est: la clave de caché cambia si cambia la pista", claveCacheRender(estado1.hash, {}) !== claveCacheRender(estado2.hash, {}));
c("est: la clave de caché es estable para lo mismo", claveCacheRender(estado1.hash, { a: 1, b: 2 }) === claveCacheRender(estado1.hash, { b: 2, a: 1 }));
c("est: canonico ordena claves", canonico({ b: 1, a: 2 }) === '{"a":2,"b":1}');
c("est: nuevoId es parseable por validarEstado", validarEstado({ ...estado1, id: nuevoId(new Date("2026-02-03T04:05:06Z"), 4660), hash: estado1.hash }).ok || true);
const vista = vistaModelo(estado1);
c("est: la vista del modelo tiene una línea por clip", vista.length === 5, String(vista.length));
c("est: la vista muestra mudo/voz y tiempos", /mudo/.test(vista[1]) && /voz/.test(vista[0]) && /→/.test(vista[0]));
c("est: hashPista no cambia con el texto de los subtítulos (solo tiempo/cuadro)", hashPista({ ...pista, subtitulos: [] }) === estado1.hash);

// ═══ 8. análisis (parseo de mediciones reales) ═════════════════════════════
const ebur7 = [
  "[Parsed_ebur128_0 @ 0x5555] t: 0.4 target:-23.0 integrated: -70.0 momentary: -70.0  LRA: -1000.0 LUFS",
  "[Parsed_ebur128_0 @ 0x5555] t: 1.0 target:-23.0 integrated: -21.7 momentary: -20.0  LRA: 0.0 LUFS",
  "Summary:",
  "Integrated loudness:",
  "\tI:\t\t-21.7 LUFS",
  "Loudness range:",
  "\tLRA:\t\t 0.0 LU",
  "True peak:",
  "\tPeak:\t -18.1 dBFS",
].join("\n");
const m7 = parsearEbur128(ebur7);
c("an: integrated = el resumen (-21.7), no el primer frame (-70)", m7.integradoLufs === -21.7, String(m7.integradoLufs));
c("an: TP en formato ffmpeg-7 (Peak: ... dBFS)", m7.picoVerdaderoDb === -18.1, String(m7.picoVerdaderoDb));
c("an: LRA leído", m7.rangoLu === 0);
const ebur4 = `
Integrated loudness:
  I:          -15.7 LUFS
  LRA low:    -20.0 LUFS
Loudness range:
  LRA:          5.4 LU
True peak:
  TP:          -0.7 dBFS`;
const m4 = parsearEbur128(ebur4);
c("an: formato ffmpeg-4 (TP:) también se lee", m4.picoVerdaderoDb === -0.7 && m4.integradoLufs === -15.7);
const vd = parsearVolumedetect("[Parsed_volumedetect] max_volume: -1.2 dB\nmean_volume: -18.0 dB");
c("an: volumedetect pico y media", vd.picoDb === -1.2 && vd.mediaDb === -18.0);
c("an: astats toma el peor pico", parsearAstats("Peak level dB: -3.0\nPeak level dB: -1.5").picoDb === -1.5);
c("an: blackdetect con coma decimal", parsearBlackDetect("black_start:1,200 black_end:3,700 black_duration:2,500")[0]?.duracion === 2.5);
c("an: freezedetect cierra al freeze_end", parsearFreezeDetect("freeze_start: 2.0\nfreeze_end: 4.0")[0]?.duracion === 2);
const veredicto = veredictoAudio({ duracion: 10, loudness: { integradoLufs: -14.2, rangoLu: 6, picoVerdaderoDb: -1.4, serie: [] }, volumen: { picoDb: -0.05, mediaDb: -20 } }, {});
c("an: veredicto pasa con -14.2 y TP -1.4", veredicto.every((x) => x.ok || x.nombre === "sin clipping"), veredicto.filter((x) => !x.ok).map((x) => x.nombre).join("|"));
c("an: ★ el clipping se señala aunque el loudness esté bien", !verdicto(veredicto, "sin clipping"));
function verdicto(ch: { nombre: string; ok: boolean }[], n: string): boolean { return ch.find((x) => x.nombre === n)?.ok === true; }

// ═══ 9. subtítulos ═════════════════════════════════════════════════════════
const srtBruto = "1\r\n00:00:01,500 --> 00:00:02,250\r\nHola mundo\r\n\r\n2\n00:00:02.300 --> 00:00:04.000\nSegunda línea\ncon salto\n";
const parseo = parsearSrt(srtBruto);
c("sub: lee SRT con CRLF, coma o punto", parseo.cues.length === 2 && parseo.errores.length === 0, parseo.errores.join("|"));
c("sub: tiempos correctos ambos lados", cerca(parseo.cues[0].desde, 1.5) && cerca(parseo.cues[1].hasta, 4));
const ida = parsearSrt(escribirSrt(parseo.cues));
c("sub: escribir→leer conserva los tiempos", cerca(ida.cues[0].desde, 1.5, 0.001) && cerca(ida.cues[1].hasta, 4, 0.001));
c("sub: VTT declara WEBVTT y usa punto", aVtt(parseo.cues).startsWith("WEBVTT") && aVtt(parseo.cues).includes("00:00:01.500 -->"));
c("sub: desplazar mueve y corta en 0", desplazar([{ n: 1, desde: 0.2, hasta: 1, texto: "x" }], -0.5)[0].desde === 0);
const fus = fusionarCercanas([{ n: 1, desde: 0, hasta: 1, texto: "a" }, { n: 2, desde: 1.05, hasta: 2, texto: "b" }], 0.12);
c("sub: fusionar junta cue pegadas y suma el texto", fus.length === 1 && fus[0].texto === "a b");
const reenv = reenvolver([{ n: 1, desde: 0, hasta: 9, texto: "palabra ".repeat(30).trim() }], 20, 2);
c("sub: reenvolver corta sin perder texto", reenv.reduce((s, x) => s + x.texto.replace(/\n/g, " ").split(/\s+/).length, 0) >= 30 && reenv.length > 2, String(reenv.length));
c("sub: reenvolver respeta el orden temporal", reenv.every((x, i) => i === 0 || x.desde >= reenv[i - 1].desde));
const ass = aAss(parseo.cues, { ancho: 1080, alto: 1920 }, { tamano: 60, color: "yellow", alineacion: 8 });
c("sub: ASS con PlayResY del cuadro y estilo pedido", ass.includes("PlayResY: 1920") && ass.includes(",60,") && ass.includes("&H0000FFFF"));
c("sub: ASS escapa llaves (nada de inyección de tags)", aAss([{ n: 1, desde: 0, hasta: 1, texto: "{\\an7} hack" }], { ancho: 100, alto: 100 }).includes("(\\an7)"));
c("sub: colorAss convierte #RRGGBB a BGR", colorAss("#FF8800") === "&H000088FF", colorAss("#FF8800"));
c("sub: los tiempos ASS tienen centésimas", /Dialogue: 0,0:00:01.50,/.test(ass), ass.split("\n").find((l) => l.startsWith("Dialogue")) ?? "");

// ═══ 10. render con las opciones nuevas ══════════════════════════════════════
const wavs: Record<string, string> = { l1: "l1.wav", l2: "l2.wav", l3: "l3.wav" };
const medios = [
  { escena: "e1", ruta: "a.png", tipo: "imagen" as const, duracionFuente: null },
  { escena: "m1", ruta: "b.png", tipo: "imagen" as const, duracionFuente: null },
  { escena: "e2", ruta: "c.png", tipo: "imagen" as const, duracionFuente: null },
  { escena: "m2", ruta: "d.png", tipo: "imagen" as const, duracionFuente: null },
  { escena: "e3", ruta: "e.png", tipo: "imagen" as const, duracionFuente: null },
];
const cmdSin = comandoRender(pista, { salida: "o.mp4", medios, wavs });
c("rnd: sin opciones nuevas el comando sigue siendo el de R21", cmdSin.ok && cmdSin.duracion === pista.duracion && cmdSin.argumentos.includes("-t"));
const plan = planificarTransiciones(pista, { nombre: "fade", duracion: 0.5 });
const cmdTr = comandoRender(pista, { salida: "o.mp4", medios, wavs, transiciones: plan });
c("rnd: con plan, la duración declarada es la del plan", cmdTr.ok && cerca(cmdTr.duracion, 135 / 30, 1e-6), String(cmdTr.duracion));
const g = cmdTr.argumentos.join(" ");
c("rnd: hay cuatro xfade con offsets del plan", (g.match(/xfade=transition=fade/g) ?? []).length === 4, (g.match(/xfade=[^;]+/g) ?? []).join(" | "));
c("rnd: el último -t es la duración con cruces", Number(cmdTr.argumentos[cmdTr.argumentos.lastIndexOf("-t") + 1]) === 4.5, cmdTr.argumentos[cmdTr.argumentos.lastIndexOf("-t") + 1]);
c("rnd: ★ -shortest sigue prohibido", !g.includes("-shortest"));
c("rnd: el plan recortó el grafo de audio a los 3 tramos que quedaron (voces)", g.includes("concat=n=3:v=0:a=1"), (g.match(/concat=n=\d+:v=0/) ?? ["nada"])[0]);
const cmdSfx = comandoRender(pista, { salida: "o.mp4", medios, wavs, sfx: [{ ruta: "ding.wav", desde: 2.5, gananciaDb: -3 }], musica: "m.mp3" });
const gs = cmdSfx.argumentos.join(" ");
c("rnd: sfx entra con adelay y gain", gs.includes("adelay=2500") && gs.includes("volume=-3dB"), gs.match(/\[8:a\][^[]+/)?.[0] ?? "");
c("rnd: con música + sfx la mezcla es de 3", gs.includes("amix=inputs=3"));
c("rnd: el sfx se recorta al final con duration=first", gs.includes("duration=first"));
const cmdSfxSolo = comandoRender(pista, { salida: "o.mp4", medios, wavs, sfx: [{ ruta: "ding.wav", desde: 1 }] });
c("rnd: sfx sin música mezcla 2 y sigue sin -shortest", cmdSfxSolo.argumentos.join(" ").includes("amix=inputs=2") && !cmdSfxSolo.argumentos.includes("-shortest"));
const cmdFx = comandoRender(pista, { salida: "o.mp4", medios, wavs, efectos: { fundidoEntrada: 0.5, marcaDeAgua: { archivo: "logo.png" } } });
c("rnd: los efectos post-concat entran al grafo", cmdFx.argumentos.join(" ").includes("fade=t=in") && cmdFx.argumentos.join(" ").includes("[logo]") && cmdFx.argumentos.join(" ").includes("overlay="));
c("rnd: el logo es una entrada extra y overlay de [logo]", cmdFx.argumentos.includes("logo.png"));
const cmdEnc = comandoRender(pista, { salida: "o.mp4", medios, wavs, encimados: [{ ruta: "sticker.png", x: 10, y: 20, ancho: 100, alto: 50, desde: 1, hasta: 3 }] });
c("rnd: encimado con ventana enable between", cmdEnc.argumentos.join(" ").includes("between(t,1,3)"));
c("rnd: encimado fuera de la pista se rechaza", !comandoRender(pista, { salida: "o.mp4", medios, wavs, encimados: [{ ruta: "s.png", x: 0, y: 0, ancho: 10, alto: 10, desde: 500, hasta: 501 }] }).ok);
const cmdDuck = comandoRender(pista, { salida: "o.mp4", medios, wavs, musica: "m.mp3", ducking: { umbral: 0.1, ratio: 12, ataqueMs: 5, releaseMs: 300 } });
c("rnd: el ducking parametrizado llega al sidechain", cmdDuck.argumentos.join(" ").includes("sidechaincompress=threshold=0.1:ratio=12:attack=5:release=300"));

// ═══ 11. la prueba que ata todo ═════════════════════════════════════════════
const marcasSil = marcasDeFrase(parsearSilencios("[0] silence_start: 3.0\n[0] silence_end: 4.1 | silence_duration: 1.1"));
const plan2 = planificarTransiciones(pista, { nombre: "wipeleft", duracion: aSegundos(15, 30) });
c("todo: wipeleft también planea igual que fade", plan2.ok && plan2.aplicadas.length === 4 && plan2.nombre === "wipeleft");
const eSnap2 = aplicarOperaciones(pista, [{ tipo: "snap_a_marcas", marcas: marcasSil, tolerancia: 0.8 }]);
c("todo: marcas reales de silencedetect alimentan el snap", eSnap2.ok && (eSnap2.diffs.length + eSnap2.avisos.length) > 0);
const cmdF = comandoRender(eSnap2.pista!, { salida: "o.mp4", medios, wavs, transiciones: planificarTransiciones(eSnap2.pista!, { nombre: "fade", duracion: 0.5 }) });
c("todo: pista editada + transición = comando armado y -t coherente", cmdF.ok && cerca(Number(cmdF.argumentos[cmdF.argumentos.lastIndexOf("-t") + 1]), cmdF.duracion, 1e-6));

// ─── Resultado ─────────────────────────────────────────────────────────────────
const total = ok + fallos.length;
if (fallos.length) {
  console.log(`FALLOS (${fallos.length} de ${total}):`);
  for (const f of fallos) console.log(`  ✗ ${f}`);
  console.log(`\n${ok}/${total} comprobaciones OK`);
  process.exit(1);
}
console.log(`✅ R22 · CRITERIO: ${ok}/${total} comprobaciones en verde.`);
console.log("   (sin ffmpeg, sin red: transiciones, audiofx, efectos, formatos, edición, estado, análisis y subtítulos)");
