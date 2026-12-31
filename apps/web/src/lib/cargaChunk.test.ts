import { describe, expect, it, vi } from "vitest";

import { conRecuperacion, debeRecargar, VENTANA_RECARGA_MS } from "./cargaChunk";

describe("recarga cuando falla un chunk", () => {
  it("la primera vez toca recargar; dentro del minuto siguiente, no", () => {
    expect(debeRecargar(1_000_000, null)).toBe(true);
    expect(debeRecargar(1_000_000, 1_000_000 - VENTANA_RECARGA_MS + 1)).toBe(false);
    expect(debeRecargar(1_000_000, 1_000_000 - VENTANA_RECARGA_MS - 1)).toBe(true);
  });

  it("si la carga va bien, no toca nada", async () => {
    const recuperar = vi.fn(async () => true);
    const cargar = conRecuperacion(async () => ({ default: "ok" }), recuperar);
    await expect(cargar()).resolves.toEqual({ default: "ok" });
    expect(recuperar).not.toHaveBeenCalled();
  });

  it("si falla y se va a recargar, la promesa se queda pendiente", async () => {
    const recuperar = vi.fn(async () => true);
    const cargar = conRecuperacion(async () => { throw new Error("404"); }, recuperar);
    const resultado = await Promise.race([cargar().then(() => "resuelta", () => "rechazada"), new Promise((r) => setTimeout(() => r("pendiente"), 20))]);
    expect(resultado).toBe("pendiente");
    expect(recuperar).toHaveBeenCalledOnce();
  });

  it("si falla y no toca recargar, el error sigue su curso", async () => {
    const cargar = conRecuperacion(async () => { throw new Error("404"); }, async () => false);
    await expect(cargar()).rejects.toThrow("404");
  });
});
