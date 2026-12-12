import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { InventoryManager } from "./InventoryManager";

export const metadata = { title: "Inventario" };

export default async function InventoryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <InventoryManager canEdit={user.role === "admin"} />;
}
