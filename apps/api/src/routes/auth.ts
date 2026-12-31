// Rutas de autenticación: config, sesión, health y flujo OIDC completo.
import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { appBaseUrl, authClientId, authClientSecret, authEnabled, authScopes, sessionCookieName, webBaseUrl } from "../env.js";
import {
  authSessionFromRequest,
  buildCookie,
  clearCookie,
  parseCookies,
  publicUser,
  sanitizeNext,
  signSession,
  webRedirect
} from "../auth/session.js";
import {
  borrarSesionOidc,
  codeChallenge,
  fetchOidcJwks,
  fetchOidcMetadata,
  guardarSesionOidc,
  leerIdTokenDeSesion,
  persistAuthUser,
  purgarSesionesOidcCaducadas,
  redirectUri,
  userFromClaims,
  verifyIdToken
} from "../auth/oidc.js";
import { consultarSolicitud, iniciarSolicitud } from "../auth/movil.js";

/** Ocho dias: la cookie de sesion y su fila en `oidc_sessions` caducan juntas. */
const DURACION_SESION_SEGUNDOS = 60 * 60 * 24 * 8;
/** Entrando con el móvil el ordenador es compartido: la sesión dura una jornada. */
const DURACION_SESION_MOVIL_SEGUNDOS = 60 * 60 * 10;
const COOKIE_MOVIL = "edumind_board_movil";

/**
 * Carga el perfil, guarda el usuario y devuelve la cookie de sesión.
 * Lo comparten el login normal y la entrada con el móvil.
 */
async function abrirSesion(
  metadata: Record<string, string>,
  accessToken: string,
  idToken: string,
  idTokenClaims: Record<string, unknown>,
  duracionSegundos: number
) {
  const userInfoResponse = await fetch(metadata.userinfo_endpoint, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!userInfoResponse.ok) return null;

  const userInfoClaims = await userInfoResponse.json() as Record<string, unknown>;
  const user = userFromClaims({ ...idTokenClaims, ...userInfoClaims });
  persistAuthUser(user);

  // El id_token se queda en la base y la cookie solo lleva este `sid`. Ver
  // migracion v3: dentro de la cookie engordaba la cabecera hasta el 502.
  const sid = randomBytes(32).toString("base64url");
  purgarSesionesOidcCaducadas();
  guardarSesionOidc(sid, user.id, idToken, duracionSegundos);
  return buildCookie(sessionCookieName, signSession({ ...publicUser(user), sid }), duracionSegundos);
}

export async function authRoutes(app: FastifyInstance) {
  app.get("/api/auth/config", async () => ({
    auth_mode: authEnabled ? "authentik" : "local",
    sso_enabled: authEnabled,
    sso_provider: authEnabled ? "authentik" : null,
    sso_login_path: authEnabled ? "/api/auth/oidc/start" : null,
    app_base_url: appBaseUrl,
    web_base_url: webBaseUrl
  }));

  app.get("/api/auth/me", async (request, reply) => {
    const session = authSessionFromRequest(request);
    if (!session) return reply.code(401).send({ error: "Not authenticated" });
    return { user: publicUser(session) };
  });

  app.get("/api/auth/health", async (_request, reply) => {
    if (!authEnabled) return { ok: true, enabled: false, provider: null };
    try {
      const metadata = await fetchOidcMetadata();
      const jwks = await fetchOidcJwks(metadata);
      return {
        ok: true,
        enabled: true,
        provider: "authentik",
        issuer: metadata.issuer,
        authorization_endpoint: Boolean(metadata.authorization_endpoint),
        token_endpoint: Boolean(metadata.token_endpoint),
        userinfo_endpoint: Boolean(metadata.userinfo_endpoint),
        jwks_uri: Boolean(metadata.jwks_uri),
        end_session_endpoint: Boolean(metadata.end_session_endpoint),
        signing_keys: jwks.length
      };
    } catch (error) {
      return reply.code(503).send({
        ok: false,
        enabled: true,
        provider: "authentik",
        error: error instanceof Error ? error.message : "SSO health check failed"
      });
    }
  });

  app.get<{ Querystring: { next?: string } }>("/api/auth/oidc/start", async (request, reply) => {
    const metadata = await fetchOidcMetadata();
    const state = randomBytes(32).toString("base64url");
    const nonce = randomBytes(32).toString("base64url");
    const codeVerifier = randomBytes(64).toString("base64url");
    const nextPath = sanitizeNext(request.query.next);
    const query = new URLSearchParams({
      client_id: authClientId ?? "",
      response_type: "code",
      redirect_uri: redirectUri(),
      scope: authScopes,
      state,
      nonce,
      code_challenge: codeChallenge(codeVerifier),
      code_challenge_method: "S256"
    });

    reply.header("Set-Cookie", [
      buildCookie("edumind_board_oidc_state", state, 600),
      buildCookie("edumind_board_oidc_nonce", nonce, 600),
      buildCookie("edumind_board_oidc_verifier", codeVerifier, 600),
      buildCookie("edumind_board_oidc_next", nextPath, 600)
    ]);
    return reply.redirect(`${metadata.authorization_endpoint}?${query.toString()}`);
  });

  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>("/api/auth/oidc/callback", async (request, reply) => {
    if (request.query.error) return reply.code(401).send({ error: `Authentik denied login: ${request.query.error}` });
    const cookies = parseCookies(request);
    const expectedState = cookies.get("edumind_board_oidc_state");
    const expectedNonce = cookies.get("edumind_board_oidc_nonce");
    const codeVerifier = cookies.get("edumind_board_oidc_verifier");
    if (!request.query.code || !request.query.state || !expectedState || !expectedNonce || !codeVerifier || request.query.state !== expectedState) {
      return reply.code(400).send({ error: "Invalid SSO callback state" });
    }

    const metadata = await fetchOidcMetadata();
    const tokenResponse = await fetch(metadata.token_endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: request.query.code,
        redirect_uri: redirectUri(),
        client_id: authClientId ?? "",
        client_secret: authClientSecret ?? "",
        code_verifier: codeVerifier
      })
    });
    if (!tokenResponse.ok) return reply.code(502).send({ error: "Could not exchange OIDC authorization code" });
    const tokenPayload = await tokenResponse.json() as { access_token?: string; id_token?: string };
    if (!tokenPayload.access_token || !tokenPayload.id_token) {
      return reply.code(502).send({ error: "OIDC token response did not include required tokens" });
    }
    const idTokenClaims = await verifyIdToken(tokenPayload.id_token, metadata, expectedNonce);
    const cookieSesion = await abrirSesion(
      metadata, tokenPayload.access_token, tokenPayload.id_token, idTokenClaims, DURACION_SESION_SEGUNDOS
    );
    if (!cookieSesion) return reply.code(502).send({ error: "Could not load OIDC user profile" });

    reply.header("Set-Cookie", [
      cookieSesion,
      clearCookie("edumind_board_oidc_state"),
      clearCookie("edumind_board_oidc_nonce"),
      clearCookie("edumind_board_oidc_verifier"),
      clearCookie("edumind_board_oidc_next")
    ]);
    return reply.redirect(webRedirect(cookies.get("edumind_board_oidc_next")));
  });

  // --- Entrar con el móvil (ver auth/movil.ts) ---------------------------
  // Limitado por IP: Authentik solo admite 20 solicitudes por hora desde este servidor.
  app.post("/api/auth/movil/iniciar", { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } }, async (_request, reply) => {
    const metadata = await fetchOidcMetadata();
    const solicitud = await iniciarSolicitud(metadata);
    reply.header("Set-Cookie", buildCookie(COOKIE_MOVIL, solicitud.id, solicitud.caducaEnSegundos));
    return { enlace: solicitud.enlace, codigo: solicitud.codigo, caduca_en: solicitud.caducaEnSegundos };
  });

  app.post("/api/auth/movil/estado", async (request, reply) => {
    const metadata = await fetchOidcMetadata();
    const resultado = await consultarSolicitud(parseCookies(request).get(COOKIE_MOVIL), metadata);
    if (resultado.estado === "pendiente") return { estado: "pendiente" };
    if (resultado.estado !== "aprobada") {
      reply.header("Set-Cookie", clearCookie(COOKIE_MOVIL));
      return { estado: resultado.estado };
    }

    const idTokenClaims = await verifyIdToken(resultado.idToken, metadata, null);
    const cookieSesion = await abrirSesion(
      metadata, resultado.accessToken, resultado.idToken, idTokenClaims, DURACION_SESION_MOVIL_SEGUNDOS
    );
    if (!cookieSesion) return reply.code(502).send({ error: "Could not load OIDC user profile" });
    reply.header("Set-Cookie", [cookieSesion, clearCookie(COOKIE_MOVIL)]);
    return { estado: "aprobada" };
  });

  app.get<{ Querystring: { next?: string } }>("/api/auth/logout", async (request, reply) => {
    const session = authSessionFromRequest(request);
    const nextUrl = webRedirect(request.query.next);
    reply.header("Set-Cookie", clearCookie(sessionCookieName));

    // `session.idToken` es el respaldo para las cookies anteriores a la
    // migracion v3, que aun llevan el token dentro y siguen siendo validas.
    const idTokenHint = leerIdTokenDeSesion(session?.sid) ?? session?.idToken;
    borrarSesionOidc(session?.sid);

    if (authEnabled) {
      try {
        const metadata = await fetchOidcMetadata();
        if (metadata.end_session_endpoint) {
          const query = new URLSearchParams({
            client_id: authClientId ?? "",
            post_logout_redirect_uri: nextUrl
          });
          if (idTokenHint) query.set("id_token_hint", idTokenHint);
          return reply.redirect(`${metadata.end_session_endpoint}?${query.toString()}`);
        }
      } catch (error) {
        request.log.warn({ error }, "Could not start Authentik logout; falling back to local logout");
      }
    }

    return reply.redirect(nextUrl);
  });
}
