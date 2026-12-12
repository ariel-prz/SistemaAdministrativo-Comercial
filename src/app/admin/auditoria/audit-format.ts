/** Cómo se lee una fila de auditoría en pantalla. Sin React: se prueba aparte. */
import { formatUSD } from "@/server/money";

export const ENTITY_LABEL: Record<string, string> = {
  products: "Producto",
  sales: "Venta",
  invoices: "Factura",
  supplies: "Insumo",
  settings: "Ajuste",
  users: "Usuario",
  recipes: "Receta",
  customers: "Cliente",
  categories: "Categoría",
};

export const OP_LABEL = { INSERT: "Creó", UPDATE: "Cambió", DELETE: "Borró" } as const;

/** Campos que no aportan al lector. */
const HIDDEN = new Set(["updated_at", "created_at", "voided_at", "id"]);

export type Change = { field: string; from: string | null; to: string | null };

function show(field: string, value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (field.endsWith("_cents") && typeof value === "number") return formatUSD(value);
  if (field.endsWith("_bps") && typeof value === "number") return `${value / 100} %`;
  if (typeof value === "boolean") return value ? "sí" : "no";
  if ((field === "active" || field === "featured") && (value === 0 || value === 1)) return value ? "sí" : "no";
  return String(value);
}

/**
 * Lista de cambios campo por campo. En un UPDATE solo los campos que cambiaron;
 * en INSERT o DELETE todos los visibles del lado que existe.
 */
export function changes(oldValue: Record<string, unknown> | null, newValue: Record<string, unknown> | null): Change[] {
  const fields = [...new Set([...Object.keys(oldValue ?? {}), ...Object.keys(newValue ?? {})])].filter((f) => !HIDDEN.has(f));
  return fields
    .filter((f) => !(oldValue && newValue) || JSON.stringify(oldValue[f]) !== JSON.stringify(newValue[f]))
    .map((f) => ({ field: f, from: oldValue ? show(f, oldValue[f]) : null, to: newValue ? show(f, newValue[f]) : null }))
    .filter((c) => c.from !== null || c.to !== null);
}

export const FIELD_LABEL: Record<string, string> = {
  name: "Nombre",
  price_cents: "Precio",
  status: "Estado",
  total_cents: "Total",
  subtotal_cents: "Subtotal",
  discount_cents: "Descuento",
  iva_cents: "IVA",
  iva_bps: "Tasa IVA",
  stock_qty: "Stock",
  min_qty: "Mínimo",
  active: "Activo",
  featured: "Destacado",
  value: "Valor",
  role: "Rol",
  email: "Correo",
  void_reason: "Motivo de anulación",
  qty: "Cantidad",
  password_changed: "Contraseña cambiada",
  category_id: "Categoría",
  description: "Descripción",
  image_url: "Foto",
  layer_color: "Color de capa",
  number: "Número",
  id_number: "Cédula / RUC",
  unit: "Unidad",
  payment_method: "Pago",
  user_id: "Usuario",
  customer_id: "Cliente",
  sale_id: "Venta",
  key: "Clave",
  voided_by: "Anulada por (usuario)",
};
