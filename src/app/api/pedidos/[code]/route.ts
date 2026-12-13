import { NextResponse } from "next/server";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";
import { orderTrackingDTO } from "@/server/presenters";

type Ctx = { params: Promise<{ code: string }> };

/**
 * Público, sin sesión: estado del pedido para el cliente que escaneó el QR del ticket.
 * El código es el id de la venta cifrado; uno inválido o alterado responde 404.
 */
export const GET = api<Ctx>(async (_req, { params }) => {
  const tracking = await getContainer().kitchen.track((await params).code);
  return NextResponse.json(orderTrackingDTO(tracking), { headers: { "Cache-Control": "no-store" } });
});
