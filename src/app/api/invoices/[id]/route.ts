import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";
import { idParam } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Detalle para la vista imprimible: factura, líneas, cliente, pago y datos del local. */
export const GET = api<Ctx>(async (_req, { params }) => {
  await requireRole("admin", "cajero");
  const id = idParam.parse((await params).id);
  const app = getContainer();
  const d = await app.invoices.getDetail(id);
  const ticket = await app.kitchen.ticket(d.invoice.saleId);
  return NextResponse.json({
    ticket,
    invoice: d.invoice.toJSON(),
    items: d.items,
    customer: d.customer && { idNumber: d.customer.idNumber, name: d.customer.name, email: d.customer.email },
    payment: d.payment,
    business: d.business,
  });
});
