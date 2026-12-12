CREATE TABLE `cash_sessions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`status` text DEFAULT 'abierta' NOT NULL,
	`opened_by` integer NOT NULL,
	`opened_at` integer NOT NULL,
	`opening_float_cents` integer NOT NULL,
	`closed_by` integer,
	`closed_at` integer,
	`sales_count` integer,
	`cash_sales_cents` integer,
	`card_sales_cents` integer,
	`transfer_sales_cents` integer,
	`expected_cash_cents` integer,
	`counted_cash_cents` integer,
	`difference_cents` integer,
	`note` text,
	FOREIGN KEY (`opened_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`closed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "cash_sessions_status_check" CHECK("cash_sessions"."status" in ('abierta', 'cerrada')),
	CONSTRAINT "cash_sessions_float_check" CHECK("cash_sessions"."opening_float_cents" >= 0),
	CONSTRAINT "cash_sessions_closed_check" CHECK(("cash_sessions"."status" = 'abierta' and "cash_sessions"."closed_at" is null) or ("cash_sessions"."status" = 'cerrada' and "cash_sessions"."closed_at" is not null and "cash_sessions"."counted_cash_cents" >= 0 and "cash_sessions"."difference_cents" = "cash_sessions"."counted_cash_cents" - "cash_sessions"."expected_cash_cents"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cash_sessions_one_open` ON `cash_sessions` (`status`) WHERE "cash_sessions"."status" = 'abierta';--> statement-breakpoint
CREATE INDEX `cash_sessions_opened_idx` ON `cash_sessions` (`opened_at`);--> statement-breakpoint
ALTER TABLE `sales` ADD `cash_session_id` integer REFERENCES cash_sessions(id);--> statement-breakpoint
CREATE INDEX `sales_cash_session_idx` ON `sales` (`cash_session_id`);--> statement-breakpoint
-- Triggers de auditoría: sales se recrea por la columna nueva; cash_sessions es nueva.
-- Generado con: npx tsx scripts/gen-audit-triggers.ts --recreate sales,cash_sessions
DROP TRIGGER IF EXISTS `sales_audit_insert`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `sales_audit_update`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `sales_audit_delete`;
--> statement-breakpoint
CREATE TRIGGER `sales_audit_insert` AFTER INSERT ON `sales`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'sales', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'user_id', NEW."user_id", 'customer_id', NEW."customer_id", 'cash_session_id', NEW."cash_session_id", 'status', NEW."status", 'subtotal_cents', NEW."subtotal_cents", 'discount_cents', NEW."discount_cents", 'iva_bps', NEW."iva_bps", 'iva_cents', NEW."iva_cents", 'total_cents', NEW."total_cents", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `sales_audit_update` AFTER UPDATE ON `sales`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."user_id" IS NOT NEW."user_id"
  OR OLD."customer_id" IS NOT NEW."customer_id"
  OR OLD."cash_session_id" IS NOT NEW."cash_session_id"
  OR OLD."status" IS NOT NEW."status"
  OR OLD."subtotal_cents" IS NOT NEW."subtotal_cents"
  OR OLD."discount_cents" IS NOT NEW."discount_cents"
  OR OLD."iva_bps" IS NOT NEW."iva_bps"
  OR OLD."iva_cents" IS NOT NEW."iva_cents"
  OR OLD."total_cents" IS NOT NEW."total_cents"
  OR OLD."created_at" IS NOT NEW."created_at"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'sales', NEW."id", 'UPDATE', json_object('id', OLD."id", 'user_id', OLD."user_id", 'customer_id', OLD."customer_id", 'cash_session_id', OLD."cash_session_id", 'status', OLD."status", 'subtotal_cents', OLD."subtotal_cents", 'discount_cents', OLD."discount_cents", 'iva_bps', OLD."iva_bps", 'iva_cents', OLD."iva_cents", 'total_cents', OLD."total_cents", 'created_at', OLD."created_at"), json_object('id', NEW."id", 'user_id', NEW."user_id", 'customer_id', NEW."customer_id", 'cash_session_id', NEW."cash_session_id", 'status', NEW."status", 'subtotal_cents', NEW."subtotal_cents", 'discount_cents', NEW."discount_cents", 'iva_bps', NEW."iva_bps", 'iva_cents', NEW."iva_cents", 'total_cents', NEW."total_cents", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `sales_audit_delete` AFTER DELETE ON `sales`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'sales', OLD."id", 'DELETE', json_object('id', OLD."id", 'user_id', OLD."user_id", 'customer_id', OLD."customer_id", 'cash_session_id', OLD."cash_session_id", 'status', OLD."status", 'subtotal_cents', OLD."subtotal_cents", 'discount_cents', OLD."discount_cents", 'iva_bps', OLD."iva_bps", 'iva_cents', OLD."iva_cents", 'total_cents', OLD."total_cents", 'created_at', OLD."created_at"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `cash_sessions_audit_insert`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `cash_sessions_audit_update`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `cash_sessions_audit_delete`;
--> statement-breakpoint
CREATE TRIGGER `cash_sessions_audit_insert` AFTER INSERT ON `cash_sessions`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'cash_sessions', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'status', NEW."status", 'opened_by', NEW."opened_by", 'opened_at', NEW."opened_at", 'opening_float_cents', NEW."opening_float_cents", 'closed_by', NEW."closed_by", 'closed_at', NEW."closed_at", 'sales_count', NEW."sales_count", 'cash_sales_cents', NEW."cash_sales_cents", 'card_sales_cents', NEW."card_sales_cents", 'transfer_sales_cents', NEW."transfer_sales_cents", 'expected_cash_cents', NEW."expected_cash_cents", 'counted_cash_cents', NEW."counted_cash_cents", 'difference_cents', NEW."difference_cents", 'note', NEW."note"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `cash_sessions_audit_update` AFTER UPDATE ON `cash_sessions`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."status" IS NOT NEW."status"
  OR OLD."opened_by" IS NOT NEW."opened_by"
  OR OLD."opened_at" IS NOT NEW."opened_at"
  OR OLD."opening_float_cents" IS NOT NEW."opening_float_cents"
  OR OLD."closed_by" IS NOT NEW."closed_by"
  OR OLD."closed_at" IS NOT NEW."closed_at"
  OR OLD."sales_count" IS NOT NEW."sales_count"
  OR OLD."cash_sales_cents" IS NOT NEW."cash_sales_cents"
  OR OLD."card_sales_cents" IS NOT NEW."card_sales_cents"
  OR OLD."transfer_sales_cents" IS NOT NEW."transfer_sales_cents"
  OR OLD."expected_cash_cents" IS NOT NEW."expected_cash_cents"
  OR OLD."counted_cash_cents" IS NOT NEW."counted_cash_cents"
  OR OLD."difference_cents" IS NOT NEW."difference_cents"
  OR OLD."note" IS NOT NEW."note"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'cash_sessions', NEW."id", 'UPDATE', json_object('id', OLD."id", 'status', OLD."status", 'opened_by', OLD."opened_by", 'opened_at', OLD."opened_at", 'opening_float_cents', OLD."opening_float_cents", 'closed_by', OLD."closed_by", 'closed_at', OLD."closed_at", 'sales_count', OLD."sales_count", 'cash_sales_cents', OLD."cash_sales_cents", 'card_sales_cents', OLD."card_sales_cents", 'transfer_sales_cents', OLD."transfer_sales_cents", 'expected_cash_cents', OLD."expected_cash_cents", 'counted_cash_cents', OLD."counted_cash_cents", 'difference_cents', OLD."difference_cents", 'note', OLD."note"), json_object('id', NEW."id", 'status', NEW."status", 'opened_by', NEW."opened_by", 'opened_at', NEW."opened_at", 'opening_float_cents', NEW."opening_float_cents", 'closed_by', NEW."closed_by", 'closed_at', NEW."closed_at", 'sales_count', NEW."sales_count", 'cash_sales_cents', NEW."cash_sales_cents", 'card_sales_cents', NEW."card_sales_cents", 'transfer_sales_cents', NEW."transfer_sales_cents", 'expected_cash_cents', NEW."expected_cash_cents", 'counted_cash_cents', NEW."counted_cash_cents", 'difference_cents', NEW."difference_cents", 'note', NEW."note"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `cash_sessions_audit_delete` AFTER DELETE ON `cash_sessions`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'cash_sessions', OLD."id", 'DELETE', json_object('id', OLD."id", 'status', OLD."status", 'opened_by', OLD."opened_by", 'opened_at', OLD."opened_at", 'opening_float_cents', OLD."opening_float_cents", 'closed_by', OLD."closed_by", 'closed_at', OLD."closed_at", 'sales_count', OLD."sales_count", 'cash_sales_cents', OLD."cash_sales_cents", 'card_sales_cents', OLD."card_sales_cents", 'transfer_sales_cents', OLD."transfer_sales_cents", 'expected_cash_cents', OLD."expected_cash_cents", 'counted_cash_cents', OLD."counted_cash_cents", 'difference_cents', OLD."difference_cents", 'note', OLD."note"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
-- Un turno cerrado no se edita. Un turno no se borra, salvo `db:seed --reset` (origin = 'seed').
CREATE TRIGGER `cash_sessions_closed_readonly` BEFORE UPDATE ON `cash_sessions`
WHEN OLD."status" = 'cerrada'
BEGIN
  SELECT RAISE(ABORT, 'cash_session_closed');
END;
--> statement-breakpoint
CREATE TRIGGER `cash_sessions_no_delete` BEFORE DELETE ON `cash_sessions`
WHEN NOT EXISTS (SELECT 1 FROM audit_context WHERE id = 1 AND origin = 'seed')
BEGIN
  SELECT RAISE(ABORT, 'cash_session_no_delete');
END;
