// Pruebas de «Entrar con el móvil» con un Authentik simulado.
// El entorno se fija ANTES del import dinámico porque env.ts lee process.env al cargar.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { FastifyInstance } from "fastify";

const ISSUER = "https://auth.test/application/o/edumind-board";
const CLIENT_ID = "cliente-board-test";

let app: FastifyInstance;
let tempDir: string;
let vaciar: () => void;

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", use: "sig", alg: "RS256" };

function idToken(claims: Record<string, unknown>) {
  const b64 = (valor: unknown) => Buffer.from(JSON.stringify(valor)).toString("base64url");
  const cuerpo = `${b64({ alg: "RS256", kid: "k1", typ: "JWT" })}.${b64(claims)}`;
  return `${cuerpo}.${sign("RSA-SHA256", Buffer.from(cuerpo), privateKey).toString("base64url")}`;
}

/** Lo que responderá el endpoint de token en cada consulta, en orden. */
let respuestasToken: Array<{ status: number; body: Record<string, unknown> }> = [];
let consultasToken = 0;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function authentikSimulado(url: string | URL | Request) {
  const u = String(url);
  if (u.endsWith("/.well-known/openid-configuration")) {
    return json({
      issuer: `${ISSUER}/`,
      authorization_endpoint: "https://auth.test/application/o/authorize/",
      token_endpoint: "https://auth.test/application/o/token/",
      userinfo_endpoint: "https://auth.test/application/o/userinfo/",
      jwks_uri: "https://auth.test/jwks/",
      device_authorization_endpoint: "https://auth.test/application/o/device/"
    });
  }
  if (u === "https://auth.test/jwks/") return json({ keys: [jwk] });
  if (u === "https://auth.test/application/o/device/") {
    return json({
      device_code: "codigo-secreto-del-dispositivo",
      user_code: "123456789",
      verification_uri: "https://auth.test/device",
      verification_uri_complete: "https://auth.test/device?code=123456789",
      expires_in: 300,
      interval: 0
    });
  }
  if (u === "https://auth.test/application/o/token/") {
    consultasToken += 1;
    const siguiente = respuestasToken.shift() ?? { status: 400, body: { error: "authorization_pending" } };
    return json(siguiente.body, siguiente.status);
  }
  if (u === "https://auth.test/application/o/userinfo/") {
    return json({ sub: "docente-sub", email: "docente@test", preferred_username: "docente", groups: [] });
  }
  return json({ error: "no simulado" }, 404);
}

function cookieDe(res: { headers: Record<string, unknown> }, nombre: string) {
  const cabecera = res.headers["set-cookie"];
  const lista = Array.isArray(cabecera) ? cabecera : [String(cabecera ?? "")];
  const cookie = lista.find((c) => c.startsWith(`${nombre}=`));
  return cookie?.split(";")[0];
}

beforeAll(async () => {
  tempDir = mkdtempSync(path.join(tmpdir(), "edumind-board-movil-"));
  process.env.DATABASE_PATH = path.join(tempDir, "test.sqlite");
  process.env.SESSION_SECRET = "s".repeat(48);
  process.env.APP_BASE_URL = "http://localhost:5173";
  process.env.AUTHENTIK_ENABLED = "true";
  process.env.AUTHENTIK_ISSUER_URL = ISSUER;
  process.env.AUTHENTIK_CLIENT_ID = CLIENT_ID;
  process.env.AUTHENTIK_CLIENT_SECRET = "secreto-test";
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL | Request) => authentikSimulado(url)));

  const { buildApp } = await import("../src/app.js");
  vaciar = (await import("../src/auth/movil.js"))._vaciarSolicitudes;
  app = await buildApp({ logger: false });
});

afterAll(async () => {
  await app.close();
  vi.unstubAllGlobals();
  rmSync(tempDir, { recursive: true, force: true });
});

beforeEach(() => {
  respuestasToken = [];
  consultasToken = 0;
  vaciar();
});

async function iniciar() {
  const res = await app.inject({ method: "POST", url: "/api/auth/movil/iniciar" });
  expect(res.statusCode).toBe(200);
  return { res, cookie: cookieDe(res, "edumind_board_movil")! };
}

describe("entrar con el móvil", () => {
  it("devuelve el enlace del QR y nunca el device_code", async () => {
    const { res, cookie } = await iniciar();
    expect(res.json()).toEqual({ enlace: "https://auth.test/device?code=123456789", codigo: "123456789", caduca_en: 300 });
    expect(res.body).not.toContain("codigo-secreto-del-dispositivo");
    expect(cookie).toBeTruthy();
  });

  it("sigue pendiente mientras el docente no aprueba", async () => {
    const { cookie } = await iniciar();
    const res = await app.inject({ method: "POST", url: "/api/auth/movil/estado", headers: { cookie } });
    expect(res.json()).toEqual({ estado: "pendiente" });
    expect(cookieDe(res, "edumind_board_session")).toBeUndefined();
  });

  it("al aprobar abre la sesión en ese navegador y solo una vez", async () => {
    const { cookie } = await iniciar();
    const ahora = Math.floor(Date.now() / 1000);
    respuestasToken.push({
      status: 200,
      body: {
        access_token: "at",
        id_token: idToken({ iss: `${ISSUER}/`, aud: CLIENT_ID, sub: "docente-sub", exp: ahora + 300, iat: ahora })
      }
    });

    const res = await app.inject({ method: "POST", url: "/api/auth/movil/estado", headers: { cookie } });
    expect(res.json()).toEqual({ estado: "aprobada" });
    const sesion = cookieDe(res, "edumind_board_session")!;
    expect(sesion).toBeTruthy();
    expect(String(res.headers["set-cookie"])).toContain("Max-Age=36000");

    const yo = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: sesion } });
    expect(yo.json().user.id).toBe("docente-sub");

    // La misma solicitud no se puede cobrar dos veces.
    const otra = await app.inject({ method: "POST", url: "/api/auth/movil/estado", headers: { cookie } });
    expect(otra.json()).toEqual({ estado: "caducada" });
  });

  it("otro navegador sin la cookie no puede cobrar la aprobación", async () => {
    await iniciar();
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/movil/estado",
      headers: { cookie: "edumind_board_movil=inventada" }
    });
    expect(res.json()).toEqual({ estado: "caducada" });
    expect(consultasToken).toBe(0);
  });

  it("rechaza un id_token firmado por otra clave", async () => {
    const { cookie } = await iniciar();
    const falso = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
    const b64 = (valor: unknown) => Buffer.from(JSON.stringify(valor)).toString("base64url");
    const cuerpo = `${b64({ alg: "RS256", kid: "k1" })}.${b64({ iss: `${ISSUER}/`, aud: CLIENT_ID, sub: "intruso", exp: 9e9 })}`;
    respuestasToken.push({
      status: 200,
      body: { access_token: "at", id_token: `${cuerpo}.${sign("RSA-SHA256", Buffer.from(cuerpo), falso).toString("base64url")}` }
    });
    const res = await app.inject({ method: "POST", url: "/api/auth/movil/estado", headers: { cookie } });
    expect(res.statusCode).toBe(401);
    expect(cookieDe(res, "edumind_board_session")).toBeUndefined();
  });

  it("informa si se rechaza o caduca en Authentik", async () => {
    let { cookie } = await iniciar();
    respuestasToken.push({ status: 400, body: { error: "access_denied" } });
    let res = await app.inject({ method: "POST", url: "/api/auth/movil/estado", headers: { cookie } });
    expect(res.json()).toEqual({ estado: "rechazada" });

    ({ cookie } = await iniciar());
    respuestasToken.push({ status: 400, body: { error: "expired_token" } });
    res = await app.inject({ method: "POST", url: "/api/auth/movil/estado", headers: { cookie } });
    expect(res.json()).toEqual({ estado: "caducada" });
  });
});
