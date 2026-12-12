import type { Metadata } from "next";
import { getContainer } from "@/server/container";
import { IceCreamBuilder, type Option } from "./IceCreamBuilder";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Arma tu helado",
  description: "Elige cono o vaso, hasta tres sabores de fruta natural y tus toppings, y mira cómo se arma tu helado capa por capa.",
};

export default async function Page() {
  const { catalog } = getContainer();
  const [flavors, toppings] = await Promise.all([catalog.listActive("sabor"), catalog.listActive("topping")]);
  const toOption = (p: (typeof flavors)[number], fallback: string): Option => ({
    id: p.id,
    name: p.name,
    priceCents: p.price.cents,
    color: p.layerColor ?? fallback,
  });
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <h1 className="text-4xl font-semibold">Arma tu helado</h1>
      <p className="mt-2 max-w-xl text-cafe-500">
        Elige el cono o el vaso, hasta tres sabores y tus toppings. Cuando esté listo, mira el timelapse y pídelo así en el local.
      </p>
      <IceCreamBuilder flavors={flavors.map((f) => toOption(f, "#E81F76"))} toppings={toppings.map((t) => toOption(t, "#F5CE3E"))} />
    </div>
  );
}
