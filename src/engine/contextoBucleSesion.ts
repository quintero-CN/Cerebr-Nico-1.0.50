/** PC 1.0.50: pure constructor; request ownership now lives in server/guardiaPorHilo. */
import { nuevoContextoBucle, type EstadoContextoBucle } from "./contextoBucle";

export function crearContextoBucleSesion(): EstadoContextoBucle { return nuevoContextoBucle(); }

/** @deprecated Compatibility only. Production loops must obtain their request guard. */
export const contextoBucleSesion: EstadoContextoBucle = nuevoContextoBucle();
