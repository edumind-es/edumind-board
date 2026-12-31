// Los dos ensanchamientos del esquema que hicieron falta para archivos grandes
// y para enlazar la nube del centro. Se prueban aquí porque son justo el sitio
// donde una regla de seguridad se puede aflojar sin querer.
import { describe, expect, it } from "vitest";
import {
  assertBoardEmbedsAllowed,
  boardDocumentSchema,
  boardElementSchema,
  type BoardDocument
} from "@edumind-board/shared";
import { createConnectorAnclado, createEmptyBoard } from "./boardFactory";
import { marcoEntreCajas } from "./conectores";

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  x: 0, y: 0, width: 300, height: 200,
  rotation: 0, zIndex: 1, opacity: 1, locked: false
};

function tableroCon(elemento: unknown): BoardDocument {
  return { ...createEmptyBoard(), elements: [elemento] } as BoardDocument;
}

describe("archivos guardados en el navegador", () => {
  it("acepta una URL local:<id>", () => {
    const resultado = boardElementSchema.safeParse({
      ...base, type: "file",
      data: { url: "local:abc-123", name: "ficha.pdf", mimeType: "application/pdf", kind: "pdf" }
    });
    expect(resultado.success).toBe(true);
  });

  it("sigue rechazando esquemas que no son ninguno de los previstos", () => {
    const resultado = boardElementSchema.safeParse({
      ...base, type: "file",
      data: { url: "javascript:alert(1)", name: "x.pdf", mimeType: "application/pdf", kind: "pdf" }
    });
    expect(resultado.success).toBe(false);
  });
});

describe("tarjetas-lanzador hacia dominios no listados", () => {
  it("una tarjeta puede apuntar al Nextcloud del centro", () => {
    const resultado = boardElementSchema.safeParse({
      ...base, type: "iframe",
      data: { url: "https://nube.micentro.es/s/ab12cd34", title: "Ficha", mode: "launcher" }
    });
    expect(resultado.success).toBe(true);
  });

  it("pero EMPOTRAR ese mismo dominio sigue prohibido", () => {
    const resultado = boardElementSchema.safeParse({
      ...base, type: "iframe",
      data: { url: "https://nube.micentro.es/s/ab12cd34", title: "Ficha", mode: "embed" }
    });
    expect(resultado.success).toBe(false);
  });

  it("una tarjeta tampoco vale sin https", () => {
    const resultado = boardElementSchema.safeParse({
      ...base, type: "iframe",
      data: { url: "http://nube.micentro.es/s/ab12cd34", title: "Ficha", mode: "launcher" }
    });
    expect(resultado.success).toBe(false);
  });

  it("publicar un tablero acepta la tarjeta y rechaza el marco", () => {
    const tarjeta = { ...base, type: "iframe", data: { url: "https://nube.micentro.es/s/ab", title: "F", mode: "launcher" } };
    const marco = { ...base, type: "iframe", data: { url: "https://sitio-cualquiera.example/x", title: "F", mode: "embed" } };
    expect(() => assertBoardEmbedsAllowed(tableroCon(tarjeta))).not.toThrow();
    expect(() => assertBoardEmbedsAllowed(tableroCon(marco))).toThrow();
  });
});

describe("conectores con extremos libres", () => {
  it("por defecto son la flecha horizontal de siempre", () => {
    const resultado = boardElementSchema.parse({
      ...base, type: "connector",
      data: { label: "", color: "#1a5fa8", strokeWidth: 4, style: "straight", arrowStart: false, arrowEnd: true }
    });
    expect(resultado.type).toBe("connector");
    if (resultado.type !== "connector") return;
    expect(resultado.data.desde).toEqual({ x: 0, y: 0.5 });
    expect(resultado.data.hasta).toEqual({ x: 1, y: 0.5 });
  });
});

// Fallo del 29/12/2026: la conexión rápida creaba flechas de 24 px de lado y
// el esquema exigía 40 a todos los elementos. El tablero se guardaba, pero al
// recargar no validaba y `localDb` lo descartaba ENTERO: desaparecía de la
// biblioteca. Estas pruebas atan las dos mitades (quien crea y quien valida).
describe("flechas casi horizontales o casi verticales", () => {
  const cajaFlujo = (x: number, y: number) => ({ x, y, width: 180, height: 100 });

  it.each([
    ["a la misma altura", cajaFlujo(60, 100), cajaFlujo(420, 100)],
    ["con 10 px de desnivel", cajaFlujo(60, 100), cajaFlujo(420, 110)],
    ["con 60 px de desnivel", cajaFlujo(60, 100), cajaFlujo(420, 160)],
    ["una encima de otra", cajaFlujo(60, 100), cajaFlujo(60, 400)]
  ])("la flecha creada entre dos cajas %s valida y el tablero carga", (_caso, origen, destino) => {
    const flecha = createConnectorAnclado(
      marcoEntreCajas(origen, destino),
      "22222222-2222-4222-8222-222222222222",
      "33333333-3333-4333-8333-333333333333",
      3
    );
    expect(boardElementSchema.safeParse(flecha).success).toBe(true);
    expect(boardDocumentSchema.safeParse(tableroCon(flecha)).success).toBe(true);
  });

  it("un tablero ya guardado con una flecha de 24 px de alto vuelve a cargar", () => {
    // Tal cual quedó en el IndexedDB de quien lo sufrió.
    const guardado = tableroCon({
      ...base, type: "connector", x: 246, y: 138, width: 168, height: 24,
      data: {
        label: "", color: "#1a5fa8", strokeWidth: 4, style: "straight",
        arrowStart: false, arrowEnd: true,
        desde: { x: 0, y: 0.5 }, hasta: { x: 1, y: 0.5 }
      }
    });
    const resultado = boardDocumentSchema.safeParse(guardado);
    expect(resultado.success).toBe(true);
    expect(resultado.data?.elements[0]).toMatchObject({ width: 168, height: 24 });
  });

  it("el mínimo rebajado es solo para flechas y sigue sin admitir tamaños absurdos", () => {
    const flecha = (width: number, height: number) => boardElementSchema.safeParse({
      ...base, type: "connector", width, height,
      data: { label: "", color: "#1a5fa8", strokeWidth: 4, style: "straight", arrowStart: false, arrowEnd: true }
    });
    expect(flecha(200, 0).success).toBe(false);
    expect(flecha(-24, 24).success).toBe(false);
    expect(flecha(200, 1).success).toBe(false);
    expect(flecha(5000, 24).success).toBe(false);
    // El resto de elementos conserva el mínimo de 40.
    const nota = boardElementSchema.safeParse({
      ...base, type: "note", height: 24, data: { text: "hola", color: "#fff3c4" }
    });
    expect(nota.success).toBe(false);
  });
});
