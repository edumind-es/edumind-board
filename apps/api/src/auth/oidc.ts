// Integración OIDC con Authentik: metadata, JWKS, verificación de id_token
// y persistencia del usuario autenticado.
import { createHash, createPublicKey, verify } from "node:crypto";
import type { webcrypto } from "node:crypto";
import { appBaseUrl, authClientId, authClientSecret, authEnabled, authIssuer } from "../env.js";
import { db, nowIso } from "../db.js";
import { decodeBase64UrlJson, type ClaimsAuthUser } from "./session.js";

// @types/node 26 ya no exporta JsonWebKey desde node:crypto: vive en webcrypto
// y su tipo ya no admite campos extra, así que `kid` (el identificador de clave
// de un JWKS) se declara aquí.
type JsonWebKey = webcrypto.JsonWebKey & { kid?: string };

let oidcMetadataCache: { expiresAt: number; metadata: Record<string, string> } | null = null;
let oidcJwksCache: { expiresAt: number; keys: JsonWebKey[] } | null = null;

export function ensureOidcConfigured() {
  if (!authEnabled || !authIssuer || !authClientId || !authClientSecret) {
    const error = new Error("Board SSO is not configured");
    (error as Error & { statusCode?: number }).statusCode = 503;
    throw error;
  }
}

export async function fetchOidcMetadata() {
  ensureOidcConfigured();
  const now = Date.now();
  if (oidcMetadataCache && oidcMetadataCache.expiresAt > now) return oidcMetadataCache.metadata;

  const response = await fetch(`${authIssuer}/.well-known/openid-configuration`);
  if (!response.ok) {
    const error = new Error("Could not load Authentik OIDC metadata");
    (error as Error & { statusCode?: number }).statusCode = 502;
    throw error;
  }

  const metadata = await response.json() as Record<string, string>;
  const missing = ["issuer", "authorization_endpoint", "token_endpoint", "userinfo_endpoint", "jwks_uri"]
    .filter((key) => typeof metadata[key] !== "string" || !metadata[key]);
  if (missing.length > 0) {
    const error = new Error(`Authentication provider metadata missing: ${missing.join(", ")}`);
    (error as Error & { statusCode?: number }).statusCode = 502;
    throw error;
  }
  oidcMetadataCache = { expiresAt: now + 10 * 60 * 1000, metadata };
  return metadata;
}

export async function fetchOidcJwks(metadata: Record<string, string>) {
  const now = Date.now();
  if (oidcJwksCache && oidcJwksCache.expiresAt > now) return oidcJwksCache.keys;

  const response = await fetch(metadata.jwks_uri);
  if (!response.ok) {
    const error = new Error("Could not load Authentik OIDC signing keys");
    (error as Error & { statusCode?: number }).statusCode = 502;
    throw error;
  }

  const payload = await response.json() as { keys?: JsonWebKey[] };
  const keys = Array.isArray(payload.keys) ? payload.keys : [];
  if (keys.length === 0) {
    const error = new Error("Authentik OIDC JWKS did not contain signing keys");
    (error as Error & { statusCode?: number }).statusCode = 502;
    throw error;
  }
  oidcJwksCache = { expiresAt: now + 10 * 60 * 1000, keys };
  return keys;
}

export function redirectUri() {
  return `${appBaseUrl}/api/auth/oidc/callback`;
}

export function codeChallenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

/**
 * `expectedNonce` es null solo en la entrada con el móvil: el flujo de
 * dispositivo no lleva nonce y el código solo lo cobra este backend con su secreto.
 */
export async function verifyIdToken(idToken: string, metadata: Record<string, string>, expectedNonce: string | null) {
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    const error = new Error("OIDC id_token has invalid format");
    (error as Error & { statusCode?: number }).statusCode = 502;
    throw error;
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string; typ?: string }>(encodedHeader);
  if (header.alg !== "RS256") {
    const error = new Error(`Unsupported OIDC id_token alg: ${header.alg ?? "missing"}`);
    (error as Error & { statusCode?: number }).statusCode = 502;
    throw error;
  }

  const keys = await fetchOidcJwks(metadata);
  const jwk = keys.find((key) => key.kid === header.kid) ?? keys.find((key) => key.use === "sig");
  if (!jwk) {
    const error = new Error("Could not find matching OIDC signing key");
    (error as Error & { statusCode?: number }).statusCode = 502;
    throw error;
  }

  const verified = verify(
    "RSA-SHA256",
    Buffer.from(`${encodedHeader}.${encodedPayload}`),
    createPublicKey({ key: jwk, format: "jwk" }),
    Buffer.from(encodedSignature, "base64url")
  );
  if (!verified) {
    const error = new Error("OIDC id_token signature verification failed");
    (error as Error & { statusCode?: number }).statusCode = 401;
    throw error;
  }

  const claims = decodeBase64UrlJson<Record<string, unknown>>(encodedPayload);
  const now = Math.floor(Date.now() / 1000);
  const expectedIssuer = metadata.issuer ?? authIssuer;
  const audience = claims.aud;
  const audienceMatches =
    audience === authClientId ||
    (Array.isArray(audience) && audience.some((value) => value === authClientId));

  if (claims.iss !== expectedIssuer || !audienceMatches) {
    const error = new Error("OIDC id_token issuer or audience mismatch");
    (error as Error & { statusCode?: number }).statusCode = 401;
    throw error;
  }
  if (typeof claims.exp !== "number" || claims.exp <= now) {
    const error = new Error("OIDC id_token expired");
    (error as Error & { statusCode?: number }).statusCode = 401;
    throw error;
  }
  if (typeof claims.nbf === "number" && claims.nbf > now + 60) {
    const error = new Error("OIDC id_token is not valid yet");
    (error as Error & { statusCode?: number }).statusCode = 401;
    throw error;
  }
  if (expectedNonce !== null && claims.nonce !== expectedNonce) {
    const error = new Error("OIDC nonce mismatch");
    (error as Error & { statusCode?: number }).statusCode = 401;
    throw error;
  }

  return claims;
}

export function userFromClaims(claims: Record<string, unknown>): ClaimsAuthUser {
  const sub = typeof claims.sub === "string" ? claims.sub : null;
  if (!sub) {
    const error = new Error("OIDC user profile did not include sub");
    (error as Error & { statusCode?: number }).statusCode = 502;
    throw error;
  }
  const email = typeof claims.email === "string" ? claims.email : null;
  const username =
    (typeof claims.preferred_username === "string" && claims.preferred_username) ||
    (typeof claims.name === "string" && claims.name) ||
    email ||
    "EDUmind User";
  const groups = Array.isArray(claims.groups) ? claims.groups.map(String) : [];
  const role = groups.some((group) => group.toLowerCase().includes("admin")) ? "admin" : "docente";
  return { id: sub, username, email, role, groups };
}

export function persistAuthUser(user: ClaimsAuthUser) {
  const timestamp = nowIso();
  db.prepare(
    `INSERT INTO users (
       id, oidc_subject, email, username, role, groups_json, auth_provider, last_login_at, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       oidc_subject = excluded.oidc_subject,
       email = excluded.email,
       username = excluded.username,
       role = excluded.role,
       groups_json = excluded.groups_json,
       auth_provider = excluded.auth_provider,
       last_login_at = excluded.last_login_at,
       updated_at = excluded.updated_at`
  ).run(
    user.id,
    user.id,
    user.email,
    user.username,
    user.role,
    JSON.stringify(user.groups),
    "authentik",
    timestamp,
    timestamp,
    timestamp
  );
}

// --- Sesiones OIDC: el id_token vive en la base, no en la cookie ---------
//
// Solo lo usa el `id_token_hint` del logout. Guardarlo en la cookie hinchaba
// la cabecera del callback hasta hacer que nginx respondiera 502 (migracion
// v3). La cookie lleva ahora un `sid` opaco que apunta a esta fila.

/** Guarda el id_token de una sesion recien creada. */
export function guardarSesionOidc(sid: string, userId: string, idToken: string, duracionSegundos: number) {
  const creado = new Date();
  const caduca = new Date(creado.getTime() + duracionSegundos * 1000);
  db.prepare(
    `INSERT INTO oidc_sessions (sid, user_id, id_token, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(sid) DO UPDATE SET
       user_id = excluded.user_id,
       id_token = excluded.id_token,
       created_at = excluded.created_at,
       expires_at = excluded.expires_at`
  ).run(sid, userId, idToken, creado.toISOString(), caduca.toISOString());
}

/** Devuelve el id_token de una sesion viva, o null si no la hay o caduco. */
export function leerIdTokenDeSesion(sid: string | undefined): string | null {
  if (!sid) return null;
  const fila = db
    .prepare(`SELECT id_token FROM oidc_sessions WHERE sid = ? AND expires_at > ?`)
    .get(sid, nowIso()) as { id_token?: string } | undefined;
  return fila?.id_token ?? null;
}

/** Borra la sesion en el logout. Es idempotente a proposito. */
export function borrarSesionOidc(sid: string | undefined) {
  if (!sid) return;
  db.prepare(`DELETE FROM oidc_sessions WHERE sid = ?`).run(sid);
}

/**
 * Tira las filas caducadas. Se llama al crear sesion: son unas pocas filas y
 * asi la tabla no necesita ni cron ni tarea aparte.
 */
export function purgarSesionesOidcCaducadas() {
  db.prepare(`DELETE FROM oidc_sessions WHERE expires_at <= ?`).run(nowIso());
}
