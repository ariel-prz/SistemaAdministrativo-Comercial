/**
 * Login, cookie de sesión, límite de intentos, CSRF y headers de seguridad.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { isCrossSiteWrite } from "@/server/http";
import { FixedWindowLimiter } from "@/server/rate-limit";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, verifySession } from "@/server/session";
import { actAs, PASSWORDS, req, setupWorld, teardownWorld } from "../harness";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", async () => (await import("../harness")).nextHeadersMock);
vi.mock("@/server/container", async () => (await import("../harness")).containerMock);

let ipSeq = 0;
/** Cada prueba usa su propia IP para no compartir contadores del límite. */
const freshIp = () => `10.0.0.${++ipSeq}`;

async function login(email: string, password: string, ip: string) {
  const { POST } = await import("@/app/api/auth/login/route");
  return POST(req("POST", "/api/auth/login", { email, password }, { "x-forwarded-for": ip }), undefined);
}

function setCookie(res: Response) {
  return res.headers.getSetCookie().find((c) => c.startsWith(`${SESSION_COOKIE}=`)) ?? "";
}

beforeAll(setupWorld);
afterAll(teardownWorld);

describe("login", () => {
  it("credenciales correctas: cookie httpOnly, SameSite=Lax, Path=/, vence en 12 h", async () => {
    const res = await login("admin@test.ec", PASSWORDS.admin, freshIp());
    expect(res.status).toBe(200);
    const c = setCookie(res);
    expect(c).toMatch(/HttpOnly/i);
    expect(c).toMatch(/SameSite=lax/i);
    expect(c).toMatch(/Path=\//);
    expect(c).toMatch(new RegExp(`Max-Age=${SESSION_TTL_SECONDS}`));
    const token = c.split(";")[0].split("=")[1];
    expect(await verifySession(token)).toMatchObject({ role: "admin" });
  });

  it("el token nunca viaja en el cuerpo de la respuesta", async () => {
    const res = await login("cajero@test.ec", PASSWORDS.cajero, freshIp());
    const body = await res.json();
    expect(JSON.stringify(body)).not.toMatch(/eyJ/);
    expect(body.user).not.toHaveProperty("passwordHash");
  });

  it("en producción la cookie es Secure", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      expect(setCookie(await login("admin@test.ec", PASSWORDS.admin, freshIp()))).toMatch(/Secure/i);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("correo inexistente y contraseña errónea dan el mismo error (no revela cuentas)", async () => {
    const a = await login("nadie@test.ec", "x", freshIp());
    const b = await login("admin@test.ec", "x", freshIp());
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(await a.json()).toEqual(await b.json());
    expect(setCookie(a)).toBe("");
  });

  it("usuario desactivado no inicia sesión aunque la contraseña sea correcta", async () => {
    expect((await login("ex@test.ec", PASSWORDS.cajero, freshIp())).status).toBe(401);
  });

  it("logout borra la cookie", async () => {
    const { POST } = await import("@/app/api/auth/logout/route");
    const c = setCookie(await POST(req("POST", "/api/auth/logout"), undefined));
    expect(c).toMatch(new RegExp(`^${SESSION_COOKIE}=;`));
    expect(c).toMatch(/Max-Age=0/);
  });

  it("/api/auth/me no expone el hash ni el correo", async () => {
    await actAs("cajero");
    const { GET } = await import("@/app/api/auth/me/route");
    const body = await (await GET(req("GET", "/api/auth/me"), undefined)).json();
    expect(Object.keys(body.user).sort()).toEqual(["id", "name", "role"]);
  });
});

describe("límite de intentos de login", () => {
  it("5 fallos seguidos bloquean el par correo+IP con 429, incluso con la contraseña correcta", async () => {
    const ip = freshIp();
    for (let i = 0; i < 5; i++) expect((await login("admin@test.ec", "mala", ip)).status).toBe(401);
    const blocked = await login("admin@test.ec", PASSWORDS.admin, ip);
    expect(blocked.status).toBe(429);
    const body = await blocked.json();
    expect(body.error.code).toBe("too_many_attempts");
    expect(body.error.details.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("el bloqueo no afecta a otra IP ni a otro correo", async () => {
    const ip = freshIp();
    for (let i = 0; i < 5; i++) await login("admin@test.ec", "mala", ip);
    expect((await login("admin@test.ec", PASSWORDS.admin, freshIp())).status).toBe(200);
    expect((await login("cajero@test.ec", PASSWORDS.cajero, ip)).status).toBe(200);
  });

  it("un login correcto reinicia el contador", async () => {
    const ip = freshIp();
    for (let i = 0; i < 4; i++) await login("admin@test.ec", "mala", ip);
    expect((await login("admin@test.ec", PASSWORDS.admin, ip)).status).toBe(200);
    for (let i = 0; i < 4; i++) expect((await login("admin@test.ec", "mala", ip)).status).toBe(401);
  });

  it("mayúsculas o espacios en el correo no esquivan el límite", async () => {
    const ip = freshIp();
    for (const e of ["admin@test.ec", "ADMIN@test.ec", "Admin@Test.ec", "admin@TEST.EC", "aDmin@test.ec"]) await login(e, "mala", ip);
    expect((await login("admin@test.ec", PASSWORDS.admin, ip)).status).toBe(429);
  });

  it("la ventana vence y se puede reintentar", () => {
    let now = 0;
    const l = new FixedWindowLimiter(2, 1000, () => now);
    l.hit("k");
    l.hit("k");
    expect(() => l.assertAllowed("k")).toThrow(/Demasiados intentos/);
    now = 1000;
    expect(() => l.assertAllowed("k")).not.toThrow();
  });
});

describe("CSRF por Origin", () => {
  const post = (headers: Record<string, string>) => req("POST", "/api/checkout", {}, { host: "localhost", ...headers });

  it.each([
    ["otro sitio", { origin: "https://evil.example" }],
    ["subdominio parecido", { origin: "http://localhost.evil.example" }],
    ['Origin "null" (iframe sandbox)', { origin: "null" }],
    ["sec-fetch-site cross-site", { "sec-fetch-site": "cross-site" }],
  ])("rechaza escritura desde %s", (_n, h) => {
    expect(isCrossSiteWrite(post(h))).toBe(true);
  });

  it.each([
    ["mismo origen", { origin: "http://localhost" }],
    ["sin Origin (curl, pruebas)", {}],
    ["mismo origen detrás del proxy de Vercel", { origin: "https://tienda.example", "x-forwarded-host": "tienda.example" }],
  ])("permite %s", (_n, h) => {
    expect(isCrossSiteWrite(post(h))).toBe(false);
  });

  it("GET nunca se bloquea", () => {
    expect(isCrossSiteWrite(req("GET", "/api/products", undefined, { origin: "https://evil.example" }))).toBe(false);
  });

  it("la ruta real responde 403 bad_origin y no cambia el IVA", async () => {
    await actAs("admin");
    const { GET, PUT } = await import("@/app/api/settings/route");
    const res = await PUT(req("PUT", "/api/settings", { ivaBps: 0 }, { origin: "https://evil.example" }), undefined);
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("bad_origin");
    expect((await (await GET(req("GET", "/api/settings"), undefined)).json()).ivaBps).toBe(1500);
  });
});

describe("headers de seguridad (next.config.ts)", () => {
  async function headersFor(path: string) {
    const { default: config } = await import("../../../next.config");
    const rules = await config.headers!();
    const out = new Map<string, string>();
    for (const r of rules) {
      const prefix = r.source.replace("/:path*", "");
      if (path === prefix || path.startsWith(`${prefix}/`) || prefix === "") for (const h of r.headers) out.set(h.key, h.value);
    }
    return out;
  }

  it("todas las páginas traen CSP, anti-iframe, nosniff, HSTS y Referrer-Policy", async () => {
    const h = await headersFor("/admin");
    const csp = h.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("https://*.public.blob.vercel-storage.com");
    expect(csp).not.toMatch(/script-src[^;]*\*/);
    expect(h.get("X-Frame-Options")).toBe("DENY");
    expect(h.get("X-Content-Type-Options")).toBe("nosniff");
    expect(h.get("Strict-Transport-Security")).toMatch(/max-age=\d{8,}/);
    expect(h.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(h.get("Permissions-Policy")).toContain("camera=()");
  });

  it("la API no se guarda en cachés compartidas", async () => {
    expect((await headersFor("/api/invoices")).get("Cache-Control")).toBe("no-store");
  });

  it("no anuncia el framework (X-Powered-By apagado)", async () => {
    const { default: config } = await import("../../../next.config");
    expect(config.poweredByHeader).toBe(false);
  });
});
