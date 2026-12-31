// @vitest-environment jsdom
/**
 * El widget «Cálculo», pintado de verdad sobre un canvas: que revela los
 * pasos de uno en uno y que el modelo de área destapa cada producto parcial
 * con su paso.
 */
import { describe, expect, it } from "vitest";

import { createElement } from "../lib/boardFactory";
import { planificarCalculo } from "../lib/calculo";
import { pintarWidget } from "../pruebas/lienzo";

function calculo(data: Partial<Extract<ReturnType<typeof createElement>, { type: "calculo" }>["data"]>) {
  const el = createElement("calculo");
  if (el.type !== "calculo") throw new Error("tipo inesperado");
  el.data = { ...el.data, ...data };
  return el;
}

describe("cálculo paso a paso", () => {
  it("sin pasos revelados solo se ve el cálculo y la invitación a empezar", () => {
    const { textos, vista } = pintarWidget(calculo({ a: 13, b: 7, paso: 0 }), { liveControls: true });
    expect(textos()).toContain("13 × 7");
    expect(textos().join(" ")).toMatch(/Pulsa «Paso»/);
    expect(textos()).not.toContain("13 = 10 + 3");
    expect(textos()).toContain("Paso ▶");
    vista.unmount();
  });

  it("revela exactamente los pasos pedidos y el resultado al final", () => {
    const dos = pintarWidget(calculo({ a: 13, b: 7, paso: 2 }));
    expect(dos.textos()).toContain("13 = 10 + 3");
    expect(dos.textos()).toContain("13 × 7 = 10 × 7 + 3 × 7");
    expect(dos.textos()).not.toContain("10 × 7 = 70");
    expect(dos.textos()).not.toContain("13 × 7 = 91");
    dos.vista.unmount();

    const todos = pintarWidget(calculo({ a: 13, b: 7, paso: 99 }), { liveControls: true });
    expect(todos.textos()).toContain("13 × 7 = 91");
    expect(todos.textos()).toContain("70 + 21 = 91");
    expect(todos.textos()).toContain("Reiniciar");
    todos.vista.unmount();
  });

  it("el modelo de área de 23 × 14 destapa un trozo por producto parcial", () => {
    const plan = planificarCalculo({ operacion: "multiplicacion", a: 23, b: 14, estrategia: "descomponer" });
    if (plan.visual?.tipo !== "area") throw new Error("esperaba modelo de área");
    // Un paso después del primer producto: solo se ve 20 × 10 = 200 en su trozo.
    const uno = pintarWidget(calculo({ a: 23, b: 14, paso: plan.visual.primerProducto + 1 }));
    const textos = uno.textos();
    expect(textos.filter((t) => t === "200")).toHaveLength(1);
    expect(textos).not.toContain("80");
    // Los lados del rectángulo llevan las partes de cada factor
    expect(textos).toEqual(expect.arrayContaining(["20", "3", "10", "4"]));
    uno.vista.unmount();

    const fin = pintarWidget(calculo({ a: 23, b: 14, paso: 99 }));
    expect(fin.textos()).toEqual(expect.arrayContaining(["200", "80", "30", "12"]));
    expect(fin.textos()).toContain("23 × 14 = 322");
    fin.vista.unmount();
  });

  it("sin el apoyo visual, el rectángulo no se pinta", () => {
    const con = pintarWidget(calculo({ a: 23, b: 14, paso: 99, mostrarVisual: true }));
    const sin = pintarWidget(calculo({ a: 23, b: 14, paso: 99, mostrarVisual: false }));
    expect(con.cuantos("Rect")).toBeGreaterThan(sin.cuantos("Rect"));
    expect(sin.textos()).toContain("23 × 14 = 322");
    con.vista.unmount();
    sin.vista.unmount();
  });

  it("la tabla posicional de ×100 enseña U, D, C, UM", () => {
    const { textos, vista } = pintarWidget(calculo({ a: 23, b: 100, paso: 99 }));
    expect(textos()).toEqual(expect.arrayContaining(["U", "D", "C", "UM"]));
    expect(textos()).toContain("23 × 100 = 2300");
    vista.unmount();
  });

  it("la raíz tapa el lado del cuadrado hasta el último paso", () => {
    const antes = pintarWidget(calculo({ operacion: "raiz", a: 144, b: 2, paso: 1 }));
    expect(antes.textos()).toContain("lado ?");
    expect(antes.textos()).toContain("área 144");
    antes.vista.unmount();
    const despues = pintarWidget(calculo({ operacion: "raiz", a: 144, b: 2, paso: 99 }));
    expect(despues.textos()).toContain("lado 12");
    expect(despues.textos()).toContain("√144 = 12");
    despues.vista.unmount();
  });

  it("la potencia y el atajo se leen igual en un widget estrecho (sin visual)", () => {
    const el = calculo({ operacion: "potencia", a: 3, b: 4, paso: 99 });
    el.width = 320;
    const { textos, vista } = pintarWidget(el);
    expect(textos()).toContain("3⁴ = 81");
    expect(textos()).toContain("27 × 3 = 81");
    vista.unmount();
    const atajo = pintarWidget(calculo({ a: 7, b: 11, estrategia: "atajo", paso: 99 }));
    expect(atajo.textos()).toContain("×11 = ×10 + ×1");
    atajo.vista.unmount();
  });
});
