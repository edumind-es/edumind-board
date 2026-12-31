/**
 * Guardias de la Fase 3 (motor, octubre de 2026). Cada una apunta a una
 * vuelta atrás concreta hacia «todo re-renderiza con el tablero entero».
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

function leer(ruta: string) {
    return readFileSync(fileURLToPath(new URL(ruta, import.meta.url)), "utf8");
}

describe("EditorApp no se suscribe al tablero entero", () => {
    it("App.tsx selecciona id, título, tema y zoom por separado", () => {
        const app = leer("../App.tsx");
        expect(app).not.toMatch(/useBoardStore\(\(state\) => state\.board\)/);
        expect(app).not.toMatch(/useBoardStore\(\(state\) => state\._history\)/);
        expect(app).toMatch(/state\.board\?\.id/);
        expect(app).toMatch(/<Autoguardado/);
    });

    it("el guardado vive en Autoguardado, que no pinta nada", () => {
        const auto = leer("../components/Autoguardado.tsx");
        expect(auto).toMatch(/saveBoardLocal\(board\)/);
        expect(auto).toMatch(/pushBoard\(snapshot\)/);
        expect(auto).toMatch(/return null;/);
    });

    it("el Inspector y la lista accesible solo leen lo suyo", () => {
        expect(leer("../components/Inspector.tsx")).not.toMatch(/useBoardStore\(\(s\) => s\.board\)/);
        expect(leer("../components/ListaElementosAccesible.tsx")).not.toMatch(/useBoardStore\(\(s\) => s\.board\)/);
    });
});

describe("gestos que no pasan por el store hasta soltar", () => {
    const canvas = leer("../components/BoardCanvas.tsx");
    const tinta = leer("../components/GlobalInkLayer.tsx");

    it("la rueda y el pinch mueven el Stage y confirman el viewport al final", () => {
        expect(canvas).toMatch(/aplicarViewport\(stage/);
        expect(canvas).toMatch(/confirmarViewport\(stage\)/);
        // onWheel no escribe en el store directamente
        const onWheel = canvas.slice(canvas.indexOf("const onWheel ="), canvas.indexOf("const onTouchMove ="));
        expect(onWheel).not.toMatch(/updateBoard\(/);
    });

    it("el lápiz acumula puntos en un ref y el borrador confirma al soltar", () => {
        expect(tinta).not.toMatch(/setCurrentPoints/);
        expect(tinta).toMatch(/puntosRef\.current\.push/);
        expect(tinta).toMatch(/confirmarBorrado\(\)/);
        // eraseAt no reescribe el tablero por movimiento
        const eraseAt = tinta.slice(tinta.indexOf("function eraseAt("), tinta.indexOf("function confirmarBorrado("));
        expect(eraseAt).not.toMatch(/setInkObjects\(/);
    });
});

describe("capa viva aparte", () => {
    it("timer, reloj, medidor, ruleta, dados, cronómetro y metrónomo van en su propia Layer", () => {
        const canvas = leer("../components/BoardCanvas.tsx");
        expect(canvas).toMatch(/TIPOS_VIVOS = new Set<[^>]+>\(\["timer", "clock", "noise", "spinner", "dice", "cronometro", "metronomo"\]\)/);
        expect((canvas.match(/<Layer>/g) ?? []).length).toBeGreaterThanOrEqual(3);
    });
});

describe("paneles pesados en diferido", () => {
    it("los seis paneles se cargan con perezoso()", () => {
        const app = leer("../App.tsx");
        for (const panel of ["Inspector", "ResourcePicker", "VersionHistory", "SalaPanel", "EntrarDialog", "ActivityGuide"]) {
            expect(app, panel).toMatch(new RegExp(`import\\("./components/${panel}"\\)`));
            expect(app, panel).not.toMatch(new RegExp(`^import \\{ ${panel} \\} from`, "m"));
        }
    });
});
