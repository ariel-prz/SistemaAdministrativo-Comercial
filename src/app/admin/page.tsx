import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { getContainer } from "@/server/container";
import { Dashboard, type DashboardData } from "./Dashboard";

export const metadata = { title: "Panel" };

export default async function AdminHome() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/pos");

  const { dashboard, inventory } = getContainer();
  const [summary, low] = await Promise.all([dashboard.summary(7), inventory.lowStock()]);
  const data: DashboardData = {
    ...summary,
    lowStock: low.slice(0, 5).map((s) => ({ id: s.id, name: s.name, stockQty: s.stockQty, minQty: s.minQty, unit: s.unit })),
  };
  return <Dashboard userName={user.name} data={data} generatedAt={new Date().toISOString()} />;
}
