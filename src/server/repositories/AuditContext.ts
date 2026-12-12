import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Executor } from "./DrizzleRepository";

/** Quién hace la escritura en curso, tal como queda en audit_log. */
export type AuditActor = {
  userId: number | null;
  userName: string | null;
  role: string | null;
  ip: string | null;
  /** api | seed | consola */
  origin: string;
};

/** De dónde saca DrizzleUnitOfWork al actor (en la app: el alcance de la petición HTTP). */
export interface AuditActorSource {
  current(): AuditActor | null;
}

/** Mismo reloj que usan los triggers (ver scripts/gen-audit-triggers.ts). */
const NOW_MS = sql.raw("CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)");

export async function writeAuditContext(db: Executor, actor: AuditActor, reason: string | null) {
  await db.run(sql`
    INSERT INTO audit_context (id, user_id, user_name, role, ip, origin, tx_id, reason, set_at)
    VALUES (1, ${actor.userId}, ${actor.userName}, ${actor.role}, ${actor.ip}, ${actor.origin}, ${randomUUID()}, ${reason}, ${NOW_MS})
    ON CONFLICT (id) DO UPDATE SET
      user_id = excluded.user_id, user_name = excluded.user_name, role = excluded.role, ip = excluded.ip,
      origin = excluded.origin, tx_id = excluded.tx_id, reason = excluded.reason, set_at = excluded.set_at`);
}

export async function clearAuditContext(db: Executor) {
  await db.run(sql`DELETE FROM audit_context`);
}
