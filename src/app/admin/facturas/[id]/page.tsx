import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { idParam } from "@/server/services/schemas";
import { InvoiceDetail } from "./InvoiceDetail";

export const metadata = { title: "Factura" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const parsed = idParam.safeParse((await params).id);
  if (!parsed.success) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <InvoiceDetail id={parsed.data} canVoid={user.role === "admin"} />;
}
