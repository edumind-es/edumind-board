import { describe, expect, it } from "vitest";
import { MARGEN_BARRA, encajarBarra, limiteDerechoBarra } from "./encajeBarra";

describe("encaje horizontal de la barra de acciones", () => {
  it("si cabe, no se mueve", () => {
    const r = encajarBarra({ left: 100, anchoMinimo: 286, limiteDerecho: 828 });
    expect(r.left).toBe(100);
    expect(r.anchoMaximo).toBe(828 - MARGEN_BARRA - 100);
  });

  it("si no cabe, se corre a la izquierda lo justo (caso de la foto 26: 1280×800)", () => {
    // Lienzo de 828 px; la ruleta empieza en 561 y la caja de nombres pide 286.
    const r = encajarBarra({ left: 561, anchoMinimo: 286, limiteDerecho: 828 });
    expect(r.left).toBe(828 - MARGEN_BARRA - 286);
    // El borde derecho queda exactamente en el tope, ni un píxel más allá.
    expect(r.left + r.anchoMaximo).toBe(828 - MARGEN_BARRA);
    expect(r.anchoMaximo).toBe(286);
  });

  it("nunca se sale por la izquierda aunque no quepa entera", () => {
    const r = encajarBarra({ left: 200, anchoMinimo: 600, limiteDerecho: 400 });
    expect(r.left).toBe(MARGEN_BARRA);
    expect(r.anchoMaximo).toBe(400 - 2 * MARGEN_BARRA);
  });

  it("respeta el margen izquierdo de siempre", () => {
    expect(encajarBarra({ left: -50, anchoMinimo: 100, limiteDerecho: 800 }).left).toBe(MARGEN_BARRA);
  });
});

describe("límite derecho de la barra", () => {
  const lienzo = { left: 124, right: 952 };

  it("sin inspector, o con el inspector fuera del lienzo, manda el borde del lienzo", () => {
    expect(limiteDerechoBarra({ lienzo, inspector: null, anchoMinimo: 286 })).toBe(828);
    expect(limiteDerechoBarra({ lienzo, inspector: { left: 966, right: 1266 }, anchoMinimo: 286 })).toBe(828);
  });

  it("si el inspector pisa el lienzo, la barra acaba donde empieza el inspector", () => {
    expect(limiteDerechoBarra({ lienzo, inspector: { left: 700, right: 1000 }, anchoMinimo: 286 })).toBe(576);
  });

  it("un inspector que no deja sitio a su izquierda se ignora", () => {
    expect(limiteDerechoBarra({ lienzo, inspector: { left: 130, right: 940 }, anchoMinimo: 286 })).toBe(828);
  });
});
