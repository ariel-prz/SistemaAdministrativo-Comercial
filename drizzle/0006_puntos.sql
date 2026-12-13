CREATE TABLE `loyalty_redemptions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`customer_id` integer NOT NULL,
	`redeemed_by` integer NOT NULL,
	`threshold_cents` integer NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`redeemed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "loyalty_redemptions_threshold_check" CHECK("loyalty_redemptions"."threshold_cents" > 0)
);
--> statement-breakpoint
CREATE INDEX `loyalty_redemptions_customer_idx` ON `loyalty_redemptions` (`customer_id`);
--> statement-breakpoint
DROP TRIGGER IF EXISTS `loyalty_redemptions_audit_insert`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `loyalty_redemptions_audit_update`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `loyalty_redemptions_audit_delete`;
--> statement-breakpoint
CREATE TRIGGER `loyalty_redemptions_audit_insert` AFTER INSERT ON `loyalty_redemptions`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'loyalty_redemptions', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'customer_id', NEW."customer_id", 'redeemed_by', NEW."redeemed_by", 'threshold_cents', NEW."threshold_cents", 'note', NEW."note", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `loyalty_redemptions_audit_update` AFTER UPDATE ON `loyalty_redemptions`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."customer_id" IS NOT NEW."customer_id"
  OR OLD."redeemed_by" IS NOT NEW."redeemed_by"
  OR OLD."threshold_cents" IS NOT NEW."threshold_cents"
  OR OLD."note" IS NOT NEW."note"
  OR OLD."created_at" IS NOT NEW."created_at"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'loyalty_redemptions', NEW."id", 'UPDATE', json_object('id', OLD."id", 'customer_id', OLD."customer_id", 'redeemed_by', OLD."redeemed_by", 'threshold_cents', OLD."threshold_cents", 'note', OLD."note", 'created_at', OLD."created_at"), json_object('id', NEW."id", 'customer_id', NEW."customer_id", 'redeemed_by', NEW."redeemed_by", 'threshold_cents', NEW."threshold_cents", 'note', NEW."note", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `loyalty_redemptions_audit_delete` AFTER DELETE ON `loyalty_redemptions`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'loyalty_redemptions', OLD."id", 'DELETE', json_object('id', OLD."id", 'customer_id', OLD."customer_id", 'redeemed_by', OLD."redeemed_by", 'threshold_cents', OLD."threshold_cents", 'note', OLD."note", 'created_at', OLD."created_at"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
