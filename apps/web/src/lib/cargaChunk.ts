// Qué hacer cuando un chunk en diferido no llega.
//
// Pasó el 27/10/2026: la PDI seguía ejecutando la versión anterior de la app
// (el service worker nuevo espera a que nadie esté en clase) y, al abrir
// Mates 3D, pidió el motor 3D por su nombre viejo. Tras el despliegue ese
// fichero ya no existía: 404 y el widget en blanco, sin más salida que
// adivinar que había que actualizar.
//
// Aquí se hace lo razonable: activar la versión que está esperando, si la
// hay, y recargar UNA vez. Si tras recargar vuelve a fallar (sin red, por
// ejemplo), el error sigue su curso y lo enseña el ErrorBoundary.

const CLAVE_ULTIMA_RECARGA = "edumind-board:recarga-chunk";
/** Entre dos recargas por el mismo motivo tiene que pasar al menos esto. */
export const VENTANA_RECARGA_MS = 60_000;

/** ¿Toca recargar, o ya se recargó hace nada y sería dar vueltas? */
export function debeRecargar(ahora: number, ultimaRecarga: number | null): boolean {
  return ultimaRecarga === null || ahora - ultimaRecarga > VENTANA_RECARGA_MS;
}

function leerUltimaRecarga(): number | null {
  try {
    const valor = Number(window.sessionStorage.getItem(CLAVE_ULTIMA_RECARGA));
    return Number.isFinite(valor) && valor > 0 ? valor : null;
  } catch {
    return null;
  }
}

function anotarRecarga(ahora: number) {
  try { window.sessionStorage.setItem(CLAVE_ULTIMA_RECARGA, String(ahora)); } catch { /* sin sessionStorage: se recarga igual */ }
}

/**
 * Si hay un service worker nuevo esperando, le pide que tome el control y
 * espera a que lo haga (con tope: si no responde, se sigue adelante).
 */
export async function activarVersionPendiente(): Promise<boolean> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return false;
  const registro = await navigator.serviceWorker.getRegistration().catch(() => undefined);
  if (!registro) return false;
  await registro.update().catch(() => { /* sin red: puede que ya haya uno esperando */ });
  const esperando = registro.waiting;
  if (!esperando) return false;
  await new Promise<void>((resolver) => {
    const tope = window.setTimeout(resolver, 3000);
    navigator.serviceWorker.addEventListener("controllerchange", () => { window.clearTimeout(tope); resolver(); }, { once: true });
    // El service worker generado por vite-plugin-pwa atiende este mensaje con self.skipWaiting().
    esperando.postMessage({ type: "SKIP_WAITING" });
  });
  return true;
}

/**
 * Activa la versión pendiente y recarga la página, una vez por minuto como
 * mucho. Devuelve false si no toca recargar (se recargó hace nada).
 */
export async function recuperarChunkPerdido(ahora: number = Date.now()): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!debeRecargar(ahora, leerUltimaRecarga())) return false;
  anotarRecarga(ahora);
  await activarVersionPendiente();
  window.location.reload();
  return true;
}

/**
 * Envuelve un `import()` dinámico: si falla, intenta recuperarse. Cuando la
 * recuperación recarga la página, la promesa se queda pendiente a propósito
 * (no hay nada que pintar: la página está a punto de irse). Si no toca
 * recargar, el error sigue su curso.
 */
export function conRecuperacion<T>(
  cargar: () => Promise<T>,
  recuperar: () => Promise<boolean> = recuperarChunkPerdido
): () => Promise<T> {
  return () => cargar().catch(async (error: unknown) => {
    const recargando = await recuperar();
    if (recargando) return new Promise<T>(() => { /* la página se recarga */ });
    throw error;
  });
}
