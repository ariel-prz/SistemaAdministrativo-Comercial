CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "categories_kind_check" CHECK("categories"."kind" in ('sabor', 'cono', 'copa', 'topping', 'bebida'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_name_unique` ON `categories` (`name`);--> statement-breakpoint
CREATE TABLE `counters` (
	`name` text PRIMARY KEY NOT NULL,
	`value` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `customers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`id_number` text NOT NULL,
	`name` text NOT NULL,
	`email` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customers_id_number_unique` ON `customers` (`id_number`);--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`number` integer NOT NULL,
	`sale_id` integer NOT NULL,
	`customer_id` integer NOT NULL,
	`subtotal_cents` integer NOT NULL,
	`discount_cents` integer DEFAULT 0 NOT NULL,
	`iva_bps` integer NOT NULL,
	`iva_cents` integer NOT NULL,
	`total_cents` integer NOT NULL,
	`payment_method` text NOT NULL,
	`status` text DEFAULT 'pagada' NOT NULL,
	`void_reason` text,
	`voided_at` integer,
	`voided_by` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`voided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "invoices_status_check" CHECK("invoices"."status" in ('pagada', 'anulada')),
	CONSTRAINT "invoices_void_check" CHECK(("invoices"."status" = 'pagada' and "invoices"."voided_at" is null) or ("invoices"."status" = 'anulada' and "invoices"."voided_at" is not null and "invoices"."void_reason" is not null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invoices_number_unique` ON `invoices` (`number`);--> statement-breakpoint
CREATE UNIQUE INDEX `invoices_sale_unique` ON `invoices` (`sale_id`);--> statement-breakpoint
CREATE INDEX `invoices_created_idx` ON `invoices` (`created_at`);--> statement-breakpoint
CREATE TABLE `payment_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sale_id` integer,
	`user_id` integer,
	`method` text NOT NULL,
	`status` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`tendered_cents` integer,
	`change_cents` integer,
	`reference` text,
	`card_last4` text,
	`reason` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "payment_method_check" CHECK("payment_attempts"."method" in ('efectivo', 'tarjeta', 'transferencia')),
	CONSTRAINT "payment_status_check" CHECK("payment_attempts"."status" in ('aprobado', 'rechazado')),
	CONSTRAINT "payment_approved_has_sale" CHECK(("payment_attempts"."status" = 'aprobado' and "payment_attempts"."sale_id" is not null) or ("payment_attempts"."status" = 'rechazado' and "payment_attempts"."sale_id" is null))
);
--> statement-breakpoint
CREATE INDEX `payment_attempts_sale_idx` ON `payment_attempts` (`sale_id`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`category_id` integer NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`price_cents` integer NOT NULL,
	`image_url` text,
	`layer_color` text,
	`active` integer DEFAULT true NOT NULL,
	`featured` integer DEFAULT false NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "products_price_check" CHECK("products"."price_cents" >= 0)
);
--> statement-breakpoint
CREATE INDEX `products_category_idx` ON `products` (`category_id`);--> statement-breakpoint
CREATE TABLE `promotions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`image_url` text,
	`active` integer DEFAULT true NOT NULL,
	`starts_at` integer,
	`ends_at` integer
);
--> statement-breakpoint
CREATE INDEX `promotions_active_idx` ON `promotions` (`active`);--> statement-breakpoint
CREATE TABLE `recipes` (
	`product_id` integer NOT NULL,
	`supply_id` integer NOT NULL,
	`qty` integer NOT NULL,
	PRIMARY KEY(`product_id`, `supply_id`),
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`supply_id`) REFERENCES `supplies`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "recipes_qty_check" CHECK("recipes"."qty" > 0)
);
--> statement-breakpoint
CREATE TABLE `sale_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sale_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`name_snapshot` text NOT NULL,
	`unit_price_cents` integer NOT NULL,
	`qty` integer NOT NULL,
	`line_total_cents` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_items_qty_check" CHECK("sale_items"."qty" > 0),
	CONSTRAINT "sale_items_total_check" CHECK("sale_items"."line_total_cents" = "sale_items"."unit_price_cents" * "sale_items"."qty")
);
--> statement-breakpoint
CREATE INDEX `sale_items_sale_idx` ON `sale_items` (`sale_id`);--> statement-breakpoint
CREATE TABLE `sales` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`customer_id` integer NOT NULL,
	`status` text DEFAULT 'pagada' NOT NULL,
	`subtotal_cents` integer NOT NULL,
	`discount_cents` integer DEFAULT 0 NOT NULL,
	`iva_bps` integer NOT NULL,
	`iva_cents` integer NOT NULL,
	`total_cents` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sales_status_check" CHECK("sales"."status" in ('pagada', 'anulada')),
	CONSTRAINT "sales_amounts_check" CHECK("sales"."subtotal_cents" >= 0 and "sales"."iva_cents" >= 0 and "sales"."discount_cents" >= 0 and "sales"."subtotal_cents" + "sales"."iva_cents" = "sales"."total_cents")
);
--> statement-breakpoint
CREATE INDEX `sales_created_idx` ON `sales` (`created_at`);--> statement-breakpoint
CREATE INDEX `sales_status_created_idx` ON `sales` (`status`,`created_at`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `stock_movements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`supply_id` integer NOT NULL,
	`type` text NOT NULL,
	`qty` integer NOT NULL,
	`sale_id` integer,
	`invoice_id` integer,
	`user_id` integer,
	`note` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`supply_id`) REFERENCES `supplies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "stock_movements_type_check" CHECK("stock_movements"."type" in ('ingreso', 'venta', 'anulacion', 'ajuste')),
	CONSTRAINT "stock_movements_qty_check" CHECK("stock_movements"."qty" <> 0)
);
--> statement-breakpoint
CREATE INDEX `stock_movements_supply_idx` ON `stock_movements` (`supply_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `supplies` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`unit` text NOT NULL,
	`stock_qty` integer DEFAULT 0 NOT NULL,
	`min_qty` integer DEFAULT 0 NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	CONSTRAINT "supplies_unit_check" CHECK("supplies"."unit" in ('g', 'ml', 'unidad')),
	CONSTRAINT "supplies_stock_check" CHECK("supplies"."stock_qty" >= 0),
	CONSTRAINT "supplies_min_check" CHECK("supplies"."min_qty" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `supplies_name_unique` ON `supplies` (`name`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "users_role_check" CHECK("users"."role" in ('admin', 'cajero'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);