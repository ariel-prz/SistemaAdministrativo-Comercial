/** Reglas de quién puede hacer qué, más finas que requireRole. */
import type { Role } from "@/db/schema";
import { HttpError } from "./http";

/** Precios y totales los calcula el servidor; el único monto que entra es el descuento, y solo lo pone un admin. */
export function assertCanDiscount(role: Role, discountCents: number | undefined): void {
  if (discountCents && role !== "admin") {
    throw new HttpError(403, "Solo un administrador puede aplicar descuentos", "discount_forbidden");
  }
}
