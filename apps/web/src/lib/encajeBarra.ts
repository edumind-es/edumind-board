// Dónde cabe, en horizontal, la barra de acciones de un widget.
//
// La barra se ancla al borde izquierdo del widget. Si el widget está pegado a
// la derecha del lienzo, lo que no se puede partir (la caja de «Nombres», o el
// botón más ancho) no cabía y el lienzo lo recortaba: «Guardar» quedaba cortado
// o directamente fuera. Aquí se decide cuánto correrla a la izquierda —lo justo
// y nunca más allá del borde izquierdo— y hasta dónde puede ensancharse.
//
// Es aritmética pura, sin DOM, para poder probarla: las medidas las toma
// AccionesWidget. Todo en píxeles y en coordenadas del lienzo.

export const MARGEN_BARRA = 4;

export type EncajeBarra = {
  /** Borde izquierdo definitivo de la barra. */
  left: number;
  /** Ancho máximo: de `left` al límite derecho. */
  anchoMaximo: number;
};

export function encajarBarra({ left, anchoMinimo, limiteDerecho }: {
  /** Donde iría la barra sin corregir (borde izquierdo del widget). */
  left: number;
  /** Lo más estrecha que puede quedar la barra sin que su contenido se salga. */
  anchoMinimo: number;
  /** Hasta dónde puede llegar por la derecha: borde del lienzo o del inspector. */
  limiteDerecho: number;
}): EncajeBarra {
  const tope = limiteDerecho - MARGEN_BARRA;
  // Solo se corre si no cabe; si cabe, se queda donde estaba.
  const corregido = Math.max(MARGEN_BARRA, Math.min(left, tope - anchoMinimo));
  return { left: corregido, anchoMaximo: Math.max(0, tope - corregido) };
}

/**
 * Límite derecho de la barra, en coordenadas del lienzo. Es el borde del
 * lienzo salvo que el inspector lo pise: entonces manda el borde izquierdo del
 * inspector, siempre que a su izquierda quede sitio para la barra (si no —un
 * inspector a todo el ancho—, apartarse de él no arregla nada y se ignora).
 */
export function limiteDerechoBarra({ lienzo, inspector, anchoMinimo }: {
  lienzo: { left: number; right: number };
  inspector: { left: number; right: number } | null;
  anchoMinimo: number;
}): number {
  const ancho = lienzo.right - lienzo.left;
  if (!inspector) return ancho;
  const pisa = inspector.left < lienzo.right && inspector.right > lienzo.left;
  const borde = inspector.left - lienzo.left;
  if (!pisa || borde - 2 * MARGEN_BARRA < anchoMinimo) return ancho;
  return Math.min(ancho, borde);
}
