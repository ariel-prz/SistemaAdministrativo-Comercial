import { redirect } from "next/navigation";
import { PanelShell } from "@/components/panel/PanelShell";
import { getCurrentUser } from "@/server/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // El proxy ya filtró por rol; aquí se confirma contra la base (usuario activo).
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <PanelShell user={user}>{children}</PanelShell>;
}
