import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { PromotionManager } from "./PromotionManager";

export const metadata = { title: "Promociones" };

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/pos");
  return <PromotionManager />;
}
