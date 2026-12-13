/**
 * Genera drizzle/0002_audit_triggers.sql a partir del esquema, para no escribir a mano
 * la lista de columnas de cada trigger.
 *
 *   npx tsx scripts/gen-audit-triggers.ts
 *
 * Si agregas columnas a una tabla auditada, no edites 0002: crea una migración nueva
 * con `drizzle-kit generate --custom` que haga DROP TRIGGER + CREATE TRIGGER, usando
 * la salida de `auditTriggersFor(tabla)`. Para eso está el modo --recreate:
 *
 *   npx tsx scripts/gen-audit-triggers.ts --recreate sales,cash_sessions,ledger_entries
 *
 * imprime DROP TRIGGER IF EXISTS + CREATE TRIGGER de esas tablas (pégalo en la migración).
 * OJO: el modo por defecto reescribe 0002 con el esquema ACTUAL; no lo uses sobre una base ya migrada.
 */
import { writeFileSync } from "node:fs";
import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";
import * as s from "../src/db/schema";

/** Tablas con dinero o control que se auditan, y cómo se arma su id de registro. */
const AUDITED: { table: SQLiteTable; recordId: (row: "NEW" | "OLD") => string }[] = [
  { table: s.products, recordId: (r) => `${r}."id"` },
  { table: s.sales, recordId: (r) => `${r}."id"` },
  { table: s.invoices, recordId: (r) => `${r}."id"` },
  { table: s.supplies, recordId: (r) => `${r}."id"` },
  { table: s.settings, recordId: (r) => `${r}."key"` },
  { table: s.users, recordId: (r) => `${r}."id"` },
  { table: s.recipes, recordId: (r) => `${r}."product_id" || ':' || ${r}."supply_id"` },
  { table: s.customers, recordId: (r) => `${r}."id"` },
  { table: s.categories, recordId: (r) => `${r}."id"` },
];

/** Auditadas en migraciones posteriores a 0002 (no entran en 0002). */
const AUDITED_LATER: typeof AUDITED = [
  // 0004_caja_contabilidad
  { table: s.cashSessions, recordId: (r) => `${r}."id"` },
  { table: s.ledgerEntries, recordId: (r) => `${r}."id"` },
  // 0006_puntos
  { table: s.loyaltyRedemptions, recordId: (r) => `${r}."id"` },
];

/** Columnas que nunca entran al rastro. */
const SECRET = new Set(["password_hash"]);
/** Columnas que cambian solas y no cuentan como cambio real. */
const NOISE = new Set(["updated_at"]);

/** Milisegundos UTC según el reloj de la base (mismo cálculo en DrizzleUnitOfWork). */
export const NOW_MS = "CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)";
/** Un contexto más viejo que esto se ignora: protege contra uno que quedó sin borrar. */
const CONTEXT_TTL_MS = 10_000;

function json(row: "NEW" | "OLD", cols: string[], extra = "") {
  return `json_object(${cols.map((c) => `'${c}', ${row}."${c}"`).join(", ")}${extra})`;
}

export function auditTriggersFor(entry: (typeof AUDITED)[number]): string[] {
  const { name, columns } = getTableConfig(entry.table);
  const cols = columns.map((c) => c.name).filter((c) => !SECRET.has(c));
  const hasSecret = columns.some((c) => SECRET.has(c.name));
  const changed = cols.filter((c) => !NOISE.has(c)).map((c) => `OLD."${c}" IS NOT NEW."${c}"`);
  if (hasSecret) changed.push(...[...SECRET].map((c) => `OLD."${c}" IS NOT NEW."${c}"`));
  const secretFlag = hasSecret
    ? `, 'password_changed', json(CASE WHEN OLD."password_hash" IS NOT NEW."password_hash" THEN 'true' ELSE 'false' END)`
    : "";

  const insert = (op: string, rid: string, oldV: string, newV: string) => `INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT '${name}', ${rid}, '${op}', ${oldV}, ${newV},
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= ${NOW_MS} - ${CONTEXT_TTL_MS};`;

  return [
    `CREATE TRIGGER \`${name}_audit_insert\` AFTER INSERT ON \`${name}\`
BEGIN
  ${insert("INSERT", entry.recordId("NEW"), "NULL", json("NEW", cols))}
END;`,
    `CREATE TRIGGER \`${name}_audit_update\` AFTER UPDATE ON \`${name}\`
WHEN ${changed.join("\n  OR ")}
BEGIN
  ${insert("UPDATE", entry.recordId("NEW"), json("OLD", cols), json("NEW", cols, secretFlag))}
END;`,
    `CREATE TRIGGER \`${name}_audit_delete\` AFTER DELETE ON \`${name}\`
BEGIN
  ${insert("DELETE", entry.recordId("OLD"), json("OLD", cols), "NULL")}
END;`,
  ];
}

/** La auditoría no se edita, no se borra y no se sobrescribe con REPLACE. */
const PROTECT = [
  `CREATE TRIGGER \`audit_log_no_update\` BEFORE UPDATE ON \`audit_log\`
BEGIN
  SELECT RAISE(ABORT, 'audit_readonly');
END;`,
  `CREATE TRIGGER \`audit_log_no_delete\` BEFORE DELETE ON \`audit_log\`
BEGIN
  SELECT RAISE(ABORT, 'audit_readonly');
END;`,
  `CREATE TRIGGER \`audit_log_no_replace\` BEFORE INSERT ON \`audit_log\`
WHEN NEW."id" IS NOT NULL AND EXISTS (SELECT 1 FROM audit_log WHERE id = NEW."id")
BEGIN
  SELECT RAISE(ABORT, 'audit_readonly');
END;`,
];

/** DROP + CREATE de los triggers de una tabla, para migraciones que cambian sus columnas. */
export function recreateAuditTriggers(tableName: string): string[] {
  const entry = [...AUDITED, ...AUDITED_LATER].find((e) => getTableConfig(e.table).name === tableName);
  if (!entry) throw new Error(`La tabla ${tableName} no está en la lista de auditadas`);
  const drops = ["insert", "update", "delete"].map((op) => `DROP TRIGGER IF EXISTS \`${tableName}_audit_${op}\`;`);
  return [...drops, ...auditTriggersFor(entry)];
}

const recreateAt = process.argv.indexOf("--recreate");
if (process.argv[1]?.endsWith("gen-audit-triggers.ts") && recreateAt > 0) {
  const tables = (process.argv[recreateAt + 1] ?? "").split(",").filter(Boolean);
  console.log(tables.flatMap(recreateAuditTriggers).join("\n--> statement-breakpoint\n"));
} else if (process.argv[1]?.endsWith("gen-audit-triggers.ts")) {
  const header = `-- Generado por scripts/gen-audit-triggers.ts. Modo tolerante: si falta el contexto,
-- la fila se guarda igual con origin = 'sin_contexto' (nunca bloquea una venta).
`;
  const statements = [...AUDITED.flatMap(auditTriggersFor), ...PROTECT];
  writeFileSync("drizzle/0002_audit_triggers.sql", header + statements.join("\n--> statement-breakpoint\n") + "\n");
  console.log(`${statements.length} triggers en drizzle/0002_audit_triggers.sql`);
}
