// @vitest-environment jsdom
/**
 * Ventana de acceso con el móvil.
 *
 * Se protege lo que importa en el aula: que el QR aparezca sin teclear nada,
 * que al aprobar desde el móvil se entre sola, y que un QR caducado o un
 * límite de Authentik se expliquen en pantalla en vez de quedarse colgados.
 */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("qrcode", () => ({ default: { toDataURL: vi.fn(async () => "data:image/png;base64,QR") } }));

const { EntrarDialog } = await import("./EntrarDialog");

let estados: string[] = [];
let respuestaIniciar: Response;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  estados = [];
  respuestaIniciar = json({ enlace: "https://auth.test/device?code=123456789", codigo: "123456789", caduca_en: 300 });
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/api/auth/movil/iniciar")) return respuestaIniciar;
    return json({ estado: estados.shift() ?? "pendiente" });
  }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function abrirQr() {
  const onEntrado = vi.fn();
  render(<EntrarDialog onClose={() => {}} onEntrado={onEntrado} />);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await user.click(screen.getByRole("button", { name: /con el móvil/i }));
  return onEntrado;
}

describe("EntrarDialog", () => {
  it("ofrece las dos formas de entrar", () => {
    render(<EntrarDialog onClose={() => {}} onEntrado={() => {}} />);
    expect(screen.getByRole("button", { name: /con el móvil/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /en este dispositivo/i }).getAttribute("href")).toContain("/api/auth/oidc/start");
  });

  it("enseña el QR y entra sola cuando el móvil aprueba", async () => {
    estados = ["pendiente", "aprobada"];
    const onEntrado = await abrirQr();
    expect(await screen.findByAltText(/código qr/i)).toBeTruthy();
    expect(screen.getByText(/123456789/)).toBeTruthy();
    // La dirección para teclear a mano sale del enlace, no de un dominio fijo.
    expect(screen.getByText("auth.test/device")).toBeTruthy();

    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(onEntrado).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(onEntrado).toHaveBeenCalledTimes(1);
  });

  it("si caduca lo dice y deja generar otro", async () => {
    estados = ["caducada"];
    await abrirQr();
    await screen.findByAltText(/código qr/i);
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(screen.getByRole("alert").textContent).toMatch(/caducado/i);
    expect(screen.getByRole("button", { name: /generar otro qr/i })).toBeTruthy();
  });

  it("explica el límite de QR por hora", async () => {
    respuestaIniciar = json({ error: "rate" }, 429);
    await abrirQr();
    expect((await screen.findByRole("alert")).textContent).toMatch(/demasiados qr/i);
  });
});
