import { and, desc, eq, gte, isNotNull, lt, sql, type SQL } from "drizzle-orm";
import { auditLog, type AuditOp } from "@/db/schema";
import { DrizzleRepository } from "./DrizzleRepository";

export type AuditEntry = {
  id: number;
  entity: string;
  recordId: string;
  op: AuditOp;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  /** ISO 8601 UTC. */
  at: string;
  userId: number | null;
  userName: string | null;
  role: string | null;
  ip: string | null;
  origin: string;
  txId: string | null;
  reason: string | null;
};

export type AuditFilter = {
  entity?: string;
  recordId?: string;
  userId?: number;
  op?: AuditOp;
  origin?: string;
  /** Solo filas con motivo (anulaciones, ajustes). */
  withReason?: boolean;
  from?: Date;
  to?: Date;
  /** Paginación hacia atrás: filas con id menor a este. */
  beforeId?: number;
  limit?: number;
};

/** Venta pagada cuyo pago aprobado no suma su total. */
export type ReconciliationGap = { saleId: number; totalCents: number; paidCents: number };

export interface AuditRepository {
  list(filter?: AuditFilter): Promise<AuditEntry[]>;
  reconciliationGaps(): Promise<ReconciliationGap[]>;
}

function parse(value: string | null): Record<string, unknown> | null {
  if (value === null) return null;
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return { raw: value };
  }
}

export class DrizzleAuditRepository extends DrizzleRepository implements AuditRepository {
  async list(f: AuditFilter = {}) {
    const where: SQL[] = [];
    if (f.entity) where.push(eq(auditLog.entity, f.entity));
    if (f.recordId) where.push(eq(auditLog.recordId, f.recordId));
    if (f.userId !== undefined) where.push(eq(auditLog.userId, f.userId));
    if (f.op) where.push(eq(auditLog.op, f.op));
    if (f.origin) where.push(eq(auditLog.origin, f.origin));
    if (f.withReason) where.push(isNotNull(auditLog.reason));
    if (f.from) where.push(gte(auditLog.at, f.from.toISOString()));
    if (f.to) where.push(lt(auditLog.at, f.to.toISOString()));
    if (f.beforeId !== undefined) where.push(lt(auditLog.id, f.beforeId));
    const rows = await this.db
      .select()
      .from(auditLog)
      .where(where.length ? and(...where) : undefined)
      .orderBy(desc(auditLog.id))
      .limit(Math.min(f.limit ?? 100, 500));
    return rows.map((r) => ({ ...r, oldValue: parse(r.oldValue), newValue: parse(r.newValue) }));
  }

  async reconciliationGaps() {
    const rows = await this.db.all<{ sale_id: number; total_cents: number; paid_cents: number }>(sql`
      SELECT s.id AS sale_id, s.total_cents, COALESCE(SUM(p.amount_cents), 0) AS paid_cents
        FROM sales s
        LEFT JOIN payment_attempts p ON p.sale_id = s.id AND p.status = 'aprobado'
       WHERE s.status = 'pagada'
       GROUP BY s.id, s.total_cents
      HAVING s.total_cents <> COALESCE(SUM(p.amount_cents), 0)
       ORDER BY s.id DESC
       LIMIT 200`);
    return rows.map((r) => ({ saleId: r.sale_id, totalCents: r.total_cents, paidCents: r.paid_cents }));
  }
}
