-- STRICT agregado a mano: Drizzle no lo genera. Rechaza tipos equivocados en la auditoría.
CREATE TABLE `audit_context` (
	`id` integer PRIMARY KEY NOT NULL,
	`user_id` integer,
	`user_name` text,
	`role` text,
	`ip` text,
	`origin` text NOT NULL,
	`tx_id` text NOT NULL,
	`reason` text,
	`set_at` integer NOT NULL,
	CONSTRAINT "audit_context_single_row" CHECK("audit_context"."id" = 1)
) STRICT;
--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entity` text NOT NULL,
	`record_id` text NOT NULL,
	`op` text NOT NULL,
	`old_value` text,
	`new_value` text,
	`at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`user_id` integer,
	`user_name` text,
	`role` text,
	`ip` text,
	`origin` text NOT NULL,
	`tx_id` text,
	`reason` text,
	CONSTRAINT "audit_log_op_check" CHECK("audit_log"."op" in ('INSERT', 'UPDATE', 'DELETE'))
) STRICT;
--> statement-breakpoint
CREATE INDEX `audit_log_entity_idx` ON `audit_log` (`entity`,`record_id`,`id`);--> statement-breakpoint
CREATE INDEX `audit_log_user_idx` ON `audit_log` (`user_id`,`at`);--> statement-breakpoint
CREATE INDEX `audit_log_at_idx` ON `audit_log` (`at`);