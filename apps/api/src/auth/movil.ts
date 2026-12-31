// «Entrar con el móvil»: flujo de código de dispositivo (RFC 8628) contra Authentik.
//
// El ordenador del aula enseña un QR; el docente lo abre en su móvil, donde ya
// tiene sesión en Authentik con su llave de acceso, y aprueba. En la pantalla
// compartida no se escribe nada: ni contraseña ni código.
//
// El `device_code` nunca sale del servidor. El navegador solo recibe un
// identificador opaco en una cookie HttpOnly, así que una solicitud aprobada
// solo la puede cobrar el navegador que la pidió. Además, cobrarla exige el
// secreto del cliente, que solo tiene este backend.
import { randomBytes } from "node:crypto";
import { authClientId, authClientSecret, authScopes } from "../env.js";

type Solicitud = {
  deviceCode: string;
  caducaEn: number;
  intervaloMs: number;
  ultimaConsulta: number;
};

export type SolicitudIniciada = {
  id: string;
  enlace: string;
  codigo: string;
  caducaEnSegundos: number;
};

export type EstadoSolicitud =
  | { estado: "pendiente" }
  | { estado: "caducada" }
  | { estado: "rechazada" }
  | { estado: "aprobada"; accessToken: string; idToken: string };

/**
 * En memoria a propósito: si el servicio se reinicia, el QR deja de valer y
 * basta con pedir otro. Con un solo docente por aula no hace falta más.
 */
const solicitudes = new Map<string, Solicitud>();
/** Tope de solicitudes vivas, para que nadie pueda llenar la memoria. */
const MAX_SOLICITUDES = 200;

function purgarCaducadas(ahora = Date.now()) {
  for (const [id, solicitud] of solicitudes) {
    if (solicitud.caducaEn <= ahora) solicitudes.delete(id);
  }
}

function errorConEstado(mensaje: string, statusCode: number) {
  const error = new Error(mensaje);
  (error as Error & { statusCode?: number }).statusCode = statusCode;
  return error;
}

export async function iniciarSolicitud(metadata: Record<string, string>): Promise<SolicitudIniciada> {
  const endpoint = metadata.device_authorization_endpoint;
  if (!endpoint) throw errorConEstado("Authentik no anuncia el flujo de dispositivo", 503);

  purgarCaducadas();
  if (solicitudes.size >= MAX_SOLICITUDES) throw errorConEstado("Demasiadas solicitudes abiertas", 429);

  const respuesta = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: authClientId ?? "", scope: authScopes })
  });
  if (!respuesta.ok) {
    // 429 = Authentik limita a 20 solicitudes por hora desde este servidor.
    throw errorConEstado("Authentik no pudo iniciar la entrada con el móvil", respuesta.status === 429 ? 429 : 502);
  }
  const datos = (await respuesta.json()) as {
    device_code?: string;
    user_code?: string;
    verification_uri_complete?: string;
    expires_in?: number;
    interval?: number;
  };
  if (!datos.device_code || !datos.user_code || !datos.verification_uri_complete || !datos.expires_in) {
    throw errorConEstado("Respuesta incompleta del flujo de dispositivo", 502);
  }

  const id = randomBytes(32).toString("base64url");
  solicitudes.set(id, {
    deviceCode: datos.device_code,
    caducaEn: Date.now() + datos.expires_in * 1000,
    intervaloMs: (datos.interval ?? 5) * 1000,
    ultimaConsulta: 0
  });
  return {
    id,
    enlace: datos.verification_uri_complete,
    codigo: datos.user_code,
    caducaEnSegundos: datos.expires_in
  };
}

export async function consultarSolicitud(
  id: string | undefined,
  metadata: Record<string, string>
): Promise<EstadoSolicitud> {
  const ahora = Date.now();
  const solicitud = id ? solicitudes.get(id) : undefined;
  if (!id || !solicitud || solicitud.caducaEn <= ahora) {
    if (id) solicitudes.delete(id);
    return { estado: "caducada" };
  }
  // Respeta el intervalo que marca Authentik aunque el navegador pregunte más a menudo.
  if (ahora - solicitud.ultimaConsulta < solicitud.intervaloMs) return { estado: "pendiente" };
  solicitud.ultimaConsulta = ahora;

  const respuesta = await fetch(metadata.token_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      device_code: solicitud.deviceCode,
      client_id: authClientId ?? "",
      client_secret: authClientSecret ?? ""
    })
  });
  const datos = (await respuesta.json().catch(() => ({}))) as {
    error?: string;
    access_token?: string;
    id_token?: string;
  };

  if (respuesta.ok && datos.access_token && datos.id_token) {
    // Un solo uso: Authentik ya ha borrado el código de su lado.
    solicitudes.delete(id);
    return { estado: "aprobada", accessToken: datos.access_token, idToken: datos.id_token };
  }
  if (datos.error === "authorization_pending") return { estado: "pendiente" };
  if (datos.error === "slow_down") {
    solicitud.intervaloMs += 5000;
    return { estado: "pendiente" };
  }
  solicitudes.delete(id);
  if (datos.error === "access_denied") return { estado: "rechazada" };
  if (datos.error === "expired_token" || datos.error === "invalid_grant") return { estado: "caducada" };
  throw errorConEstado("Authentik no pudo completar la entrada con el móvil", 502);
}

/** Solo para las pruebas. */
export function _vaciarSolicitudes() {
  solicitudes.clear();
}
