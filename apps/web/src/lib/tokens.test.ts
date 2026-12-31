/**
 * tokens.ts tiene que decir lo mismo que lamina-v1.css. Si Lámina cambia un
 * color y nadie toca tokens.ts, los widgets (Konva, que no lee CSS) se quedan
 * con la paleta vieja y vuelven a convivir dos sistemas visuales.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LAMINA, LAMINA_CSS } from "./tokens";

const css = readFileSync(fileURLToPath(new URL("../vendor/lamina-v1.css", import.meta.url)), "utf8");
// Solo el bloque :root (el tema noche redefine los mismos nombres)
const root = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));

function valorCss(nombre: string) {
    const m = root.match(new RegExp(`${nombre}:\\s*(#[0-9a-fA-F]{6})`));
    return m?.[1].toLowerCase();
}

describe("tokens de Lámina en JS", () => {
    it.each(Object.keys(LAMINA) as Array<keyof typeof LAMINA>)("%s coincide con lamina-v1.css", (clave) => {
        expect(LAMINA[clave].toLowerCase()).toBe(valorCss(LAMINA_CSS[clave]));
    });
});
