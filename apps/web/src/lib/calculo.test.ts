import { describe, expect, it } from "vitest";

import {
  FACTORES_CON_ATAJO, MAX_PASOS_CALCULO, partes, pasosVisibles, planificarCalculo, potenciaDeDiez,
  redondoCercano, superindice, trozosDivision, type DatosCalculo
} from "./calculo";

const plan = (operacion: DatosCalculo["operacion"], a: number, b: number, estrategia: DatosCalculo["estrategia"] = "descomponer") =>
  planificarCalculo({ operacion, a, b, estrategia });

describe("descomponer en valor posicional", () => {
  it("234 son 200 + 30 + 4 y los ceros no cuentan", () => {
    expect(partes(234)).toEqual([200, 30, 4]);
    expect(partes(205)).toEqual([200, 5]);
    expect(partes(7)).toEqual([7]);
    expect(partes(0)).toEqual([0]);
  });
  it("reconoce 10, 100 y 1000 y nada más", () => {
    expect(potenciaDeDiez(10)).toBe(1);
    expect(potenciaDeDiez(1000)).toBe(3);
    expect(potenciaDeDiez(20)).toBeNull();
    expect(potenciaDeDiez(1)).toBeNull();
  });
  it("redondo cercano: 38 → 40, 95 → 100, 42 no tiene", () => {
    expect(redondoCercano(38)).toEqual({ redondo: 40, diferencia: 2 });
    expect(redondoCercano(95)).toEqual({ redondo: 100, diferencia: 5 });
    expect(redondoCercano(42)).toBeNull();
    expect(redondoCercano(40)).toBeNull();
  });
  it("superíndices", () => {
    expect(superindice(2)).toBe("²");
    expect(superindice(10)).toBe("¹⁰");
  });
});

describe("multiplicar más allá de la tabla", () => {
  it("13 × 7 es la tabla del 10 más la del 3", () => {
    const p = plan("multiplicacion", 13, 7);
    expect(p.pasos).toEqual([
      "13 = 10 + 3",
      "13 × 7 = 10 × 7 + 3 × 7",
      "10 × 7 = 70",
      "3 × 7 = 21",
      "70 + 21 = 91"
    ]);
    expect(p.resultado).toBe("91");
  });

  it("23 × 14 son los cuatro trozos del modelo de área", () => {
    const p = plan("multiplicacion", 23, 14);
    expect(p.pasos).toContain("23 × 14 = 20 × 10 + 20 × 4 + 3 × 10 + 3 × 4");
    expect(p.pasos).toContain("200 + 80 + 30 + 12 = 322");
    expect(p.visual).toEqual({ tipo: "area", columnas: [20, 3], filas: [10, 4], primerProducto: 3 });
    // Los productos parciales van justo después del paso que los enumera
    expect(p.pasos[3]).toBe("20 × 10 = 200");
    expect(p.pasos[6]).toBe("3 × 4 = 12");
  });

  it("un producto de la tabla no se descompone", () => {
    expect(plan("multiplicacion", 7, 8).pasos).toEqual(["7 × 8 = 56"]);
    expect(plan("multiplicacion", 7, 0).resultado).toBe("0");
  });

  it("multiplicar por 10 bien entendido: las cifras suben un lugar", () => {
    const p = plan("multiplicacion", 23, 100);
    expect(p.visual).toEqual({ tipo: "posicional", antes: 23, despues: 2300, lugares: 2 });
    expect(p.resultado).toBe("2300");
    // Da igual el orden de los factores
    expect(plan("multiplicacion", 10, 45).resultado).toBe("450");
  });

  it("los atajos derivados de la tabla del 10", () => {
    expect(plan("multiplicacion", 7, 11, "atajo").pasos).toEqual(["×11 = ×10 + ×1", "7 × 10 = 70", "70 + 7 = 77"]);
    expect(plan("multiplicacion", 9, 6, "atajo").pasos).toEqual(["×9 = ×10 − ×1", "6 × 10 = 60", "60 − 6 = 54"]);
    expect(plan("multiplicacion", 8, 15, "atajo").pasos).toContain("La mitad de 80 es 40");
    expect(plan("multiplicacion", 8, 20, "atajo").pasos).toContain("El doble de 80 es 160");
    for (const f of FACTORES_CON_ATAJO) expect(plan("multiplicacion", 7, f, "atajo").resultado).toBe(String(7 * f));
  });

  it("sin atajo de tabla, redondea y compensa; si tampoco, descompone y avisa", () => {
    expect(plan("multiplicacion", 7, 18, "atajo").pasos).toEqual([
      "×18 = ×20 − ×2", "7 × 20 = 140", "7 × 2 = 14", "140 − 14 = 126"
    ]);
    const p = plan("multiplicacion", 7, 13, "atajo");
    expect(p.aviso).toMatch(/No hay atajo/);
    expect(p.resultado).toBe("91");
  });
});

describe("sumar y restar", () => {
  it("47 + 38: decenas con decenas, unidades con unidades", () => {
    expect(plan("suma", 47, 38).pasos).toEqual([
      "47 = 40 + 7", "38 = 30 + 8", "40 + 30 = 70", "7 + 8 = 15", "70 + 15 = 85"
    ]);
  });
  it("suma compensando: 47 + 38 = 47 + 40 − 2", () => {
    const p = plan("suma", 47, 38, "atajo");
    expect(p.pasos).toEqual(["38 está cerca de 40 (le faltan 2)", "47 + 40 = 87", "87 − 2 = 85"]);
    expect(plan("suma", 42, 43, "atajo").aviso).toMatch(/descomponer/);
  });
  it("83 − 27: quita las decenas y luego las unidades", () => {
    expect(plan("resta", 83, 27).pasos).toEqual(["27 = 20 + 7", "83 − 20 = 63", "63 − 7 = 56"]);
  });
  it("resta compensando y resta al revés con aviso", () => {
    expect(plan("resta", 83, 27, "atajo").pasos[1]).toBe("83 − 30 = 53");
    const p = plan("resta", 27, 83);
    expect(p.aviso).toMatch(/al revés/);
    expect(p.resultado).toBe("56");
  });
});

describe("dividir", () => {
  it("96 ÷ 4 = 80 ÷ 4 + 16 ÷ 4", () => {
    expect(trozosDivision(96, 4)).toEqual([{ trozo: 80, cociente: 20 }, { trozo: 16, cociente: 4 }]);
    expect(plan("division", 96, 4).pasos).toEqual(["96 = 80 + 16", "80 ÷ 4 = 20", "16 ÷ 4 = 4", "20 + 4 = 24"]);
  });
  it("con resto, lo dice", () => {
    const p = plan("division", 98, 4);
    expect(p.pasos[0]).toBe("98 = 80 + 16 + 2");
    expect(p.resultado).toBe("24, resto 2");
  });
  it("entre cero y dividendo menor", () => {
    expect(plan("division", 9, 0).resultado).toBe("—");
    expect(plan("division", 3, 7).resultado).toBe("0, resto 3");
  });
  it("atajos: ÷5 es el doble y quitar un cero", () => {
    expect(plan("division", 95, 5, "atajo").pasos).toEqual(["÷5 = el doble y ÷10", "El doble de 95 es 190", "190 ÷ 10 = 19"]);
    expect(plan("division", 96, 5, "atajo").aviso).toMatch(/no es múltiplo/);
  });
});

describe("potencias y raíces", () => {
  it("3⁴ es 3 × 3 × 3 × 3, multiplicando de uno en uno", () => {
    const p = plan("potencia", 3, 4);
    expect(p.expresion).toBe("3⁴");
    expect(p.pasos).toEqual(["3⁴ = 3 × 3 × 3 × 3", "3 × 3 = 9", "9 × 3 = 27", "27 × 3 = 81"]);
    expect(p.resultado).toBe("81");
  });
  it("el cuadrado se ve como un cuadrado", () => {
    expect(plan("potencia", 7, 2).visual).toEqual({ tipo: "cuadrado", lado: 7, area: 49, sobra: 0 });
    expect(plan("potencia", 7, 3).visual).toBeUndefined();
  });
  it("exponente 0 y 1, y potencias que no caben", () => {
    expect(plan("potencia", 5, 0).resultado).toBe("1");
    expect(plan("potencia", 5, 1).resultado).toBe("5");
    expect(plan("potencia", 999, 10).resultado).toBe("…");
  });
  it("√144 por tanteo: 12 × 12", () => {
    const p = plan("raiz", 144, 2);
    expect(p.pasos.at(-1)).toBe("12 × 12 = 144 ✓");
    expect(p.pasos).toContain("11 × 11 = 121, se queda corto");
    expect(p.resultado).toBe("12");
    expect(p.visual).toEqual({ tipo: "cuadrado", lado: 12, area: 144, sobra: 0 });
  });
  it("√150 está entre 12 y 13", () => {
    const p = plan("raiz", 150, 2);
    expect(p.pasos.at(-1)).toBe("√150 está entre 12 y 13: raíz entera 12, sobran 6");
    expect(p.resultado).toBe("12, resto 6");
  });
  it("raíz cúbica exacta pese a la coma flotante", () => {
    expect(plan("raiz", 27, 3).resultado).toBe("3");
    expect(plan("raiz", 1000, 3).resultado).toBe("10");
    expect(plan("raiz", 0, 2).resultado).toBe("0");
  });
});

describe("límites", () => {
  it("ningún plan pasa del máximo de pasos del esquema", () => {
    for (const op of ["suma", "resta", "multiplicacion", "division"] as const) {
      for (const est of ["descomponer", "atajo"] as const) {
        expect(plan(op, 99_999, 99_999, est).pasos.length).toBeLessThanOrEqual(MAX_PASOS_CALCULO);
      }
    }
    expect(plan("potencia", 2, 10).pasos.length).toBeLessThanOrEqual(MAX_PASOS_CALCULO);
  });
  it("números raros no revientan", () => {
    expect(plan("multiplicacion", Number.NaN, -5).resultado).toBe("0");
    expect(plan("raiz", -4, 2).resultado).toBe("0");
  });
  it("pasosVisibles recorta por arriba y por abajo", () => {
    const p = plan("multiplicacion", 13, 7);
    expect(pasosVisibles(p, 99)).toBe(5);
    expect(pasosVisibles(p, -1)).toBe(0);
  });
});
