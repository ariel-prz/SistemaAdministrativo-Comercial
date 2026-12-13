/**
 * Matriz de autorización: cada método de cada ruta de /api contra anónimo,
 * cajero, admin, usuario desactivado y tokens falsificados.
 * Si agregas una ruta y no la clasificas aquí, la prueba "cobertura" falla.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { SignJWT } from "jose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { signSession } from "@/server/session";
import { actAs, ctx, getWorld, req, setupWorld, teardownWorld } from "../harness";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", async () => (await import("../harness")).nextHeadersMock);
vi.mock("@/server/container", async () => (await import("../harness")).containerMock);

type Access = "public" | "auth" | "staff" | "admin";
type Case = { route: string; method: string; access: Access; query?: string; body?: () => unknown; id?: () => number };

const ids = () => getWorld().ids;

/** Quién puede entrar. public = sin sesión; auth = cualquier sesión; staff = admin y cajero. */
const CASES: Case[] = [
  { route: "auth/login", method: "POST", access: "public" },
  { route: "auth/logout", method: "POST", access: "public" },
  { route: "auth/me", method: "GET", access: "auth" },
  { route: "categories", method: "GET", access: "public" },
  { route: "categories", method: "POST", access: "admin", body: () => ({ name: `Cat ${Math.random()}`, kind: "copa" }) },
  { route: "products", method: "GET", access: "public" },
  { route: "products", method: "POST", access: "admin", body: () => ({ categoryId: ids().category, name: "Nuevo", priceCents: 100 }) },
  { route: "products/[id]", method: "GET", access: "public", id: () => ids().product },
  { route: "products/[id]", method: "PATCH", access: "admin", id: () => ids().product, body: () => ({ name: "Cono simple" }) },
  { route: "products/[id]/price", method: "PATCH", access: "staff", id: () => ids().product, body: () => ({ priceCents: 175 }) },
  { route: "products/[id]/recipe", method: "GET", access: "admin", id: () => ids().product },
  { route: "products/[id]/recipe", method: "PUT", access: "admin", id: () => ids().product, body: () => ({ items: [{ supplyId: ids().supply, qty: 100 }] }) },
  { route: "products/[id]/media", method: "GET", access: "admin", id: () => ids().product },
  {
    route: "products/[id]/media",
    method: "POST",
    access: "admin",
    id: () => ids().product,
    body: () => ({ kind: "imagen", url: "https://x.public.blob.vercel-storage.com/productos/a.webp" }),
  },
  { route: "products/[id]/media/[mediaId]", method: "DELETE", access: "admin", id: () => ids().product },
  { route: "supplies", method: "GET", access: "staff" },
  { route: "supplies", method: "POST", access: "admin", body: () => ({ name: `Insumo ${Math.random()}`, unit: "g" }) },
  { route: "supplies/[id]", method: "GET", access: "staff", id: () => ids().supply },
  { route: "supplies/[id]", method: "PATCH", access: "admin", id: () => ids().supply, body: () => ({ minQty: 100 }) },
  { route: "supplies/[id]/entries", method: "POST", access: "admin", id: () => ids().supply, body: () => ({ qty: 10 }) },
  { route: "supplies/[id]/adjust", method: "POST", access: "admin", id: () => ids().supply, body: () => ({ delta: -1, note: "Prueba" }) },
  { route: "settings", method: "GET", access: "staff" },
  { route: "settings", method: "PUT", access: "admin", body: () => ({ ivaBps: 1500 }) },
  {
    route: "settings/business",
    method: "PUT",
    access: "admin",
    body: () => ({ name: "La Rosinelda", tagline: "", address: "Ibarra, Ecuador", ruc: "1099999999001" }),
  },
  { route: "dashboard", method: "GET", access: "admin" },
  { route: "checkout/quote", method: "POST", access: "staff", body: () => ({ items: [{ productId: ids().product, qty: 1 }] }) },
  {
    route: "checkout",
    method: "POST",
    access: "staff",
    body: () => ({ items: [{ productId: ids().product, qty: 1 }], payment: { method: "efectivo", tenderedCents: 500 } }),
  },
  { route: "invoices", method: "GET", access: "staff" },
  { route: "invoices/[id]", method: "GET", access: "staff", id: () => 999_999 },
  { route: "invoices/[id]/void", method: "POST", access: "admin", id: () => 999_999, body: () => ({ reason: "Prueba de anulación" }) },
  { route: "cash-sessions", method: "GET", access: "admin" },
  { route: "cash-sessions", method: "POST", access: "staff", body: () => ({}) },
  { route: "cash-sessions/current", method: "GET", access: "staff" },
  { route: "cash-sessions/current/close", method: "POST", access: "staff", body: () => ({ countedCashCents: 10_000 }) },
  { route: "ledger", method: "GET", access: "admin" },
  {
    route: "ledger",
    method: "POST",
    access: "admin",
    body: () => ({ kind: "ingreso_adicional", account: "banco", amountCents: 100, description: "Prueba de matriz" }),
  },
  { route: "ledger/[id]/reverse", method: "POST", access: "admin", id: () => 999_999, body: () => ({ reason: "Prueba de matriz" }) },
  { route: "kitchen", method: "GET", access: "staff" },
  // Seguimiento del QR: público a propósito; el código cifrado es la única llave.
  { route: "pedidos/[code]", method: "GET", access: "public" },
  { route: "kitchen/[id]/advance", method: "POST", access: "staff", id: () => 999_999, body: () => ({ from: "recibido" }) },
  { route: "loyalty", method: "GET", access: "admin" },
  { route: "loyalty/threshold", method: "PUT", access: "admin", body: () => ({ thresholdCents: 2000 }) },
  { route: "loyalty/redemptions", method: "POST", access: "admin", body: () => ({ customerId: 999_999 }) },
  { route: "loyalty/lookup", method: "GET", access: "staff", query: "?idNumber=1700000001" },
  { route: "audit", method: "GET", access: "admin" },
  { route: "audit/reconciliation", method: "GET", access: "admin" },
  { route: "upload", method: "POST", access: "admin" },
  // Promociones (PR 5). Mientras la ruta no exista en esta rama, sus casos se saltan.
  { route: "promotions", method: "GET", access: "public" },
  { route: "promotions", method: "GET", access: "admin", query: "?all=1" },
  { route: "promotions", method: "POST", access: "admin" },
  { route: "promotions/[id]", method: "PATCH", access: "admin", id: () => 999_999, body: () => ({ title: "X" }) },
  { route: "promotions/[id]", method: "DELETE", access: "admin", id: () => 999_999 },
];

const API_DIR = join(process.cwd(), "src", "app", "api");
const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

function routeFiles(dir = API_DIR): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return routeFiles(p);
    return name === "route.ts" ? [p] : [];
  });
}

const routeName = (file: string) => relative(API_DIR, file).split(sep).slice(0, -1).join("/");

type RouteModule = Record<string, (r: Request, x: unknown) => Promise<Response>>;
const ROUTES = import.meta.glob<RouteModule>("../../app/api/**/route.ts");
const exists = (c: Case) => `../../app/api/${c.route}/route.ts` in ROUTES;

async function call(c: Case) {
  const mod = await ROUTES[`../../app/api/${c.route}/route.ts`]();
  const path = `/api/${c.route.replace("[id]", String(c.id?.() ?? ""))}${c.query ?? ""}`;
  const noBody = c.method === "GET" || c.method === "DELETE";
  const request = c.route === "upload" ? req(c.method, path, "x", { "content-type": "text/plain" }) : req(c.method, path, noBody ? undefined : (c.body?.() ?? {}));
  return mod[c.method](request, c.id ? ctx(c.id()) : undefined);
}

beforeAll(setupWorld);
afterAll(teardownWorld);

describe("cobertura de la matriz", () => {
  it("cada método exportado de cada route.ts está clasificado", () => {
    const declared = new Set(CASES.map((c) => `${c.method} ${c.route}`));
    const found = routeFiles().flatMap((f) => {
      const src = readFileSync(f, "utf8");
      return HTTP_METHODS.filter((m) => new RegExp(`export (const|async function) ${m}\\b`).test(src)).map((m) => `${m} ${routeName(f)}`);
    });
    const missing = found.filter((k) => !declared.has(k));
    expect(missing, "Rutas sin clasificar en authz.test.ts").toEqual([]);
  });

  it("toda ruta no pública llama a requireRole", () => {
    const guarded = new Set(CASES.filter((c) => c.access !== "public").map((c) => c.route));
    const unguarded = routeFiles()
      .filter((f) => guarded.has(routeName(f)))
      .filter((f) => !readFileSync(f, "utf8").includes("requireRole("))
      .map(routeName);
    expect(unguarded).toEqual([]);
  });
});

describe.each(CASES.filter((c) => c.access !== "public" && exists(c)).map((c) => ({ ...c, query: c.query ?? "" })))("$method /api/$route$query ($access)", (c) => {
  it("sin sesión responde 401", async () => {
    await actAs("anon");
    const res = await call(c);
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("unauthenticated");
  });

  it("usuario desactivado responde 401 aunque su token sea válido", async () => {
    await actAs("inactivo");
    expect((await call(c)).status).toBe(401);
  });

  it(`cajero ${c.access === "admin" ? "recibe 403" : "pasa la autorización"}`, async () => {
    await actAs("cajero");
    const res = await call(c);
    if (c.access === "admin") {
      expect(res.status).toBe(403);
      expect((await res.json()).error.code).toBe("forbidden");
    } else {
      expect([401, 403]).not.toContain(res.status);
    }
  });

  it("admin pasa la autorización", async () => {
    await actAs("admin");
    expect([401, 403]).not.toContain((await call(c)).status);
  });
});

describe("tokens manipulados", () => {
  const adminOnly = CASES.find((c) => c.route === "dashboard")!;

  it("token firmado con otra clave: 401", async () => {
    const forged = await new SignJWT({ name: "X", role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(String(getWorld().users.admin.id))
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("otra-clave-otra-clave-otra-clave-123"));
    await actAs({ token: forged });
    expect((await call(adminOnly)).status).toBe(401);
  });

  it('token sin firma (alg "none"): 401', async () => {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const none = `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: String(getWorld().users.admin.id), role: "admin", name: "X" })}.`;
    await actAs({ token: none });
    expect((await call(adminOnly)).status).toBe(401);
  });

  it("cajero que edita su token para decir admin: 401 (firma rota)", async () => {
    const token = await signSession(getWorld().users.cajero);
    const [h, p, sig] = token.split(".");
    const payload = JSON.parse(Buffer.from(p, "base64url").toString());
    const tampered = `${h}.${Buffer.from(JSON.stringify({ ...payload, role: "admin" })).toString("base64url")}.${sig}`;
    await actAs({ token: tampered });
    expect((await call(adminOnly)).status).toBe(401);
  });

  it("token vencido: 401", async () => {
    const old = await signSession(getWorld().users.admin, Date.now() - 13 * 60 * 60 * 1000);
    await actAs({ token: old });
    expect((await call(adminOnly)).status).toBe(401);
  });

  it("el rol sale de la base, no del token: un admin degradado pierde el acceso al instante", async () => {
    const { db, users } = getWorld();
    const { users: usersTable } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    await actAs("admin");
    await db.update(usersTable).set({ role: "cajero" }).where(eq(usersTable.id, users.admin.id));
    try {
      expect((await call(adminOnly)).status).toBe(403);
    } finally {
      await db.update(usersTable).set({ role: "admin" }).where(eq(usersTable.id, users.admin.id));
    }
  });
});
