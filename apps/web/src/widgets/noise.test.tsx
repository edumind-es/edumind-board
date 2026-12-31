// @vitest-environment jsdom
/**
 * El medidor de ruido, dibujado de verdad.
 *
 * Lo que se protege: que la escalera de niveles de voz esté completa y en
 * orden (arriba el patio, abajo el silencio) y que el límite que fija el
 * docente se vea marcado en el escalón correcto.
 */
import { describe, expect, it } from "vitest";

import { createElement } from "../lib/boardFactory";
import {
    MS_PARA_AVISAR, MS_PARA_CALMARSE, RESTRICCIONES_MICRO,
    crearContadorAvisos, dbDesdeMuestras, suavizar, volumenDesdeDb
} from "../lib/medidorRuido";
import { NIVELES_VOZ, nivelDesdeVolumen } from "../lib/nivelesVoz";
import { pintarWidget } from "../pruebas/lienzo";

function medidor(limite: number) {
    const el = createElement("noise");
    if (el.type !== "noise") throw new Error("no es un medidor");
    return { ...el, data: { ...el.data, limite } };
}

describe("medidor de ruido", () => {
    it("enseña los seis niveles de voz con su nombre", () => {
        const { textos, vista } = pintarWidget(medidor(2));
        for (const n of NIVELES_VOZ) expect(textos()).toContain(n.nombre);
        vista.unmount();
    });

    it("el silencio va abajo y el patio arriba: es una escalera, no una lista", () => {
        const { stage, vista } = pintarWidget(medidor(2));
        const y = (nombre: string) =>
            stage.find("Text").find((t) => (t as never as { text(): string }).text() === nombre)!.getAbsolutePosition().y;
        expect(y("Silencio")).toBeGreaterThan(y("Patio"));
        expect(y("Voz baja")).toBeGreaterThan(y("Voz normal"));
        vista.unmount();
    });

    it("marca el límite a la altura del escalón elegido", () => {
        const alturaLimite = (limite: number) => {
            const { stage, vista } = pintarWidget(medidor(limite));
            // La línea del límite lleva la altura en sus puntos, no en su posición.
            const puntos = (stage.find("Line")[0] as never as { points(): number[] }).points();
            vista.unmount();
            return puntos[1]!;
        };
        // Un límite más alto = la línea más arriba en pantalla.
        expect(alturaLimite(4)).toBeLessThan(alturaLimite(1));
    });

    it("el contador de avisos empieza a cero", () => {
        const { textos, vista } = pintarWidget(medidor(2));
        expect(textos()).toContain("Avisos: 0");
        vista.unmount();
    });
});

describe("niveles de voz", () => {
    it("un volumen de biblioteca es nivel 0 y uno de patio, 5", () => {
        expect(nivelDesdeVolumen(0)).toBe(0);
        expect(nivelDesdeVolumen(95)).toBe(5);
    });

    it("no baja de escalón por un bache: sin histéresis parpadearía", () => {
        // Justo por debajo del borde del nivel 3, viniendo del 3.
        expect(nivelDesdeVolumen(NIVELES_VOZ[3]!.desde - 2, 3)).toBe(3);
        // Si baja de verdad, sí cambia.
        expect(nivelDesdeVolumen(NIVELES_VOZ[3]!.desde - 10, 3)).toBeLessThan(3);
    });
});

describe("motor del medidor", () => {
    it("pide el micrófono SIN ganancia automática ni filtros de voz", () => {
        // Es la causa de que el medidor marcase de más: el navegador amplifica
        // el silencio hasta oír algo. Si alguien vuelve a pedir `audio: true`,
        // esto falla.
        expect(RESTRICCIONES_MICRO.autoGainControl).toBe(false);
        expect(RESTRICCIONES_MICRO.noiseSuppression).toBe(false);
        expect(RESTRICCIONES_MICRO.echoCancellation).toBe(false);
    });

    it("el silencio es 0 y un grito llega arriba", () => {
        expect(volumenDesdeDb(dbDesdeMuestras(new Float32Array(2048)))).toBe(0);
        const grito = Float32Array.from({ length: 2048 }, (_, i) => 0.6 * Math.sin(i / 3));
        expect(nivelDesdeVolumen(volumenDesdeDb(dbDesdeMuestras(grito)))).toBe(5);
    });

    it("más sensibilidad = el mismo ruido marca más alto", () => {
        const db = -40;
        expect(volumenDesdeDb(db, 5)).toBeGreaterThan(volumenDesdeDb(db, 3));
        expect(volumenDesdeDb(db, 3)).toBeGreaterThan(volumenDesdeDb(db, 1));
        // Fuera de rango no revienta: se queda en el extremo.
        expect(volumenDesdeDb(db, 99)).toBe(volumenDesdeDb(db, 5));
    });

    it("sube deprisa y baja despacio, igual a 60 que a 120 fotogramas", () => {
        const pasos = (n: number, dt: number, desde: number, hasta: number) => {
            let v = desde;
            for (let i = 0; i < n; i++) v = suavizar(v, hasta, dt);
            return v;
        };
        // Los mismos 200 ms, repartidos en más o menos fotogramas.
        expect(pasos(12, 200 / 12, 0, 100)).toBeCloseTo(pasos(24, 200 / 24, 0, 100), 5);
        const subida = pasos(12, 200 / 12, 0, 100);
        const bajada = 100 - pasos(12, 200 / 12, 100, 0);
        expect(subida).toBeGreaterThan(bajada * 2);
    });

    it("un portazo no cuenta; pasarse un rato cuenta UNA vez", () => {
        const avisa = crearContadorAvisos();
        let avisos = 0;
        const t = (pasado: boolean, ahora: number) => { if (avisa(pasado, ahora)) avisos++; };
        // Portazo de medio segundo.
        t(true, 1000); t(true, 1500); t(false, 1600);
        expect(avisos).toBe(0);
        // Jaleo sostenido: un aviso, aunque siga durando.
        t(true, 5000); t(true, 5000 + MS_PARA_AVISAR); t(true, 9000); t(true, 12000);
        expect(avisos).toBe(1);
        // Se calman lo suficiente y vuelven a pasarse: otro.
        t(false, 13000); t(false, 13000 + MS_PARA_CALMARSE);
        t(true, 20000); t(true, 20000 + MS_PARA_AVISAR);
        expect(avisos).toBe(2);
    });
});
