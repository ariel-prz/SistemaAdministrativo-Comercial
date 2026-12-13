import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";
import { kitchenOrderDTO } from "@/server/presenters";

/** Pedidos pagados de hoy con su estado en cocina. La pantalla lo consulta cada pocos segundos. */
export const GET = api(async () => {
  await requireRole("admin", "cajero");
  const orders = await getContainer().kitchen.today();
  return NextResponse.json({ orders: orders.map(kitchenOrderDTO), serverTime: new Date().toISOString() });
});
