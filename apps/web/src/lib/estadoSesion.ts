// Estado «de sesión» de un widget: vive mientras la pestaña esté abierta.
//
// Hay cosas que no son del tablero (no se guardan ni se publican) pero tampoco
// pueden ser un `useState` del widget: si el micrófono del medidor o el
// metrónomo están encendidos, tienen que seguir encendidos cuando el mismo
// widget se pinta por segunda vez en «Grande» o cuando el lienzo se vuelve a
// montar. Con `useState` cada copia tenía su propio interruptor y la de
// debajo seguía sonando sin que la de arriba pudiera pararla.
import { useCallback, useSyncExternalStore } from "react";

const valores = new Map<string, unknown>();
const oyentes = new Set<() => void>();

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => { oyentes.delete(oyente); };
}

export function leerEstadoSesion<T>(clave: string, inicial: T): T {
  return valores.has(clave) ? (valores.get(clave) as T) : inicial;
}

export function ponerEstadoSesion<T>(clave: string, valor: T) {
  if (valores.get(clave) === valor && valores.has(clave)) return;
  valores.set(clave, valor);
  for (const oyente of [...oyentes]) oyente();
}

/** Como `useState`, pero compartido por todas las copias del mismo widget. */
export function useEstadoSesion<T>(clave: string, inicial: T): [T, (valor: T | ((previo: T) => T)) => void] {
  const leer = () => leerEstadoSesion(clave, inicial);
  const valor = useSyncExternalStore(suscribir, leer, leer);
  const poner = useCallback(
    (siguiente: T | ((previo: T) => T)) => {
      const previo = leerEstadoSesion(clave, inicial);
      ponerEstadoSesion(clave, typeof siguiente === "function" ? (siguiente as (p: T) => T)(previo) : siguiente);
    },
    // `inicial` es un literal en todos los usos: no hace falta en la lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clave]
  );
  return [valor, poner];
}

/** Solo para pruebas: deja el estado de sesión como al abrir la pestaña. */
export function borrarEstadoSesion() {
  valores.clear();
}
