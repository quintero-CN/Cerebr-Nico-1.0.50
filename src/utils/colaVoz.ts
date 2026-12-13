/** Cola secuencial: una referencia viva, avance solo con onend, recuperación acotada. */
export interface ColaVozOpciones {
  synth: Pick<SpeechSynthesis, 'speak' | 'cancel' | 'pause' | 'resume' | 'speaking' | 'paused'>;
  crear: (texto: string) => SpeechSynthesisUtterance;
  trozos: string[];
  terminado: () => void;
  fallo: (motivo: string) => void;
  aviso?: (motivo: string) => void;
  vigilanciaMs?: number;
}
export function crearColaVoz(o: ColaVozOpciones): { detener: () => void } {
  let detenido = false, indice = 0, intento = 0, posicion = 0, generacion = 0;
  let actual: SpeechSynthesisUtterance | null = null;
  let vigia: ReturnType<typeof setTimeout> | undefined;
  let siguiente: ReturnType<typeof setTimeout> | undefined;
  let respirador: ReturnType<typeof setInterval> | undefined;
  const limpiar = () => { clearTimeout(vigia); clearTimeout(siguiente); clearInterval(respirador); };
  const detener = () => { detenido = true; generacion++; limpiar(); actual = null; try { o.synth.cancel(); } catch {} };
  const terminar = () => { if (detenido) return; detenido = true; limpiar(); actual = null; o.terminado(); };
  const reproducir = () => {
    if (detenido) return;
    if (indice >= o.trozos.length) { terminar(); return; }
    const texto = o.trozos[indice];
    const offset = posicion;
    const utter = o.crear(texto.slice(offset)); actual = utter;
    const id = ++generacion;
    const vigente = () => !detenido && id === generacion && actual === utter;
    const recuperar = (motivo: string) => {
      if (!vigente()) return;
      if (intento >= 1) { detener(); o.fallo(`La lectura se detuvo en el fragmento ${indice + 1}/${o.trozos.length}: ${motivo}. No se marca como leído.`); return; }
      intento++; generacion++; clearTimeout(vigia);
      // No saltar texto: se repite la última palabra informada o el fragmento si no hubo eventos.
      const prefijo = texto.slice(0, posicion); const espacio = prefijo.lastIndexOf(' ');
      posicion = espacio >= 0 ? espacio + 1 : 0;
      try { o.synth.cancel(); } catch {}
      o.aviso?.(`Recuperando lectura en el fragmento ${indice + 1}/${o.trozos.length}; puede repetirse la última frase.`);
      siguiente = setTimeout(reproducir, 0);
    };
    const vigilar = () => {
      clearTimeout(vigia);
      const espera = o.vigilanciaMs ?? Math.max(25000, utter.text.length * 180 / Math.max(0.5, utter.rate || 1));
      vigia = setTimeout(() => recuperar('el motor dejó de notificar progreso'), espera);
    };
    utter.onboundary = e => { if (!vigente()) return; posicion = Math.max(posicion, offset + e.charIndex); vigilar(); };
    utter.onstart = () => { if (vigente()) vigilar(); };
    utter.onend = () => { if (!vigente()) return; generacion++; clearTimeout(vigia); actual = null; indice++; intento = 0; posicion = 0; siguiente = setTimeout(reproducir, 0); };
    utter.onerror = e => recuperar(e.error || 'error de síntesis');
    vigilar();
    try { o.synth.speak(utter); } catch (e) { recuperar(String(e)); }
  };
  respirador = setInterval(() => {
    if (detenido || !actual) return;
    // Un motor que queda !speaking NO elimina la vigilancia del fragmento pendiente.
    if (o.synth.speaking && !o.synth.paused) { try { o.synth.pause(); o.synth.resume(); } catch {} }
  }, 8000);
  siguiente = setTimeout(reproducir, 0);
  return { detener };
}
