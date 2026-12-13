import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { LoyaltyProgram } from "./LoyaltyProgram";

export const metadata = { title: "Puntos" };

/** Admin: meta y canjes. Cajero: solo consulta, para avisarle al cliente cuánto le falta. */
export default async function PuntosPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <LoyaltyProgram canEdit={user.role === "admin"} />;
}
