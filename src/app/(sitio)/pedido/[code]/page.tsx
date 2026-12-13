import type { Metadata } from "next";
import { OrderTracker } from "./OrderTracker";

// Página personal de cada pedido: no se indexa ni se comparte en buscadores.
export const metadata: Metadata = { title: "Tu pedido", robots: { index: false, follow: false } };

export default async function PedidoPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <OrderTracker code={code} />;
}
