import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

function makeClient(): Client {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    throw new Error("Falta TURSO_DATABASE_URL. Copia .env.example a .env.local.");
  }
  return createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
}

// Reutiliza la conexión entre recargas en desarrollo.
const globalForDb = globalThis as unknown as { libsql?: Client };
export const libsql = globalForDb.libsql ?? makeClient();
if (process.env.NODE_ENV !== "production") globalForDb.libsql = libsql;

export const db = drizzle(libsql, { schema });
export type Db = typeof db;
export { schema };
