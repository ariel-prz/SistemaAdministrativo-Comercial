-- Generado por scripts/gen-audit-triggers.ts. Modo tolerante: si falta el contexto,
-- la fila se guarda igual con origin = 'sin_contexto' (nunca bloquea una venta).
CREATE TRIGGER `products_audit_insert` AFTER INSERT ON `products`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'products', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'category_id', NEW."category_id", 'name', NEW."name", 'description', NEW."description", 'price_cents', NEW."price_cents", 'image_url', NEW."image_url", 'layer_color', NEW."layer_color", 'active', NEW."active", 'featured', NEW."featured", 'updated_at', NEW."updated_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `products_audit_update` AFTER UPDATE ON `products`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."category_id" IS NOT NEW."category_id"
  OR OLD."name" IS NOT NEW."name"
  OR OLD."description" IS NOT NEW."description"
  OR OLD."price_cents" IS NOT NEW."price_cents"
  OR OLD."image_url" IS NOT NEW."image_url"
  OR OLD."layer_color" IS NOT NEW."layer_color"
  OR OLD."active" IS NOT NEW."active"
  OR OLD."featured" IS NOT NEW."featured"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'products', NEW."id", 'UPDATE', json_object('id', OLD."id", 'category_id', OLD."category_id", 'name', OLD."name", 'description', OLD."description", 'price_cents', OLD."price_cents", 'image_url', OLD."image_url", 'layer_color', OLD."layer_color", 'active', OLD."active", 'featured', OLD."featured", 'updated_at', OLD."updated_at"), json_object('id', NEW."id", 'category_id', NEW."category_id", 'name', NEW."name", 'description', NEW."description", 'price_cents', NEW."price_cents", 'image_url', NEW."image_url", 'layer_color', NEW."layer_color", 'active', NEW."active", 'featured', NEW."featured", 'updated_at', NEW."updated_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `products_audit_delete` AFTER DELETE ON `products`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'products', OLD."id", 'DELETE', json_object('id', OLD."id", 'category_id', OLD."category_id", 'name', OLD."name", 'description', OLD."description", 'price_cents', OLD."price_cents", 'image_url', OLD."image_url", 'layer_color', OLD."layer_color", 'active', OLD."active", 'featured', OLD."featured", 'updated_at', OLD."updated_at"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `sales_audit_insert` AFTER INSERT ON `sales`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'sales', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'user_id', NEW."user_id", 'customer_id', NEW."customer_id", 'status', NEW."status", 'subtotal_cents', NEW."subtotal_cents", 'discount_cents', NEW."discount_cents", 'iva_bps', NEW."iva_bps", 'iva_cents', NEW."iva_cents", 'total_cents', NEW."total_cents", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `sales_audit_update` AFTER UPDATE ON `sales`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."user_id" IS NOT NEW."user_id"
  OR OLD."customer_id" IS NOT NEW."customer_id"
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
  SELECT 'sales', NEW."id", 'UPDATE', json_object('id', OLD."id", 'user_id', OLD."user_id", 'customer_id', OLD."customer_id", 'status', OLD."status", 'subtotal_cents', OLD."subtotal_cents", 'discount_cents', OLD."discount_cents", 'iva_bps', OLD."iva_bps", 'iva_cents', OLD."iva_cents", 'total_cents', OLD."total_cents", 'created_at', OLD."created_at"), json_object('id', NEW."id", 'user_id', NEW."user_id", 'customer_id', NEW."customer_id", 'status', NEW."status", 'subtotal_cents', NEW."subtotal_cents", 'discount_cents', NEW."discount_cents", 'iva_bps', NEW."iva_bps", 'iva_cents', NEW."iva_cents", 'total_cents', NEW."total_cents", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `sales_audit_delete` AFTER DELETE ON `sales`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'sales', OLD."id", 'DELETE', json_object('id', OLD."id", 'user_id', OLD."user_id", 'customer_id', OLD."customer_id", 'status', OLD."status", 'subtotal_cents', OLD."subtotal_cents", 'discount_cents', OLD."discount_cents", 'iva_bps', OLD."iva_bps", 'iva_cents', OLD."iva_cents", 'total_cents', OLD."total_cents", 'created_at', OLD."created_at"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `invoices_audit_insert` AFTER INSERT ON `invoices`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'invoices', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'number', NEW."number", 'sale_id', NEW."sale_id", 'customer_id', NEW."customer_id", 'subtotal_cents', NEW."subtotal_cents", 'discount_cents', NEW."discount_cents", 'iva_bps', NEW."iva_bps", 'iva_cents', NEW."iva_cents", 'total_cents', NEW."total_cents", 'payment_method', NEW."payment_method", 'status', NEW."status", 'void_reason', NEW."void_reason", 'voided_at', NEW."voided_at", 'voided_by', NEW."voided_by", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `invoices_audit_update` AFTER UPDATE ON `invoices`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."number" IS NOT NEW."number"
  OR OLD."sale_id" IS NOT NEW."sale_id"
  OR OLD."customer_id" IS NOT NEW."customer_id"
  OR OLD."subtotal_cents" IS NOT NEW."subtotal_cents"
  OR OLD."discount_cents" IS NOT NEW."discount_cents"
  OR OLD."iva_bps" IS NOT NEW."iva_bps"
  OR OLD."iva_cents" IS NOT NEW."iva_cents"
  OR OLD."total_cents" IS NOT NEW."total_cents"
  OR OLD."payment_method" IS NOT NEW."payment_method"
  OR OLD."status" IS NOT NEW."status"
  OR OLD."void_reason" IS NOT NEW."void_reason"
  OR OLD."voided_at" IS NOT NEW."voided_at"
  OR OLD."voided_by" IS NOT NEW."voided_by"
  OR OLD."created_at" IS NOT NEW."created_at"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'invoices', NEW."id", 'UPDATE', json_object('id', OLD."id", 'number', OLD."number", 'sale_id', OLD."sale_id", 'customer_id', OLD."customer_id", 'subtotal_cents', OLD."subtotal_cents", 'discount_cents', OLD."discount_cents", 'iva_bps', OLD."iva_bps", 'iva_cents', OLD."iva_cents", 'total_cents', OLD."total_cents", 'payment_method', OLD."payment_method", 'status', OLD."status", 'void_reason', OLD."void_reason", 'voided_at', OLD."voided_at", 'voided_by', OLD."voided_by", 'created_at', OLD."created_at"), json_object('id', NEW."id", 'number', NEW."number", 'sale_id', NEW."sale_id", 'customer_id', NEW."customer_id", 'subtotal_cents', NEW."subtotal_cents", 'discount_cents', NEW."discount_cents", 'iva_bps', NEW."iva_bps", 'iva_cents', NEW."iva_cents", 'total_cents', NEW."total_cents", 'payment_method', NEW."payment_method", 'status', NEW."status", 'void_reason', NEW."void_reason", 'voided_at', NEW."voided_at", 'voided_by', NEW."voided_by", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `invoices_audit_delete` AFTER DELETE ON `invoices`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'invoices', OLD."id", 'DELETE', json_object('id', OLD."id", 'number', OLD."number", 'sale_id', OLD."sale_id", 'customer_id', OLD."customer_id", 'subtotal_cents', OLD."subtotal_cents", 'discount_cents', OLD."discount_cents", 'iva_bps', OLD."iva_bps", 'iva_cents', OLD."iva_cents", 'total_cents', OLD."total_cents", 'payment_method', OLD."payment_method", 'status', OLD."status", 'void_reason', OLD."void_reason", 'voided_at', OLD."voided_at", 'voided_by', OLD."voided_by", 'created_at', OLD."created_at"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `supplies_audit_insert` AFTER INSERT ON `supplies`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'supplies', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'name', NEW."name", 'unit', NEW."unit", 'stock_qty', NEW."stock_qty", 'min_qty', NEW."min_qty", 'active', NEW."active"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `supplies_audit_update` AFTER UPDATE ON `supplies`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."name" IS NOT NEW."name"
  OR OLD."unit" IS NOT NEW."unit"
  OR OLD."stock_qty" IS NOT NEW."stock_qty"
  OR OLD."min_qty" IS NOT NEW."min_qty"
  OR OLD."active" IS NOT NEW."active"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'supplies', NEW."id", 'UPDATE', json_object('id', OLD."id", 'name', OLD."name", 'unit', OLD."unit", 'stock_qty', OLD."stock_qty", 'min_qty', OLD."min_qty", 'active', OLD."active"), json_object('id', NEW."id", 'name', NEW."name", 'unit', NEW."unit", 'stock_qty', NEW."stock_qty", 'min_qty', NEW."min_qty", 'active', NEW."active"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `supplies_audit_delete` AFTER DELETE ON `supplies`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'supplies', OLD."id", 'DELETE', json_object('id', OLD."id", 'name', OLD."name", 'unit', OLD."unit", 'stock_qty', OLD."stock_qty", 'min_qty', OLD."min_qty", 'active', OLD."active"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `settings_audit_insert` AFTER INSERT ON `settings`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'settings', NEW."key", 'INSERT', NULL, json_object('key', NEW."key", 'value', NEW."value"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `settings_audit_update` AFTER UPDATE ON `settings`
WHEN OLD."key" IS NOT NEW."key"
  OR OLD."value" IS NOT NEW."value"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'settings', NEW."key", 'UPDATE', json_object('key', OLD."key", 'value', OLD."value"), json_object('key', NEW."key", 'value', NEW."value"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `settings_audit_delete` AFTER DELETE ON `settings`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'settings', OLD."key", 'DELETE', json_object('key', OLD."key", 'value', OLD."value"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `users_audit_insert` AFTER INSERT ON `users`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'users', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'name', NEW."name", 'email', NEW."email", 'role', NEW."role", 'active', NEW."active", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `users_audit_update` AFTER UPDATE ON `users`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."name" IS NOT NEW."name"
  OR OLD."email" IS NOT NEW."email"
  OR OLD."role" IS NOT NEW."role"
  OR OLD."active" IS NOT NEW."active"
  OR OLD."created_at" IS NOT NEW."created_at"
  OR OLD."password_hash" IS NOT NEW."password_hash"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'users', NEW."id", 'UPDATE', json_object('id', OLD."id", 'name', OLD."name", 'email', OLD."email", 'role', OLD."role", 'active', OLD."active", 'created_at', OLD."created_at"), json_object('id', NEW."id", 'name', NEW."name", 'email', NEW."email", 'role', NEW."role", 'active', NEW."active", 'created_at', NEW."created_at", 'password_changed', json(CASE WHEN OLD."password_hash" IS NOT NEW."password_hash" THEN 'true' ELSE 'false' END)),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `users_audit_delete` AFTER DELETE ON `users`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'users', OLD."id", 'DELETE', json_object('id', OLD."id", 'name', OLD."name", 'email', OLD."email", 'role', OLD."role", 'active', OLD."active", 'created_at', OLD."created_at"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `recipes_audit_insert` AFTER INSERT ON `recipes`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'recipes', NEW."product_id" || ':' || NEW."supply_id", 'INSERT', NULL, json_object('product_id', NEW."product_id", 'supply_id', NEW."supply_id", 'qty', NEW."qty"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `recipes_audit_update` AFTER UPDATE ON `recipes`
WHEN OLD."product_id" IS NOT NEW."product_id"
  OR OLD."supply_id" IS NOT NEW."supply_id"
  OR OLD."qty" IS NOT NEW."qty"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'recipes', NEW."product_id" || ':' || NEW."supply_id", 'UPDATE', json_object('product_id', OLD."product_id", 'supply_id', OLD."supply_id", 'qty', OLD."qty"), json_object('product_id', NEW."product_id", 'supply_id', NEW."supply_id", 'qty', NEW."qty"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `recipes_audit_delete` AFTER DELETE ON `recipes`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'recipes', OLD."product_id" || ':' || OLD."supply_id", 'DELETE', json_object('product_id', OLD."product_id", 'supply_id', OLD."supply_id", 'qty', OLD."qty"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `customers_audit_insert` AFTER INSERT ON `customers`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'customers', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'id_number', NEW."id_number", 'name', NEW."name", 'email', NEW."email", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `customers_audit_update` AFTER UPDATE ON `customers`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."id_number" IS NOT NEW."id_number"
  OR OLD."name" IS NOT NEW."name"
  OR OLD."email" IS NOT NEW."email"
  OR OLD."created_at" IS NOT NEW."created_at"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'customers', NEW."id", 'UPDATE', json_object('id', OLD."id", 'id_number', OLD."id_number", 'name', OLD."name", 'email', OLD."email", 'created_at', OLD."created_at"), json_object('id', NEW."id", 'id_number', NEW."id_number", 'name', NEW."name", 'email', NEW."email", 'created_at', NEW."created_at"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `customers_audit_delete` AFTER DELETE ON `customers`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'customers', OLD."id", 'DELETE', json_object('id', OLD."id", 'id_number', OLD."id_number", 'name', OLD."name", 'email', OLD."email", 'created_at', OLD."created_at"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `categories_audit_insert` AFTER INSERT ON `categories`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'categories', NEW."id", 'INSERT', NULL, json_object('id', NEW."id", 'name', NEW."name", 'kind', NEW."kind", 'sort', NEW."sort"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `categories_audit_update` AFTER UPDATE ON `categories`
WHEN OLD."id" IS NOT NEW."id"
  OR OLD."name" IS NOT NEW."name"
  OR OLD."kind" IS NOT NEW."kind"
  OR OLD."sort" IS NOT NEW."sort"
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'categories', NEW."id", 'UPDATE', json_object('id', OLD."id", 'name', OLD."name", 'kind', OLD."kind", 'sort', OLD."sort"), json_object('id', NEW."id", 'name', NEW."name", 'kind', NEW."kind", 'sort', NEW."sort"),
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `categories_audit_delete` AFTER DELETE ON `categories`
BEGIN
  INSERT INTO audit_log
    (entity, record_id, op, old_value, new_value, user_id, user_name, role, ip, origin, tx_id, reason)
  SELECT 'categories', OLD."id", 'DELETE', json_object('id', OLD."id", 'name', OLD."name", 'kind', OLD."kind", 'sort', OLD."sort"), NULL,
    c.user_id, c.user_name, c.role, c.ip, coalesce(c.origin, 'sin_contexto'), c.tx_id, c.reason
  FROM (SELECT 1) AS one
  LEFT JOIN audit_context AS c ON c.id = 1 AND c.set_at >= CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 10000;
END;
--> statement-breakpoint
CREATE TRIGGER `audit_log_no_update` BEFORE UPDATE ON `audit_log`
BEGIN
  SELECT RAISE(ABORT, 'audit_readonly');
END;
--> statement-breakpoint
CREATE TRIGGER `audit_log_no_delete` BEFORE DELETE ON `audit_log`
BEGIN
  SELECT RAISE(ABORT, 'audit_readonly');
END;
--> statement-breakpoint
CREATE TRIGGER `audit_log_no_replace` BEFORE INSERT ON `audit_log`
WHEN NEW."id" IS NOT NULL AND EXISTS (SELECT 1 FROM audit_log WHERE id = NEW."id")
BEGIN
  SELECT RAISE(ABORT, 'audit_readonly');
END;
