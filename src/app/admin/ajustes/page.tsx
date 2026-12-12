import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { getContainer } from "@/server/container";
import { SettingsForms } from "./SettingsForms";

export const metadata = { title: "Ajustes" };

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/pos");
  const { settings } = getContainer();
  const [iva, business] = await Promise.all([settings.getIvaRate(), settings.getBusiness()]);
  return <SettingsForms initialIvaBps={iva.bps} initialBusiness={business} />;
}
