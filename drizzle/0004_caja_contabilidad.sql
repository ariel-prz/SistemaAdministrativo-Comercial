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
	`drawer_movements_cents` integer,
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
CREATE TABLE `ledger_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`account` text NOT NULL,
	`kind` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`description` text NOT NULL,
	`occurred_at` integer NOT NULL,
	`cash_session_id` integer,
	`group_id` text,
	`reverses_id` integer,
	`user_id` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`cash_session_id`) REFERENCES `cash_sessions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reverses_id`) REFERENCES `ledger_entries`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ledger_account_check" CHECK("ledger_entries"."account" in ('efectivo', 'banco')),
	CONSTRAINT "ledger_kind_check" CHECK("ledger_entries"."kind" in ('saldo_inicial', 'ventas', 'diferencia_caja', 'pago_proveedor', 'impuesto', 'ingreso_adicional', 'transferencia', 'correccion')),
	CONSTRAINT "ledger_amount_check" CHECK("ledger_entries"."amount_cents" <> 0),
	CONSTRAINT "ledger_reversal_check" CHECK(("ledger_entries"."kind" = 'correccion') = ("ledger_entries"."reverses_id" is not null))
);
--> statement-breakpoint
CREATE INDEX `ledger_account_occurred_idx` ON `ledger_entries` (`account`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `ledger_occurred_idx` ON `ledger_entries` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `ledger_session_idx` ON `ledger_entries` (`cash_session_id`);--> statement-breakpoint
CREATE INDEX `ledger_group_idx` ON `ledger_entries` (`group_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `ledger_reverses_unique` ON `ledger_entries` (`reverses_id`);--> statement-breakpoint
ALTER TABLE `sales` ADD `cash_session_id` integer REFERENCES cash_sessions(id);--> statement-breakpoint
CREATE INDEX `sales_cash_session_idx` ON `sales` (`cash_session_id`);--> statement-breakpoint
-- Triggers de auditoría: sales se recrea por la columna nueva; cash_sessions y ledger_entries son nuevas.
-- Generado con: npx tsx scripts/gen-audit-triggers.ts --recreate sales,cash_sessions,ledger_entries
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
  SELECT 'cash_sessions', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'status', NEW."status", 'opened_by', NEW."opened_by", 'opened_at', NEW."opened_at", 'opening_float_cents', NEW."opening_float_cents", 'closed_by', NEW."closed_by", 'closed_at', NEW."closed_at", 'sales_count', NEW."sales_count", 'cash_sales_cents', NEW."cash_sales_cents", 'card_sales_cents', NEW."card_sales_cents", 'transfer_sales_cents', NEW."transfer_sales_cents", 'drawer_movements_cents', NEW."drawer_movements_cents", 'expected_cash_cents', NEW."expected_cash_cents", 'counted_cash_cents', NEW."counted_cash_cents", 'difference_cents', NEW."difference_cents", 'note', NEW."note"),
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
  OR OLD."drawer_movements_cents" IS NOT NEW."drawer_movements_cents"
  OR OLD."expected_cash_cents" IS NOT NEW."expected_cash_cents"
  OR OLD."counted_cash_cents" IS NOT NEW."counted_cash_cents"
  OR OLD."difference_cents" IS NOT NEW."difference_cents"
  OR OLD."note" IS NOT NEW."note"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'cash_sessions', NEW."id", 'UPDATE', json_object('id', OLD."id", 'status', OLD."status", 'opened_by', OLD."opened_by", 'opened_at', OLD."opened_at", 'opening_float_cents', OLD."opening_float_cents", 'closed_by', OLD."closed_by", 'closed_at', OLD."closed_at", 'sales_count', OLD."sales_count", 'cash_sales_cents', OLD."cash_sales_cents", 'card_sales_cents', OLD."card_sales_cents", 'transfer_sales_cents', OLD."transfer_sales_cents", 'drawer_movements_cents', OLD."drawer_movements_cents", 'expected_cash_cents', OLD."expected_cash_cents", 'counted_cash_cents', OLD."counted_cash_cents", 'difference_cents', OLD."difference_cents", 'note', OLD."note"), json_object('id', NEW."id", 'status', NEW."status", 'opened_by', NEW."opened_by", 'opened_at', NEW."opened_at", 'opening_float_cents', NEW."opening_float_cents", 'closed_by', NEW."closed_by", 'closed_at', NEW."closed_at", 'sales_count', NEW."sales_count", 'cash_sales_cents', NEW."cash_sales_cents", 'card_sales_cents', NEW."card_sales_cents", 'transfer_sales_cents', NEW."transfer_sales_cents", 'drawer_movements_cents', NEW."drawer_movements_cents", 'expected_cash_cents', NEW."expected_cash_cents", 'counted_cash_cents', NEW."counted_cash_cents", 'difference_cents', NEW."difference_cents", 'note', NEW."note"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `cash_sessions_audit_delete` AFTER DELETE ON `cash_sessions`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'cash_sessions', OLD."id", 'DELETE', json_object('id', OLD."id", 'status', OLD."status", 'opened_by', OLD."opened_by", 'opened_at', OLD."opened_at", 'opening_float_cents', OLD."opening_float_cents", 'closed_by', OLD."closed_by", 'closed_at', OLD."closed_at", 'sales_count', OLD."sales_count", 'cash_sales_cents', OLD."cash_sales_cents", 'card_sales_cents', OLD."card_sales_cents", 'transfer_sales_cents', OLD."transfer_sales_cents", 'drawer_movements_cents', OLD."drawer_movements_cents", 'expected_cash_cents', OLD."expected_cash_cents", 'counted_cash_cents', OLD."counted_cash_cents", 'difference_cents', OLD."difference_cents", 'note', OLD."note"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `ledger_entries_audit_insert`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `ledger_entries_audit_update`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `ledger_entries_audit_delete`;
--> statement-breakpoint
CREATE TRIGGER `ledger_entries_audit_insert` AFTER INSERT ON `ledger_entries`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'ledger_entries', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'account', NEW."account", 'kind', NEW."kind", 'amount_cents', NEW."amount_cents", 'description', NEW."description", 'occurred_at', NEW."occurred_at", 'cash_session_id', NEW."cash_session_id", 'group_id', NEW."group_id", 'reverses_id', NEW."reverses_id", 'user_id', NEW."user_id", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `ledger_entries_audit_update` AFTER UPDATE ON `ledger_entries`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."account" IS NOT NEW."account"
  OR OLD."kind" IS NOT NEW."kind"
  OR OLD."amount_cents" IS NOT NEW."amount_cents"
  OR OLD."description" IS NOT NEW."description"
  OR OLD."occurred_at" IS NOT NEW."occurred_at"
  OR OLD."cash_session_id" IS NOT NEW."cash_session_id"
  OR OLD."group_id" IS NOT NEW."group_id"
  OR OLD."reverses_id" IS NOT NEW."reverses_id"
  OR OLD."user_id" IS NOT NEW."user_id"
  OR OLD."created_at" IS NOT NEW."created_at"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'ledger_entries', NEW."id", 'UPDATE', json_object('id', OLD."id", 'account', OLD."account", 'kind', OLD."kind", 'amount_cents', OLD."amount_cents", 'description', OLD."description", 'occurred_at', OLD."occurred_at", 'cash_session_id', OLD."cash_session_id", 'group_id', OLD."group_id", 'reverses_id', OLD."reverses_id", 'user_id', OLD."user_id", 'created_at', OLD."created_at"), json_object('id', NEW."id", 'account', NEW."account", 'kind', NEW."kind", 'amount_cents', NEW."amount_cents", 'description', NEW."description", 'occurred_at', NEW."occurred_at", 'cash_session_id', NEW."cash_session_id", 'group_id', NEW."group_id", 'reverses_id', NEW."reverses_id", 'user_id', NEW."user_id", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `ledger_entries_audit_delete` AFTER DELETE ON `ledger_entries`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'ledger_entries', OLD."id", 'DELETE', json_object('id', OLD."id", 'account', OLD."account", 'kind', OLD."kind", 'amount_cents', OLD."amount_cents", 'description', OLD."description", 'occurred_at', OLD."occurred_at", 'cash_session_id', OLD."cash_session_id", 'group_id', OLD."group_id", 'reverses_id', OLD."reverses_id", 'user_id', OLD."user_id", 'created_at', OLD."created_at"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
-- Un turno cerrado no se edita. Turnos y movimientos no se borran, salvo `db:seed --reset` (origin = 'seed').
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
--> statement-breakpoint
-- El libro es de solo agregar: un error se corrige con una fila de corrección.
CREATE TRIGGER `ledger_entries_no_update` BEFORE UPDATE ON `ledger_entries`
BEGIN
  SELECT RAISE(ABORT, 'ledger_readonly');
END;
--> statement-breakpoint
CREATE TRIGGER `ledger_entries_no_delete` BEFORE DELETE ON `ledger_entries`
WHEN NOT EXISTS (SELECT 1 FROM audit_context WHERE id = 1 AND origin = 'seed')
BEGIN
  SELECT RAISE(ABORT, 'ledger_readonly');
END;
