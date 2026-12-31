// Carga perezosa con el Suspense ya puesto.
//
// Inspector (1 100 líneas), recursos, versiones, sala, entrar y la guía de
// actividad iban en el chunk inicial aunque la mayoría de clases no los abra
// nunca. Con esto cada uno es un chunk aparte que se pide la primera vez que
// se muestra; mientras llega no se pinta nada (son paneles, no el tablero).
import { lazy, Suspense, type ComponentType, type JSX } from "react";
import { conRecuperacion } from "./cargaChunk";

export function perezoso<P extends object>(cargar: () => Promise<{ default: ComponentType<P> }>) {
  // Si el chunk no llega (la app anclada a una versión vieja), se recarga una vez.
  const Cargado = lazy(conRecuperacion(cargar));
  return function Perezoso(props: P) {
    return (
      <Suspense fallback={null}>
        <Cargado {...(props as P & JSX.IntrinsicAttributes)} />
      </Suspense>
    );
  };
}
