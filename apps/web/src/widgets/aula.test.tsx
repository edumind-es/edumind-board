// @vitest-environment jsdom
/**
 * Herramientas de aula de la Fase 1, pintadas de verdad sobre un canvas.
 * (Que «se dibujan sin reventar» y «caben en su marco» ya lo cubre
 * renderers.test.tsx para todos los tipos del esquema.)
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { createElement } from "../lib/boardFactory";
import { enJuego } from "../lib/aula";
import { conDatosDeElemento, ponerEscrituraInvitada, useBoardStore } from "../lib/store";
import { ajustarMetronomo, escucharMetronomo, metronomosSonando } from "../lib/metronomoMotor";
import { pintarWidget } from "../pruebas/lienzo";

describe("ruleta", () => {
    it("dibuja un gajo por nombre en juego y la aguja", () => {
        const el = createElement("spinner");
        if (el.type !== "spinner") throw new Error("tipo inesperado");
        el.data.items = ["Ana", "Bea", "Carla", "Dani"];
        el.data.retirados = ["Bea"];
        const { stage, textos, cuantos, vista } = pintarWidget(el, { liveControls: true });
        // 3 gajos (Bea ya ha salido) + el eje, que también es un Wedge
        expect(cuantos("Wedge")).toBe(4);
        expect(cuantos("RegularPolygon")).toBe(1);
        expect(textos()).toEqual(expect.arrayContaining(["Ana", "Carla", "Dani"]));
        expect(textos()).not.toContain("Bea");
        expect(stage).toBeTruthy();
        vista.unmount();
    });

    it("sin nombres dice dónde ponerlos", () => {
        const el = createElement("spinner");
        if (el.type !== "spinner") throw new Error("tipo inesperado");
        el.data.items = [];
        const { textos, vista } = pintarWidget(el);
        expect(textos().join(" ")).toMatch(/Nombres|Lista de clase/);
        vista.unmount();
    });

    it("muestra el resultado en la banda de abajo", () => {
        const el = createElement("spinner");
        if (el.type !== "spinner") throw new Error("tipo inesperado");
        el.data.result = "Carla";
        const { textos, vista } = pintarWidget(el);
        expect(textos()).toContain("Carla");
        vista.unmount();
    });
});

describe("dados", () => {
    it("tres dados de seis caras: tres cuadrados con sus puntos y el total", () => {
        const el = createElement("dice");
        if (el.type !== "dice") throw new Error("tipo inesperado");
        el.data.count = 3;
        el.data.values = [6, 1, 3];
        const { cuantos, textos, vista } = pintarWidget(el);
        // 6 + 1 + 3 puntos
        expect(cuantos("Circle")).toBe(10);
        expect(textos()).toContain("Total 10");
        vista.unmount();
    });

    it("un dado de veinte caras enseña el número", () => {
        const el = createElement("dice");
        if (el.type !== "dice") throw new Error("tipo inesperado");
        el.data.sides = 20;
        el.data.values = [17];
        const { cuantos, textos, vista } = pintarWidget(el);
        expect(cuantos("Circle")).toBe(0);
        expect(textos()).toContain("17");
        vista.unmount();
    });
});

describe("marcador", () => {
    it("pinta cada equipo con su nombre y sus puntos, y los botones solo en vivo", () => {
        const el = createElement("marcador");
        if (el.type !== "marcador") throw new Error("tipo inesperado");
        el.data.equipos = [
            { nombre: "Leones", puntos: 7, color: "#e8613f" },
            { nombre: "Tigres", puntos: 12, color: "#3f7d99" }
        ];
        const quieto = pintarWidget(el);
        expect(quieto.textos()).toEqual(expect.arrayContaining(["Leones", "7", "Tigres", "12"]));
        expect(quieto.textos()).not.toContain("+");
        quieto.vista.unmount();

        const vivo = pintarWidget(el, { liveControls: true });
        expect(vivo.textos().filter((t) => t === "+")).toHaveLength(2);
        vivo.vista.unmount();
    });
});

describe("gestos de trabajo", () => {
    it("muestra el gesto activo en grande y las cuatro pestañas", () => {
        const el = createElement("gestos");
        if (el.type !== "gestos") throw new Error("tipo inesperado");
        el.data.modo = "equipos";
        const { textos, cuantos, vista } = pintarWidget(el);
        // «Equipos» sale dos veces: el título y su pestaña
        expect(textos().filter((t) => t === "Equipos")).toHaveLength(2);
        expect(textos()).toEqual(expect.arrayContaining(["Silencio", "Parejas", "Plenaria"]));
        // Cuatro personas (cabezas) para «equipos»
        expect(cuantos("Circle")).toBe(4);
        vista.unmount();
    });
});

describe("grupos y parejas", () => {
    it("sin lista de clase explica dónde escribirla", () => {
        const el = createElement("grupos");
        const { textos, vista } = pintarWidget(el);
        expect(textos().join(" ")).toMatch(/Lista de clase/);
        vista.unmount();
    });

    it("pinta una tarjeta por grupo con sus nombres", () => {
        const el = createElement("grupos");
        if (el.type !== "grupos") throw new Error("tipo inesperado");
        el.data.grupos = [["Ana", "Bea"], ["Carla", "Dani"], ["Eli", "Fran", "Gael"]];
        const { textos, vista } = pintarWidget(el);
        expect(textos()).toEqual(expect.arrayContaining(["Pareja 1", "Pareja 2", "Pareja 3", "Ana\nBea", "Eli\nFran\nGael"]));
        vista.unmount();
    });
});

describe("cronómetro con vueltas", () => {
    it("parado enseña lo acumulado y las últimas vueltas con su duración", () => {
        const el = createElement("cronometro");
        if (el.type !== "cronometro") throw new Error("tipo inesperado");
        el.data.acumuladoMs = 25_000;
        el.data.vueltas = [12_400, 25_000];
        const { textos, vista } = pintarWidget(el, { liveControls: true });
        expect(textos()).toContain("0:25.0");
        expect(textos()).toContain("V2");
        // La segunda vuelta duró 12,6 s
        expect(textos()).toContain("0:12.6");
        expect(textos()).toContain("Iniciar");
        expect(textos()).toContain("Vuelta");
        vista.unmount();
    });

    it("corriendo, el botón dice Pausa", () => {
        const el = createElement("cronometro");
        if (el.type !== "cronometro") throw new Error("tipo inesperado");
        el.data.running = true;
        el.data.inicioAt = Date.now();
        const { textos, vista } = pintarWidget(el, { liveControls: true });
        expect(textos()).toContain("Pausa");
        vista.unmount();
    });
});

describe("metrónomo", () => {
    it("enseña los pulsos por minuto y un círculo por pulso del compás", () => {
        const el = createElement("metronomo");
        if (el.type !== "metronomo") throw new Error("tipo inesperado");
        el.data.bpm = 96;
        el.data.compas = 3;
        const { cuantos, textos, vista } = pintarWidget(el, { liveControls: true });
        expect(textos()).toContain("96");
        expect(cuantos("Circle")).toBe(3);
        expect(textos()).toContain("Compás 3");
        vista.unmount();
    });
});

describe("marcador con muchos equipos", () => {
    it("con 8 equipos ningún botón invade la columna del vecino", () => {
        const el = createElement("marcador");
        if (el.type !== "marcador") throw new Error("tipo inesperado");
        el.data.equipos = Array.from({ length: 8 }, (_, i) => ({ nombre: `E${i + 1}`, puntos: 0, color: "#3f7d99" }));
        const { stage, vista } = pintarWidget(el, { liveControls: true });
        const colW = el.width / 8;
        // Cada «+» y «−» es un Text dentro del Group-botón: se mira la caja del grupo.
        const cajas = stage.find("Text")
            .filter((t) => ["+", "−"].includes((t as never as { text(): string }).text()))
            .map((t) => t.getParent()!.getClientRect({ relativeTo: stage as never }));
        expect(cajas).toHaveLength(16);
        const x0 = Math.min(...cajas.map((c) => c.x));
        for (const c of cajas) {
            const columna = Math.floor((c.x - x0 + c.width / 2) / colW);
            const izq = x0 - (colW - c.width) / 2 + columna * colW;
            // Antes el «+» se salía 17 px de su columna y tapaba el «−» del vecino.
            expect(c.x).toBeGreaterThanOrEqual(izq - 0.5);
            expect(c.x + c.width).toBeLessThanOrEqual(izq + colW + 0.5);
        }
        vista.unmount();
    });
});

describe("motor del metrónomo", () => {
    afterEach(() => vi.useRealTimers());

    it("dos copias del mismo metrónomo (tablero y «Grande») son UN solo metrónomo", () => {
        vi.useFakeTimers();
        const a: number[] = [];
        const b: number[] = [];
        const dejarA = escucharMetronomo("m1", { bpm: 120, compas: 4 }, (p) => a.push(p));
        const dejarB = escucharMetronomo("m1", { bpm: 120, compas: 4 }, (p) => b.push(p));
        expect(metronomosSonando()).toBe(1);
        vi.advanceTimersByTime(2200);
        // Las dos ven los mismos pulsos, en el mismo orden.
        expect(a.length).toBeGreaterThanOrEqual(4);
        expect(b).toEqual(a);
        dejarA();
        expect(metronomosSonando()).toBe(1); // la otra copia sigue escuchando
        dejarB();
        expect(metronomosSonando()).toBe(0);
    });

    it("cambiar el tempo no vuelve al primer pulso del compás", () => {
        vi.useFakeTimers();
        const pulsos: number[] = [];
        const dejar = escucharMetronomo("m2", { bpm: 120, compas: 4 }, (p) => pulsos.push(p));
        vi.advanceTimersByTime(1300); // pulsos 0, 1, 2
        const antes = pulsos.at(-1)!;
        ajustarMetronomo("m2", { bpm: 125, compas: 4 });
        vi.advanceTimersByTime(600);
        // Sigue contando desde donde iba; antes volvía a 0 en cada toque.
        expect(pulsos.at(-1)).toBe((antes + 1) % 4);
        dejar();
    });
});

describe("ruleta: nombres repetidos", () => {
    it("con dos «Lucía», retirar a una deja a la otra en la rueda", () => {
        expect(enJuego(["Lucía", "Marcos", "Lucía"], ["Lucía"])).toEqual(["Marcos", "Lucía"]);
        expect(enJuego(["Lucía", "Marcos", "Lucía"], ["Lucía", "Lucía"])).toEqual(["Marcos"]);
    });
});

describe("botones de los widgets en proyector y vista de aula", () => {
    it("sin tablero en el store, el cambio va a la copia local de la vista", () => {
        useBoardStore.setState({ board: null });
        const el = createElement("marcador");
        let copia = { elements: [el] };
        ponerEscrituraInvitada((id, data) => { copia = conDatosDeElemento(copia, id, data); });
        // Lo que hace el botón «+» del marcador:
        useBoardStore.getState().updateElementData(el.id, { equipos: [{ nombre: "A", puntos: 1, color: "#000" }] });
        ponerEscrituraInvitada(null);
        const tras = copia.elements[0]!;
        expect(tras.type === "marcador" && tras.data.equipos[0]?.puntos).toBe(1);
    });
});
