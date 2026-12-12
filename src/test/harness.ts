/**
 * Arnés para probar los route handlers de /api tal como corren en producción:
 * contenedor real (servicios + Drizzle) sobre una base libSQL temporal con la
 * migración real. Solo se reemplazan dos bordes de Next: cookies() y el contenedor global.
 *
 * Uso en un archivo de prueba:
 *   vi.mock("server-only", () => ({}));
 *   vi.mock("next/headers", async () => (await import("@/test/harness")).nextHeadersMock);
 *   vi.mock("@/server/container", async () => (await import("@/test/harness")).containerMock);
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient, type Client } from "@libsql/client";
import bcrypt from "bcryptjs";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { vi } from "vitest";
import * as s from "@/db/schema";
import type { Role } from "@/db/schema";
import type { Container } from "@/server/container";
import { SESSION_COOKIE, signSession, type SessionUser } from "@/server/session";

export const PASSWORDS = { admin: "Admin-Prueba-123", cajero: "Cajero-Prueba-123" } as const;

type World = {
  dir: string;
  client: Client;
  db: ReturnType<typeof drizzle<typeof s>>;
  app: Container;
  users: Record<Role | "inactivo", SessionUser & { email: string }>;
  ids: { category: number; product: number; hidden: number; supply: number };
};

let world: World | undefined;
let currentToken: string | undefined;

export function getWorld(): World {
  if (!world) throw new Error("Llama a setupWorld() en beforeAll");
  return world;
}

/** Simula next/headers: solo la cookie de sesión que fijó la prueba. */
export const nextHeadersMock = {
  cookies: async () => ({
    get: (name: string) => (name === SESSION_COOKIE && currentToken ? { name, value: currentToken } : undefined),
  }),
  headers: async () => new Headers(),
};

/** Simula @/server/container: devuelve el contenedor de la base temporal. */
export const containerMock = {
  getContainer: () => getWorld().app,
  buildContainer: (...args: unknown[]) => {
    throw new Error(`buildContainer no se usa en pruebas de rutas (${args.length})`);
  },
};

export async function setupWorld(): Promise<World> {
  const dir = mkdtempSync(join(tmpdir(), "rosinelda-sec-"));
  const url = `file:${join(dir, "test.db")}`;
  process.env.TURSO_DATABASE_URL = url;
  const client = createClient({ url });
  const db = drizzle(client, { schema: s });
  await migrate(db, { migrationsFolder: "drizzle" });

  const { buildContainer } = await vi.importActual<typeof import("@/server/container")>("@/server/container");
  const app = buildContainer(db);

  // Costo 4: suficiente para probar, rápido para la suite.
  const hash = (p: string) => bcrypt.hashSync(p, 4);
  await db.insert(s.settings).values({ key: "iva_bps", value: "1500" });
  await db.insert(s.customers).values({ idNumber: "9999999999", name: "Consumidor final" });
  const [admin] = await db
    .insert(s.users)
    .values({ name: "Ana Admin", email: "admin@test.ec", passwordHash: hash(PASSWORDS.admin), role: "admin" })
    .returning();
  const [cajero] = await db
    .insert(s.users)
    .values({ name: "Carlos Cajero", email: "cajero@test.ec", passwordHash: hash(PASSWORDS.cajero), role: "cajero" })
    .returning();
  const [inactivo] = await db
    .insert(s.users)
    .values({ name: "Ex Cajero", email: "ex@test.ec", passwordHash: hash(PASSWORDS.cajero), role: "cajero", active: false })
    .returning();
  const [cat] = await db.insert(s.categories).values({ name: "Conos", kind: "cono" }).returning();
  const [supply] = await db.insert(s.supplies).values({ name: "Helado de mora", unit: "g", stockQty: 100_000, minQty: 100 }).returning();
  const product = await app.catalog.create({ categoryId: cat.id, name: "Cono simple", priceCents: 150 });
  const hidden = await app.catalog.create({ categoryId: cat.id, name: "Sabor secreto", priceCents: 999, active: false });
  await app.catalog.setRecipe(product.id, [{ supplyId: supply.id, qty: 100 }]);
  // Sin caja abierta no se vende: las pruebas arrancan con un turno abierto.
  await app.cash.open({ userId: admin.id });

  const asUser = (u: typeof admin) => ({ id: u.id, name: u.name, role: u.role, email: u.email });
  world = {
    dir,
    client,
    db,
    app,
    users: { admin: asUser(admin), cajero: asUser(cajero), inactivo: asUser(inactivo) },
    ids: { category: cat.id, product: product.id, hidden: hidden.id, supply: supply.id },
  };
  return world;
}

export function teardownWorld() {
  world?.client.close();
  if (world) rmSync(world.dir, { recursive: true, force: true });
  world = undefined;
  currentToken = undefined;
}

/** Fija la sesión de las próximas llamadas: un rol, un token crudo o nada. */
export async function actAs(who: Role | "inactivo" | "anon" | { token: string }) {
  if (who === "anon") currentToken = undefined;
  else if (typeof who === "object") currentToken = who.token;
  else currentToken = await signSession(getWorld().users[who]);
}

/** Construye un Request como lo recibiría el route handler. */
export function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const init: RequestInit = { method, headers: { ...headers } };
  if (body !== undefined) {
    init.body = typeof body === "string" ? body : JSON.stringify(body);
    (init.headers as Record<string, string>)["content-type"] ??= "application/json";
  }
  return new Request(`http://localhost${path}`, init);
}

/** Contexto de rutas dinámicas: { params: Promise<{ id }> }. */
export const ctx = (id: string | number) => ({ params: Promise.resolve({ id: String(id) }) });
