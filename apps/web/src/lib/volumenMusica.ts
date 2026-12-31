// Volumen de la música de aula (0..100).
//
// Es de ESTA pizarra, no del tablero: depende de los altavoces que tenga
// delante. Por eso va a localStorage y no se publica. Lo comparten los dos
// reproductores (el de la pizarra y el de SoundCloud): el docente no debería
// tener que acordarse de cuál está sonando para bajar la música.
import { ponerEstadoSesion, useEstadoSesion } from "./estadoSesion";

const CLAVE = "edumind-board.music-volumen";
const CLAVE_SESION = "volumen-musica";
// Música de fondo: mejor empezar por debajo y que el docente la suba.
export const VOLUMEN_POR_DEFECTO = 60;

export function acotarVolumen(valor: unknown): number {
  const n = typeof valor === "number" ? valor : Number(valor);
  if (!Number.isFinite(n)) return VOLUMEN_POR_DEFECTO;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function leerVolumenMusica(): number {
  try {
    const guardado = localStorage.getItem(CLAVE);
    return guardado === null ? VOLUMEN_POR_DEFECTO : acotarVolumen(guardado);
  } catch {
    return VOLUMEN_POR_DEFECTO;
  }
}

export function guardarVolumenMusica(valor: number) {
  const v = acotarVolumen(valor);
  ponerEstadoSesion(CLAVE_SESION, v);
  try {
    localStorage.setItem(CLAVE, String(v));
  } catch {
    /* almacenamiento no disponible: vale para esta sesión */
  }
}

export function useVolumenMusica(): [number, (valor: number) => void] {
  const [volumen] = useEstadoSesion(CLAVE_SESION, leerVolumenMusica());
  return [volumen, guardarVolumenMusica];
}
