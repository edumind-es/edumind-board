/**
 * Quitar piezas de una en una en Mates 3D (octubre de 2026).
 *
 * El resto de invariantes del motor (canjes, Euler, suelo) los comprueba
 * `scripts/check-space3d.mjs` en el despliegue; esto corre en cada commit.
 */
import { describe, expect, it } from "vitest";
import { addPiece, piecesValue, removePiece, type PieceKind } from "./space3d";
import type { Mates3dPiece } from "@edumind-board/shared";

let n = 0;
const id = () => `00000000-0000-4000-8000-${String(n += 1).padStart(12, "0")}`;

function mesa(...kinds: PieceKind[]) {
  return kinds.reduce<Mates3dPiece[]>((acc, kind) => addPiece(acc, kind, id), []);
}

describe("removePiece", () => {
  it("quita solo la pieza pedida y resta justo su valor", () => {
    const piezas = mesa("unit", "unit", "rod", "flat");
    const decena = piezas.find((p) => p.kind === "rod")!;
    const resultado = removePiece(piezas, decena.id);
    expect(resultado).toHaveLength(3);
    expect(resultado.map((p) => p.id)).not.toContain(decena.id);
    expect(piecesValue(resultado)).toBe(piecesValue(piezas) - 10);
    // Las demás quedan donde estaban.
    for (const p of resultado) expect(p).toEqual(piezas.find((q) => q.id === p.id));
  });

  it("con un id que no existe devuelve el mismo array (no dispara guardados)", () => {
    const piezas = mesa("unit", "cube");
    expect(removePiece(piezas, "no-existe")).toBe(piezas);
  });

  it("no muta el array original", () => {
    const piezas = mesa("unit", "unit");
    const copia = [...piezas];
    removePiece(piezas, piezas[0]!.id);
    expect(piezas).toEqual(copia);
  });
});
