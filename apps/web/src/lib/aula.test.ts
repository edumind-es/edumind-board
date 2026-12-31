import { describe, expect, it } from "vitest";
import {
  acotarBpm, anotarVuelta, duracionesVueltas, enJuego, formatarCrono, gajoBajoAguja, msPorPulso, msTranscurridos,
  MAX_VUELTAS, repartirGrupos, segundosRestantes, tirarDados
} from "./aula";

// Generador determinista para que las pruebas no dependan del azar
function secuencia(valores: number[]) {
  let i = 0;
  return () => valores[i++ % valores.length];
}

describe("repartir grupos", () => {
  const clase = ["Ana", "Bea", "Carla", "Dani", "Eli", "Fran", "Gael", "Hugo", "Iria", "Jon", "Kai"];

  it("nadie se queda solo: con 11 y parejas salen cuatro parejas y un trío", () => {
    const grupos = repartirGrupos(clase, 2, secuencia([0.5]));
    expect(grupos).toHaveLength(5);
    expect(grupos.map((g) => g.length).sort()).toEqual([2, 2, 2, 2, 3]);
  });

  it("reparte a todos y a cada uno una sola vez", () => {
    const grupos = repartirGrupos(clase, 4, secuencia([0.1, 0.9, 0.3]));
    expect(grupos.flat().sort()).toEqual([...clase].sort());
  });

  it("con menos alumnado que el tamaño, un solo grupo", () => {
    expect(repartirGrupos(["Ana", "Bea"], 4)).toHaveLength(1);
  });

  it("ignora líneas vacías y espacios", () => {
    expect(repartirGrupos(["  Ana ", "", "Bea"], 2)).toEqual([expect.arrayContaining(["Ana", "Bea"])]);
  });

  it("sin lista no hay grupos", () => {
    expect(repartirGrupos([], 2)).toEqual([]);
  });
});

describe("temporizador por instante de fin", () => {
  it("cuenta lo que queda hacia arriba (un tic perdido no atrasa)", () => {
    const ahora = 1_000_000;
    expect(segundosRestantes(ahora + 4_500, ahora)).toBe(5);
    expect(segundosRestantes(ahora + 60_000, ahora)).toBe(60);
  });

  it("nunca baja de cero ni cuenta sin fin", () => {
    expect(segundosRestantes(10, 1000)).toBe(0);
    expect(segundosRestantes(null)).toBe(0);
  });
});

describe("dados", () => {
  it("tira tantos como se piden, dentro de las caras", () => {
    const tirada = tirarDados(4, 6, secuencia([0, 0.999, 0.5, 0.17]));
    expect(tirada).toEqual([1, 6, 4, 2]);
  });
});

describe("ruleta", () => {
  it("retirar al elegido lo saca de la rueda", () => {
    expect(enJuego(["Ana", "Bea", "Carla"], ["Bea"])).toEqual(["Ana", "Carla"]);
  });

  it("la aguja señala el gajo que ha quedado arriba", () => {
    // Cuatro gajos de 90°: sin girar, arriba está el primero
    expect(gajoBajoAguja(0, 4)).toBe(0);
    // Girando 90° en sentido horario, arriba queda el último (el que estaba a la izquierda)
    expect(gajoBajoAguja(90, 4)).toBe(3);
    // Y una vuelta entera no cambia nada
    expect(gajoBajoAguja(360 + 90, 4)).toBe(3);
    expect(gajoBajoAguja(45, 4)).toBe(3);
    expect(gajoBajoAguja(100, 4)).toBe(2);
  });
});

describe("cronómetro por instante de arranque", () => {
    it("parado vale lo acumulado; corriendo, lo acumulado más la racha", () => {
        expect(msTranscurridos({ running: false, inicioAt: null, acumuladoMs: 4200 }, 99_999)).toBe(4200);
        expect(msTranscurridos({ running: true, inicioAt: 10_000, acumuladoMs: 4200 }, 12_500)).toBe(6700);
        // Un reloj que va hacia atrás no resta
        expect(msTranscurridos({ running: true, inicioAt: 10_000, acumuladoMs: 4200 }, 9_000)).toBe(4200);
    });

    it("las vueltas guardan el total y se leen como duraciones", () => {
        const vueltas = anotarVuelta(anotarVuelta(anotarVuelta([], 12_400), 25_000), 25_000);
        expect(vueltas).toEqual([12_400, 25_000, 25_000]);
        expect(duracionesVueltas(vueltas)).toEqual([12_400, 12_600, 0]);
    });

    it("con cincuenta vueltas no anota más (no cabe en el esquema)", () => {
        const llenas = Array.from({ length: MAX_VUELTAS }, (_, i) => i * 1000);
        expect(anotarVuelta(llenas, 99_000)).toBe(llenas);
    });

    it("formatea con décimas: minutos, segundos a dos cifras y décima", () => {
        expect(formatarCrono(0)).toBe("0:00.0");
        expect(formatarCrono(12_460)).toBe("0:12.4");
        expect(formatarCrono(65_999)).toBe("1:05.9");
        expect(formatarCrono(65_999, false)).toBe("1:05");
    });
});

describe("metrónomo", () => {
    it("acota los pulsos por minuto a lo que admite el esquema", () => {
        expect(acotarBpm(10)).toBe(30);
        expect(acotarBpm(999)).toBe(240);
        expect(acotarBpm(80.4)).toBe(80);
    });

    it("a 120 ppm hay un pulso cada medio segundo", () => {
        expect(msPorPulso(120)).toBe(500);
        expect(msPorPulso(60)).toBe(1000);
    });
});
