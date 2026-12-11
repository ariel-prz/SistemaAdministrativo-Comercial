import type { ResultSet } from "@libsql/client";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type * as schema from "@/db/schema";

/**
 * Lo que tienen en común `db` y una transacción `tx` de Drizzle.
 * Un repositorio construido con `tx` escribe dentro de esa transacción.
 */
export type Executor = BaseSQLiteDatabase<"async", ResultSet, typeof schema>;

/** Clase base de los repositorios Drizzle: guarda el ejecutor. */
export abstract class DrizzleRepository {
  constructor(protected readonly db: Executor) {}
}
