import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { CatalogManager } from "./CatalogManager";

export const metadata = { title: "Catálogo" };

export default async function CatalogPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <CatalogManager canEdit={user.role === "admin"} />;
}
