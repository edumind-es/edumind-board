/**
 * Guardias de la Fase 0 (octubre de 2026): lo que se arregló aquí se arregló
 * porque nadie lo vigilaba. Cada prueba apunta a una vuelta atrás concreta.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

function leer(ruta: string) {
    return readFileSync(fileURLToPath(new URL(ruta, import.meta.url)), "utf8");
}

const css = leer("../styles.css");

describe("los paneles no desenfocan lo que tienen debajo", () => {
    it("styles.css no usa backdrop-filter", () => {
        // Cinco paneles fijos con blur(12px) encima de un lienzo que se
        // repinta cada segundo (reloj, temporizador) o a 60 fps (medidor de
        // ruido): el navegador recalculaba el desenfoque en cada frame. En la
        // GPU integrada de una PDI es la «tosquedad» al arrastrar.
        expect(css).not.toMatch(/backdrop-filter/);
    });
});

describe("el CSS no se rompe en Chrome 99 (el panel Android del aula)", () => {
    it("cada color-mix() va precedido de un respaldo de la misma propiedad", () => {
        // color-mix() existe desde Chrome 111. Sin la línea de respaldo justo
        // antes, la declaración se descarta entera y el panel se queda sin
        // fondo ni borde. box-shadow queda fuera: sin él no se pierde nada.
        const lineas = css.split("\n");
        const sinRespaldo: string[] = [];
        lineas.forEach((linea, i) => {
            if (!linea.includes("color-mix(") || linea.includes("box-shadow")) return;
            const propiedad = (texto: string) => texto.trim().split(":")[0];
            // Reglas de una línea: `.x { color: …; border-color: var(--a); border-color: color-mix(…); }`
            if (/^\s*\./.test(linea) && linea.includes("{")) {
                const declaraciones = linea.slice(linea.indexOf("{") + 1).split(";").map((d) => d.trim()).filter(Boolean);
                const idx = declaraciones.findIndex((d) => d.includes("color-mix("));
                const previa = declaraciones[idx - 1];
                if (!previa || propiedad(previa) !== propiedad(declaraciones[idx])) sinRespaldo.push(`${i + 1}: ${linea.trim()}`);
                return;
            }
            // Declaraciones multilínea (degradados): el respaldo va en la línea
            // que abre la propiedad.
            let j = i;
            while (j > 0 && !/^\s*[a-z-]+:/.test(lineas[j])) j -= 1;
            const previa = lineas[j - 1] ?? "";
            if (!previa.includes("respaldo Chrome") || propiedad(previa) !== propiedad(lineas[j])) {
                sinRespaldo.push(`${i + 1}: ${linea.trim()}`);
            }
        });
        expect(sinRespaldo).toEqual([]);
    });
});

describe("nada pregunta con ventanas nativas del navegador", () => {
    it("no queda ningún window.prompt en el código", () => {
        // En la PDI el prompt() nativo es una caja minúscula fuera del estilo
        // de la app; el diálogo propio es promptDialog() en ui/feedback.tsx.
        const archivos = ["../App.tsx", "../components/Toolbar.tsx", "../components/MusicPanel.tsx",
            "../components/Inspector.tsx", "../components/BoardLibrary.tsx", "../components/NubePanel.tsx"];
        for (const archivo of archivos) {
            expect(leer(archivo), archivo).not.toMatch(/window\.prompt|[^a-zA-Z.]prompt\(/);
        }
    });
});

describe("las fuentes de Lámina se sirven de verdad", () => {
    it("Poppins y Bricolage Grotesque están declaradas con @font-face y se importan", () => {
        // Lámina las declaraba en --lm-body/--lm-display pero nadie las cargaba:
        // la app salía en Segoe UI o Arial según el equipo.
        const fuentes = leer("../fuentes/fuentes.css");
        expect(fuentes).toMatch(/font-family: "Poppins"/);
        expect(fuentes).toMatch(/font-family: "Bricolage Grotesque"/);
        expect(leer("../main.tsx")).toMatch(/import "\.\/fuentes\/fuentes\.css"/);
        expect(leer("../main.tsx")).toMatch(/import "\.\/vendor\/lamina-v1\.css"/);
    });
});
