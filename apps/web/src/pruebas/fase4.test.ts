/**
 * Guardias de la Fase 4 (el escritorio de verdad, octubre de 2026).
 *
 * 1. El escritorio docente es un escritorio de herramientas: ninguna app
 *    empotrada por defecto (antes cargaba tres y una salía en blanco).
 * 2. El estado vivo de las herramientas vive en el tablero, no en React.
 * 3. El shell está en castellano, gallego e inglés, y ninguna etiqueta del
 *    registro se queda sin traducir.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { boardDocumentSchema, boardElementSchema } from "@edumind-board/shared";
import { BOARD_TEMPLATES, applyTemplate } from "../lib/templates";
import { CLASSROOM_PROFILES, DEFAULT_PROFILE_ID } from "../profiles/profiles";
import { createElement } from "../lib/boardFactory";
import { WIDGETS, WIDGET_GROUPS } from "../widgets/registry";
import { IDIOMAS, TEXTOS, etiqueta, t, type Clave } from "../lib/idioma";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const leer = (ruta: string) => readFileSync(join(raiz, ruta), "utf8");

describe("escritorio docente sin apps empotradas", () => {
    const escritorio = BOARD_TEMPLATES.find((p) => p.id === "escritorio-docente")!;

    it("es la plantilla del perfil por defecto", () => {
        const perfil = CLASSROOM_PROFILES.find((p) => p.id === DEFAULT_PROFILE_ID)!;
        expect(perfil.templateId).toBe("escritorio-docente");
    });

    const modo = (el: { data: object }) => (el.data as { mode?: string }).mode;

    it("no empotra ninguna app ni web por defecto", () => {
        const empotrados = escritorio.elements.filter((el) => (el.type === "iframe" || el.type === "hub") && modo(el) === "embed");
        expect(empotrados).toEqual([]);
    });

    it("trae las herramientas de aula y las apps como tarjetas", () => {
        const tipos = escritorio.elements.map((el) => el.type);
        for (const tipo of ["timer", "semaphore", "spinner", "grupos", "gestos", "noise"]) expect(tipos).toContain(tipo);
        const tarjetas = escritorio.elements.filter((el) => el.type === "hub" || el.type === "iframe");
        expect(tarjetas.length).toBeGreaterThanOrEqual(3);
        for (const el of tarjetas) expect(modo(el)).toMatch(/^(express|launcher)$/);
    });

    it("cabe en una PDI a zoom 1 (1700 × 900 desde el margen)", () => {
        for (const el of escritorio.elements) {
            expect(el.x + el.width, `${el.type} se sale por la derecha`).toBeLessThanOrEqual(1700);
            expect(el.y + el.height, `${el.type} se sale por abajo`).toBeLessThanOrEqual(900);
        }
    });

    it("todas las plantillas siguen validando contra el esquema", () => {
        for (const plantilla of BOARD_TEMPLATES) {
            const resultado = boardDocumentSchema.safeParse(applyTemplate(plantilla));
            expect(resultado.success, `${plantilla.id}: ${JSON.stringify(resultado.error?.issues[0])}`).toBe(true);
        }
    });

    it("los favoritos del perfil Docente son herramientas de aula", () => {
        const perfil = CLASSROOM_PROFILES.find((p) => p.id === "desktop")!;
        for (const tipo of ["timer", "spinner", "grupos", "gestos"]) expect(perfil.favoriteWidgetTypes).toContain(tipo);
        expect(perfil.favoriteWidgetTypes).not.toContain("hub");
    });
});

describe("estado vivo en el tablero", () => {
    it("los avisos del medidor de ruido van en el elemento y se conservan", () => {
        const nuevo = createElement("noise");
        if (nuevo.type !== "noise") throw new Error("no es un medidor");
        expect(nuevo.data.avisos).toBe(0);
        const leido = boardElementSchema.parse({ ...nuevo, data: { ...nuevo.data, avisos: 3 } });
        if (leido.type !== "noise") throw new Error("no es un medidor");
        expect(leido.data.avisos).toBe(3);
        // Un tablero antiguo sin el campo sigue cargando.
        const { avisos: _a, ...sinAvisos } = nuevo.data;
        const antiguo = boardElementSchema.parse({ ...nuevo, data: sinAvisos });
        if (antiguo.type !== "noise") throw new Error("no es un medidor");
        expect(antiguo.data.avisos).toBe(0);
    });

    it("ningún widget de aula guarda su resultado en un useState", () => {
        expect(leer("widgets/components/NoiseWidget.tsx")).not.toMatch(/useState\(0\)|setAvisos/);
        // timer: la cuenta va por finAt; ruleta: retirados; dados: values.
        expect(leer("widgets/components/TimerWidget.tsx")).toMatch(/finAt/);
        expect(leer("widgets/components/SpinnerWidget.tsx")).toMatch(/retirados/);
        expect(leer("widgets/components/DiceWidget.tsx")).toMatch(/values/);
    });
});

describe("shell en castellano, gallego e inglés", () => {
    it("hay tres idiomas y todas las claves en los tres", () => {
        expect(IDIOMAS.map((i) => i.id)).toEqual(["es", "gl", "en"]);
        const claves = Object.keys(TEXTOS.es) as Clave[];
        for (const idioma of ["gl", "en"] as const) {
            for (const clave of claves) {
                expect(TEXTOS[idioma][clave], `${idioma}: falta ${clave}`).toBeTruthy();
                // Mismos huecos ({n}, {m}…) en cada idioma, o la interpolación se pierde.
                const huecos = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
                expect(huecos(TEXTOS[idioma][clave]), `${idioma}: huecos de ${clave}`).toEqual(huecos(TEXTOS.es[clave]));
            }
        }
    });

    it("gallego e inglés no son una copia del castellano", () => {
        const claves = Object.keys(TEXTOS.es) as Clave[];
        const iguales = (idioma: "gl" | "en") => claves.filter((c) => TEXTOS[idioma][c] === TEXTOS.es[c]).length;
        // Hay palabras compartidas (Zoom, Apps, PDI, Sala…); más de la mitad igual sería no traducir.
        expect(iguales("gl")).toBeLessThan(claves.length / 2);
        expect(iguales("en")).toBeLessThan(claves.length / 4);
    });

    it("widgets, grupos y perfiles del registro tienen etiqueta en los tres idiomas", () => {
        for (const w of WIDGETS) expect(`widget.${w.type}` in TEXTOS.es, `widget.${w.type}`).toBe(true);
        for (const g of WIDGET_GROUPS) expect(`grupo.${g.id}` in TEXTOS.es, `grupo.${g.id}`).toBe(true);
        for (const p of CLASSROOM_PROFILES) {
            expect(`perfil.${p.id}` in TEXTOS.es, `perfil.${p.id}`).toBe(true);
            expect(`perfil.${p.id}.nombre` in TEXTOS.es, `perfil.${p.id}.nombre`).toBe(true);
        }
        expect(etiqueta("widget", "spinner", "Ruleta")).toBe(t("widget.spinner"));
        expect(etiqueta("widget", "inexistente", "Por defecto")).toBe("Por defecto");
    });

    it("t() interpola y respeta el idioma pedido", () => {
        expect(t("grabar.detener", { n: 12 }, "es")).toBe("Detener grabación (12 frames)");
        expect(t("grabar.detener", { n: 12 }, "gl")).not.toMatch(/\{n\}/);
        expect(t("deshacer", undefined, "gl")).toBe("Desfacer");
        expect(t("deshacer", undefined, "en")).toBe("Undo");
    });

    it("la barra superior, el menú y los favoritos ya no llevan los textos a mano", () => {
        const app = leer("App.tsx");
        expect(app).not.toMatch(/title="(Deshacer|Rehacer|Alejar|Acercar|Biblioteca|Recentrar vista)/);
        expect(app).not.toMatch(/>\s*(Publicar|Compartir|PDI|Grabar|Sala)\s*</);
        expect(app).toMatch(/aria-label=\{t\("idioma"\)\}/);
        const aside = leer("components/Toolbar.tsx").split('<aside className="toolbar"')[1]!.split("</aside>")[0]!;
        expect(aside).not.toMatch(/"(Archivo|Web|Apps|Lienzo)"/);
        expect(leer("components/BarraFavoritos.tsx")).not.toMatch(/Añadir \$\{/);
        expect(leer("components/ui/Panel.tsx")).not.toMatch(/cerrarLabel = "Cerrar"/);
    });
});
