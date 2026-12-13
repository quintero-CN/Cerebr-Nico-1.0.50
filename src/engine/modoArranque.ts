/**
 * modoArranque.ts — QUÉ HACER CUANDO VITE NO ESTÁ (v1.57.0 · extraído del monolito)
 * ==================================================================================
 * Nace del fallo del EXE medido en la máquina de Mario (2026-10-12): el paquete
 * lanzaba `dist/server.mjs` sin `NODE_ENV`, la rama de desarrollo pedía Vite
 * (devDependency que viaja fuera del paquete a propósito) y el server salía con
 * code=1 TENIENDO el cliente compilado al lado.
 *
 * La decisión completa vive acá —pura, sin fs, sin process— y `server.ts` solo
 * aporta los hechos medidos (¿existe el index.html hermano? ¿qué dice NODE_ENV?).
 * Así el monolito no acumula ni la prosa del fallback: el trinquete de líneas
 * (≤12190) se respeta con bisturí, no con podar comentarios ajenos.
 */

export interface HechosArranque {
  /** Ruta absoluta del `index.html` HERMANO del server (junto al server.mjs). */
  distHermano: string;
  /** Medido por el llamante con `fs.existsSync`: ¿hay cliente compilado al lado? */
  distHermanoExiste: boolean;
  /** Valor de `process.env.NODE_ENV` (posible undefined: se dice, no se disfraza). */
  nodeEnv?: string;
  /** `message` del error que lanzó `import("vite")` — viaja al aviso, no se pierde. */
  viteError?: string;
}

export interface VeredictoArranque {
  /** true → servir `dist/` en producción; false → no hay nada que servir, salir. */
  servirProduccion: boolean;
  /** Líneas para `console.warn` (decisión tomada con hecho). */
  avisos: string[];
  /** Líneas para `console.error` (rendición honesta antes del exit 1). */
  errores: string[];
}

/**
 * Sin Vite disponible, ¿servir el dist hermano o declararse muerto?
 *
 * La regla: un server que PUEDE servir y se muere miente sobre su propio estado;
 * un server que NO puede servir y sigue vivo anuncia un puerto que no responde
 * (el bug de v1.6.0). Las dos salidas son ruidosas; ninguna es silenciosa.
 */
export function veredictoArranqueSinVite(h: HechosArranque): VeredictoArranque {
  if (h.distHermanoExiste) {
    return {
      servirProduccion: true,
      avisos: [
        "[CerebroNico] Sin Vite disponible, pero existe el cliente compilado junto al server " +
        `(${h.distHermano}): sirviendo MODO PRODUCCIÓN. (NODE_ENV=${h.nodeEnv ?? "sin definir"})`,
      ],
      errores: [],
    };
  }
  return {
    servirProduccion: false,
    avisos: [],
    errores: [
      "[CerebroNico] No se pudo cargar Vite, que sirve la interfaz en modo DESARROLLO: " +
      (h.viteError || "sin detalle del error"),
      "[CerebroNico] Y tampoco hay dist/index.html junto al server para servir producción.",
      "[CerebroNico] Opcion A: npm install               (instala tambien las de desarrollo)",
      "[CerebroNico] Opcion B: npm run build && npm run start:isolated    (modo produccion, sirve dist/)",
    ],
  };
}

export interface HechosCliente {
  /** ¿existe el index.html compilado JUNTO al server? */
  distExiste: boolean;
  /** Valor de NODE_ENV tal como llegó al proceso (puede venir de un .env). */
  nodeEnv?: string;
  /** ¿el proceso corre desde dist/server.mjs (bundle) o desde la fuente con tsx? */
  esBundle: boolean;
  /** CN_USAR_VITE=1 fuerza Vite aunque haya cliente compilado. */
  forzarVite?: string;
}

export interface EleccionCliente {
  servirProduccion: boolean;
  avisos: string[];
}

/**
 * ¿Quién sirve el frente: dist/ o Vite?
 *
 * NODE_ENV por sí solo NO alcanza, y eso costó un arranque entero el 28/11: un
 * `.env` con NODE_ENV=development hizo que el bundle `dist/server.mjs` pidiera
 * /src/* (que en la carpeta publicada no está compilado) y el process se cayera.
 * Regla: si corre un BUNDLE y hay dist, se sirve dist. La fuente con `tsx` sigue
 * eligiendo por NODE_ENV, así `npm run dev` conserva su recarga de siempre.
 */
export function elegirCliente(h: HechosCliente): EleccionCliente {
  const forzado = String(h.forzarVite ?? "").trim() === "1";
  if (forzado) return { servirProduccion: false, avisos: ["[CerebroNico] CN_USAR_VITE=1: se sirve el frente con Vite (modo desarrollo)."] };
  if (h.esBundle && h.distExiste) {
    const aviso = h.nodeEnv === "production"
      ? "[CerebroNico] Cliente: dist/ compilado (bundle, NODE_ENV=production)."
      : `[CerebroNico] Cliente: dist/ compilado. NODE_ENV=${h.nodeEnv ?? "sin definir"} se ignora en el bundle: un server compilado sirve lo compilado.`;
    return { servirProduccion: true, avisos: [aviso] };
  }
  if (h.distExiste && h.nodeEnv === "production") return { servirProduccion: true, avisos: ["[CerebroNico] Cliente: dist/ compilado (fuente con NODE_ENV=production)."] };
  return { servirProduccion: false, avisos: [] };
}
