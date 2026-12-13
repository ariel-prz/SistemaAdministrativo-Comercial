CREATE TABLE `kitchen_orders` (
	`sale_id` integer PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`started_at` integer,
	`dispatched_at` integer,
	`updated_by` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "kitchen_orders_status_check" CHECK("kitchen_orders"."status" in ('recibido', 'en_preparacion', 'despachado'))
);
--> statement-breakpoint
CREATE INDEX `kitchen_orders_status_idx` ON `kitchen_orders` (`status`);