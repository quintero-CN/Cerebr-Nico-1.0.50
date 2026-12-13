/** R45: fuentes versionadas, sin dependencias. El modelo copia el módulo y adapta configuración. */
export const CONTROL_PC = String.raw`export const CONFIG_CONTROL_PC = Object.freeze({
  zonaMuerta: 0.18, ejeX: 0, ejeY: 1, invertirY: false,
  botones: { aceptar: 0, cancelar: 1, accion: 2, pausa: 9 },
  teclas: { izquierda: ['KeyA','ArrowLeft'], derecha: ['KeyD','ArrowRight'],
    arriba: ['KeyW','ArrowUp'], abajo: ['KeyS','ArrowDown'],
    aceptar: ['Space','Enter'], cancelar: ['Escape'], accion: ['KeyE'], pausa: ['KeyP'] }
});
export function normalizarStick(x, y, zona = 0.18) {
  x = Number.isFinite(x) ? x : 0; y = Number.isFinite(y) ? y : 0;
  zona = Math.max(0, Math.min(0.95, zona));
  const largo = Math.hypot(x, y);
  if (largo <= zona) return { x: 0, y: 0 };
  const fuerza = (Math.min(1, largo) - zona) / (1 - zona);
  return { x: x / largo * fuerza, y: y / largo * fuerza };
}
export function crearControlPC({ objetivo, config = CONFIG_CONTROL_PC,
  entorno = globalThis, alEstado = () => {} } = {}) {
  if (!objetivo) throw new Error('Pasa el canvas o contenedor enfocable del juego.');
  const teclas = new Set(); let anterior = {}, destruido = false, indice = null;
  const onKey = e => {
    if (destruido || !objetivo.contains(entorno.document.activeElement) || e.target?.closest?.('input,textarea,select,[contenteditable="true"]')) return;
    const usada = Object.values(config.teclas).some(lista => lista.includes(e.code));
    if (!usada) return; e.preventDefault(); teclas.add(e.code);
  };
  const onUp = e => teclas.delete(e.code);
  const limpiar = () => { teclas.clear(); anterior = {}; };
  const ocultar = () => { if (entorno.document.hidden) limpiar(); };
  const onPad = e => { if (e.type === 'gamepaddisconnected' && e.gamepad.index === indice) { indice = null; limpiar(); } };
  entorno.addEventListener('keydown', onKey); entorno.addEventListener('keyup', onUp);
  entorno.addEventListener('blur', limpiar); entorno.addEventListener('gamepadconnected', onPad);
  entorno.addEventListener('gamepaddisconnected', onPad); entorno.document.addEventListener('visibilitychange', ocultar);
  objetivo.addEventListener('focusout', limpiar);
  const pulsada = accion => (config.teclas[accion] || []).some(k => teclas.has(k));
  function leer() {
    const vacio = { x: 0, y: 0, botones: {}, pulsados: {}, mando: null, estado: 'sin foco' };
    if (destruido || entorno.document.hidden || !objetivo.contains(entorno.document.activeElement)) { limpiar(); return vacio; }
    let pads = []; try { pads = Array.from(entorno.navigator.getGamepads?.() || []); } catch {}
    let pad = pads.find(p => p?.connected && p.index === indice);
    if (!pad) pad = pads.find(p => p?.connected && p.mapping === 'standard');
    indice = pad ? pad.index : null;
    // Un mando sin mapping standard conserva teclado; requiere calibración explícita.
    let stick = pad ? normalizarStick(pad.axes[config.ejeX], pad.axes[config.ejeY], config.zonaMuerta) : { x: 0, y: 0 };
    if (config.invertirY) stick.y *= -1;
    const kx = Number(pulsada('derecha')) - Number(pulsada('izquierda'));
    const ky = Number(pulsada('abajo')) - Number(pulsada('arriba'));
    if (kx || ky) stick = normalizarStick(kx, ky, 0);
    const botones = {}, pulsados = {};
    for (const accion of Object.keys(config.botones)) {
      const b = pad?.buttons[config.botones[accion]];
      botones[accion] = pulsada(accion) || !!b?.pressed || (b?.value || 0) > 0.5;
      pulsados[accion] = botones[accion] && !anterior[accion];
    }
    anterior = { ...botones };
    const estado = pad ? 'mando conectado' : pads.some(p => p?.connected) ? 'mando sin mapa estándar: usa teclado o calibra' : 'teclado activo: pulsa un botón del mando para activarlo';
    alEstado(estado);
    return { ...stick, botones, pulsados, mando: pad ? { indice: pad.index, nombre: pad.id } : null, estado };
  }
  function destruir() {
    destruido = true; limpiar();
    entorno.removeEventListener('keydown', onKey); entorno.removeEventListener('keyup', onUp);
    entorno.removeEventListener('blur', limpiar); entorno.removeEventListener('gamepadconnected', onPad);
    entorno.removeEventListener('gamepaddisconnected', onPad); entorno.document.removeEventListener('visibilitychange', ocultar);
    objetivo.removeEventListener('focusout', limpiar);
  }
  return { leer, limpiar, destruir };
}
`;
export const BUCLE_JUEGO = String.raw`export function crearBucleJuego({ actualizar, dibujar, alError = console.error, entorno = globalThis }) {
  let id = null, ultimo = null, activo = false;
  function frame(t) {
    if (!activo) return;
    const dt = ultimo === null ? 0 : Math.min(0.05, Math.max(0, (t - ultimo) / 1000)); ultimo = t;
    try { actualizar(dt); dibujar(); } catch (e) { pausar(); alError(e); return; }
    if (activo) id = entorno.requestAnimationFrame(frame);
  }
  function iniciar() { if (activo) return; activo = true; ultimo = null; id = entorno.requestAnimationFrame(frame); }
  function pausar() { activo = false; ultimo = null; if (id !== null) entorno.cancelAnimationFrame(id); id = null; }
  const ocultar = () => { if (entorno.document.hidden) pausar(); };
  entorno.document.addEventListener('visibilitychange', ocultar);
  function destruir() { pausar(); entorno.document.removeEventListener('visibilitychange', ocultar); }
  return { iniciar, pausar, destruir };
}
`;
export const FORMULARIO_APP = String.raw`export function validarFormulario(datos, reglas) {
  const errores = {};
  for (const [campo, regla] of Object.entries(reglas)) {
    const valor = String(datos[campo] ?? '').trim();
    if (regla.requerido && !valor) errores[campo] = 'Este campo es obligatorio.';
    else if (valor && regla.maximo && valor.length > regla.maximo) errores[campo] = 'Máximo ' + regla.maximo + ' caracteres.';
    else if (valor && regla.tipo === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) errores[campo] = 'Revisa el correo.';
  }
  return { valido: Object.keys(errores).length === 0, errores };
}
`;
export const CATALOGO_PLANTILLAS = [
 {id:'control-pc',ruta:'src/base/control-pc.js',contenido:CONTROL_PC,uso:'Mando estándar + WASD/flechas, zona muerta radial, foco, pulsación única y limpieza.'},
 {id:'bucle-juego',ruta:'src/base/bucle-juego.js',contenido:BUCLE_JUEGO,uso:'Un solo requestAnimationFrame, delta limitado, pausa y liberación.'},
 {id:'formulario-app',ruta:'src/base/formulario-app.js',contenido:FORMULARIO_APP,uso:'Validación pura de campos; el servidor debe validar otra vez.'}
];
export function obtenerPlantillaMotor(id:string) {
 const p=CATALOGO_PLANTILLAS.find(p=>p.id===id);
 return p?{ok:true,...p,integracion:p.id==='control-pc'?'Importa crearControlPC. Canvas con tabIndex=0; enfócalo al hacer clic. const control=crearControlPC({objetivo:canvas}); en actualizar(dt): const entrada=control.leer(); usa entrada.x/entrada.y y entrada.pulsados. Destruye al cerrar escena.':'Importa el módulo desde main.js; no agregues scripts inline.',instrucciones:'Copia contenido íntegro a ruta relativa. Importa desde la entrada real del proyecto. No sobrescribas código existente sin leerlo; configura sólo lo necesario. No requiere npm.'}:{ok:false,error:'Plantilla desconocida',catalogo:CATALOGO_PLANTILLAS.map(({id,uso})=>({id,uso}))};
}
export function contextoPlantillasMotor(texto:string) {
 if(!/\b(juego|juegos|game|games|joystick|gamepad|videojuego|videojuegos)\b/i.test(texto))return '';
 return '\n[BASE DE JUEGOS PC — R45]\nPor defecto usa obtener_plantilla_motor con id control-pc y bucle-juego; copia los módulos sin reinventarlos y conecta leer() dentro de actualizar(dt). El usuario puede elegir otros controles. Objetivo: canvas/tabIndex=0 con foco al interactuar; no capturar teclas de formularios. Eje Y positivo es abajo; adaptar al mundo 3D. Usa pulsados.pausa para alternar pausa (no botones.pausa por frame). Mientras esté pausada la simulación sigue leyendo controles: no detengas el único lector con pausar(), o no podrá detectar reanudar. Mando standard, zona muerta 0.18, teclado WASD/flechas como respaldo. No prometer compatibilidad de mando físico sin prueba. No es joystick táctil ni pointer-lock de mouse. No añadir dependencias de tipos inexistentes.\n';
}
