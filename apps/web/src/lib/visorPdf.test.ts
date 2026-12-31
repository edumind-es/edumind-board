import { describe, expect, it } from "vitest";
import { VISOR_PDF, tieneVisorPdfPropio, urlParaVer } from "./visorPdf";

const PDF = "https://edumind.es/contenido/pdfs/interactivos/02-produccion/UD4/Ficha Gafos.pdf";

describe("visor de PDF para las PDI", () => {
  it("sin visor propio, un PDF de edumind.es va al visor con su ruta", () => {
    const visto = urlParaVer(PDF, false);
    expect(visto.startsWith(`${VISOR_PDF}?file=`)).toBe(true);
    const file = new URL(visto).searchParams.get("file");
    expect(file).toBe("/contenido/pdfs/interactivos/02-produccion/UD4/Ficha%20Gafos.pdf");
  });

  it("con visor propio (ordenador) no cambia nada", () => {
    expect(urlParaVer(PDF, true)).toBe(PDF);
  });

  it("no toca lo que no es un PDF de edumind.es", () => {
    expect(urlParaVer("https://edumind.es/contenido/htmls/ficha.html", false)).toBe("https://edumind.es/contenido/htmls/ficha.html");
    expect(urlParaVer("https://otro.example.com/a.pdf", false)).toBe("https://otro.example.com/a.pdf");
    expect(urlParaVer("http://edumind.es/a.pdf", false)).toBe("http://edumind.es/a.pdf");
    expect(urlParaVer("data:application/pdf;base64,", false)).toBe("data:application/pdf;base64,");
    expect(urlParaVer("no es una url", false)).toBe("no es una url");
  });

  it("acepta www y mayúsculas en la extensión", () => {
    expect(urlParaVer("https://www.edumind.es/x/A.PDF", false)).toContain(VISOR_PDF);
  });

  it("solo cuenta como visor propio un pdfViewerEnabled explícito", () => {
    expect(tieneVisorPdfPropio({ pdfViewerEnabled: true })).toBe(true);
    expect(tieneVisorPdfPropio({ pdfViewerEnabled: false })).toBe(false);
    expect(tieneVisorPdfPropio({})).toBe(false);
    expect(tieneVisorPdfPropio(undefined)).toBe(false);
  });
});
