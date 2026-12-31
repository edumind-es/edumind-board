// EDUmind Board — autenticación
// Llama al propio backend de board (/api/auth/me), que gestiona
// el flujo OIDC completo contra Authentik. No depende de ninguna
// otra app EDUmind.

const apiBaseUrl =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ??
  (typeof window !== "undefined" ? window.location.origin : "");

export type AuthUser = {
  id: string | number;
  username: string;
  email: string;
  role: string;
};

export type AuthState =
  | { status: "checking" }
  | { status: "authenticated"; user: AuthUser }
  | { status: "anonymous" };

// Comprueba si el usuario tiene sesión activa en board.
// La cookie HttpOnly la gestiona el propio backend de board (OIDC con Authentik).
// Falla silenciosamente a modo anónimo si la API no responde.
// Tope de espera con AbortController y no con AbortSignal.timeout: el panel
// del aula (Android 11, Chrome 99) no lo tiene y el fallo dejaba la app
// siempre en anónimo sin llegar a preguntar al servidor.
export async function checkAuth(): Promise<AuthState> {
  const control = new AbortController();
  const tope = window.setTimeout(() => control.abort(), 5000);
  try {
    const res = await fetch(`${apiBaseUrl}/api/auth/me`, {
      credentials: "include",
      signal: control.signal
    });
    if (!res.ok) return { status: "anonymous" };
    const payload = (await res.json()) as { user: AuthUser };
    return { status: "authenticated", user: payload.user };
  } catch {
    return { status: "anonymous" };
  } finally {
    window.clearTimeout(tope);
  }
}

// Redirige al flujo OIDC propio de board (→ Authentik → vuelve aquí)
export function getLoginUrl(): string {
  const next = encodeURIComponent(`${window.location.pathname}${window.location.search}`);
  return `${apiBaseUrl}/api/auth/oidc/start?next=${next}`;
}

// --- Entrar con el móvil ----------------------------------------------
// El ordenador del aula enseña un QR y el docente lo aprueba en su móvil.
// El backend guarda el código de Authentik; aquí solo llega el enlace del QR.

export type EntradaMovil = { enlace: string; codigo: string; caduca_en: number };
export type EstadoEntradaMovil = "pendiente" | "aprobada" | "rechazada" | "caducada";

export class LimiteQrError extends Error {}

export async function iniciarEntradaMovil(): Promise<EntradaMovil> {
  const res = await fetch(`${apiBaseUrl}/api/auth/movil/iniciar`, { method: "POST", credentials: "include" });
  if (res.status === 429) throw new LimiteQrError("Se han pedido demasiados QR en la última hora");
  if (!res.ok) throw new Error("No se pudo generar el QR");
  return (await res.json()) as EntradaMovil;
}

export async function consultarEntradaMovil(): Promise<EstadoEntradaMovil> {
  const res = await fetch(`${apiBaseUrl}/api/auth/movil/estado`, { method: "POST", credentials: "include" });
  if (!res.ok) throw new Error("No se pudo comprobar la entrada");
  return ((await res.json()) as { estado: EstadoEntradaMovil }).estado;
}

// Cierra sesión en board
export function getLogoutUrl(): string {
  return `${apiBaseUrl}/api/auth/logout?next=${encodeURIComponent("/")}`;
}

const BANNER_DISMISSED_KEY = "edumind-board.auth-banner-dismissed";

export function isBannerDismissed(): boolean {
  return sessionStorage.getItem(BANNER_DISMISSED_KEY) === "1";
}

export function dismissBanner(): void {
  sessionStorage.setItem(BANNER_DISMISSED_KEY, "1");
}

/**
 * Dirección que se teclea a mano cuando no hay cámara. Sale del enlace que
 * devuelve el proveedor de identidad (sin el código), no de un dominio fijo:
 * así vale para cualquier instalación sin configurar nada.
 */
export function paginaEntradaMovil(enlace: string): string | null {
  try {
    const url = new URL(enlace);
    return `${url.host}${url.pathname.replace(/\/$/, "")}`;
  } catch {
    return null;
  }
}
