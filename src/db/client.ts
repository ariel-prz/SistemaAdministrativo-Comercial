import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema>;

// La conexión se crea en el primer uso, no al importar: `next build` importa las
// rutas para analizarlas y no debe exigir variables de entorno de la base.
const globalForDb = globalThis as unknown as { libsql?: Client; db?: Db };

export function getLibsql(): Client {
  if (!globalForDb.libsql) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error("Falta TURSO_DATABASE_URL. Copia .env.example a .env.local.");
    globalForDb.libsql = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  return globalForDb.libsql;
}

export function getDb(): Db {
  globalForDb.db ??= drizzle(getLibsql(), { schema });
  return globalForDb.db;
}

/** Atajo perezoso: `db.select()...` abre la conexión recién al usarse. */
export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export { schema };
