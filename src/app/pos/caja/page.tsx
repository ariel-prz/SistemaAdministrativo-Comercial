import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { CashRegister } from "./CashRegister";

export const metadata = { title: "Caja" };

export default async function CajaPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <CashRegister isAdmin={user.role === "admin"} />;
}
