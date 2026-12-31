/**
 * Guardias de la Fase 2 (sistema de diseño ejecutable, octubre de 2026).
 * La auditoría de julio «unificó» el diseño remapeando el :root y nada impidió
 * que los componentes siguieran con sus colores a mano; estas pruebas sí.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = fileURLToPath(new URL("..", import.meta.url));
function leer(ruta: string) {
    return readFileSync(join(raiz, ruta), "utf8");
}
function* fuentes(dir: string): Generator<string> {
    for (const n of readdirSync(dir)) {
        const p = join(dir, n);
        if (statSync(p).isDirectory()) yield* fuentes(p);
        else if (/\.(tsx?|ts)$/.test(n) && !/\.test\.tsx?$/.test(n)) yield p;
    }
}

describe("colores: tokens, no literales", () => {
    it("los literales hex del código no vuelven a crecer", () => {
        // 415 antes de la Fase 2; los que quedan son colores propios de cada
        // widget (fracciones, base 10, pictos…). Si sube, alguien ha vuelto a
        // escribir un color a mano en vez de usar lib/tokens.ts.
        let total = 0;
        for (const f of fuentes(raiz)) {
            if (f.endsWith("lib/tokens.ts") || f.includes("/vendor/")) continue;
            total += (readFileSync(f, "utf8").match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).length;
        }
        expect(total).toBeLessThanOrEqual(275);
    });

    it("los ocho colores más repetidos ya no aparecen como literal en los widgets", () => {
        const prohibidos = /#(fffaf0|22302f|172b2a|2a7a6d|c45d3e|d7e0e7|d94b3d)\b/i;
        const culpables: string[] = [];
        for (const f of fuentes(join(raiz, "widgets"))) {
            if (prohibidos.test(readFileSync(f, "utf8"))) culpables.push(f.replace(raiz, ""));
        }
        expect(culpables).toEqual([]);
    });
});

describe("iconos: solo Lucide", () => {
    it("perfiles, plantillas y apps llevan un icono, no un emoji", () => {
        for (const archivo of ["profiles/profiles.ts", "lib/templates.ts", "lib/hubApps.ts"]) {
            const s = leer(archivo);
            expect(s, archivo).not.toMatch(/^\s*emoji:/m);
            expect(s, archivo).toMatch(/icono: [A-Z]\w+,/);
        }
    });

    it("ningún glifo tipográfico hace de icono en el chrome", () => {
        // ↩ ↪ ✕ ↗ ■ ▶ ▣ ♪ eran botones; en la PDI con Chrome viejo salían como
        // cajas y, además, no casaban con los iconos Lucide de al lado.
        for (const archivo of ["App.tsx", "components/Toolbar.tsx", "components/Inspector.tsx", "components/BoardLibrary.tsx",
            "components/BoardCanvas.tsx", "components/MusicPanel.tsx", "widgets/components/NoiseWidget.tsx"]) {
            expect(leer(archivo), archivo).not.toMatch(/[↩↪✕↗■▶▣♪]/);
        }
    });
});

describe("paneles: una sola cabecera", () => {
    it("los ocho paneles pasan por components/ui/Panel.tsx", () => {
        for (const archivo of ["AppsPanel", "BreathPanel", "NubePanel", "MusicPanel", "ResourcePicker", "SalaPanel", "VersionHistory", "ActivityGuide"]) {
            expect(leer(`components/${archivo}.tsx`), archivo).toMatch(/<Panel\b/);
        }
    });

    it("no queda CSS de cabeceras por panel ni un segundo modal", () => {
        const css = leer("styles.css");
        expect(css).not.toMatch(/\.(apps|breath|music|nube|resource-picker|sala-panel|activity-guide)-header\b/);
        expect(css).not.toMatch(/\.entrar-fondo\b/);
        expect(leer("components/EntrarDialog.tsx")).toMatch(/confirm-backdrop/);
    });
});

describe("barra lateral: ocho entradas de 56 px", () => {
    it("la barra no recupera los botones que se fueron a paletas", () => {
        const aside = leer("components/Toolbar.tsx").split('<aside className="toolbar"')[1].split("</aside>")[0];
        // 1 perfil + 3 grupos (en un map) + Archivo + Web + Apps + Lienzo
        expect(aside).not.toMatch(/Selector|Soltar|Limpiar|>PDI<|Respirar|Música|YouTube|Recursos|Nube/);
        expect(leer("styles.css")).toMatch(/\.toolbar button \{[^}]*min-height: 56px/);
    });
});

describe("un solo conmutador de aspecto", () => {
    it("la barra superior no tiene botón de modo noche aparte", () => {
        const app = leer("App.tsx");
        expect(app).not.toMatch(/Alternar modo noche/);
        expect(app).toMatch(/<option value="noche">/);
    });
});
