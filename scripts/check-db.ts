/**
 * Verifica que las transacciones funcionan contra la base configurada (Turso o local).
 * No deja cambios: ambas pruebas terminan en rollback.
 *
 *   npm run db:check
 */
import { config } from "dotenv";

config({ path: ".env.local" });

class Rollback extends Error {}

async function main() {
  const { db, getLibsql } = await import("../src/db/client");
  const s = await import("../src/db/schema");
  const { and, eq, gte, sql } = await import("drizzle-orm");

  const [supply] = await db.select().from(s.supplies).limit(1);
  if (!supply) throw new Error("No hay insumos. Corre primero npm run db:seed.");
  console.log(`Insumo de prueba: ${supply.name} (stock ${supply.stockQty})`);

  // 1. Descuento atómico con guarda: pedir más del stock no actualiza ninguna fila.
  const tooMuch = supply.stockQty + 1;
  const guarded = await db
    .update(s.supplies)
    .set({ stockQty: sql`${s.supplies.stockQty} - ${tooMuch}` })
    .where(and(eq(s.supplies.id, supply.id), gte(s.supplies.stockQty, tooMuch)));
  if (guarded.rowsAffected !== 0) throw new Error("La guarda de stock no funcionó");
  console.log("✓ La guarda stock_qty >= ? bloquea el sobregiro");

  // 2. Una transacción que escribe y luego falla debe deshacerse por completo.
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(s.supplies)
        .set({ stockQty: sql`${s.supplies.stockQty} - 1` })
        .where(eq(s.supplies.id, supply.id));
      await tx.update(s.counters).set({ value: sql`${s.counters.value} + 1` }).where(eq(s.counters.name, "invoice"));
      throw new Rollback();
    });
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
  const [after] = await db.select().from(s.supplies).where(eq(s.supplies.id, supply.id));
  if (after.stockQty !== supply.stockQty) throw new Error("El rollback NO restauró el stock");
  console.log("✓ Rollback de transacción restaura el stock");

  getLibsql().close();
  console.log("Base lista para ventas atómicas.");
}

main().catch((err) => {
  console.error("✗", err);
  process.exit(1);
});
