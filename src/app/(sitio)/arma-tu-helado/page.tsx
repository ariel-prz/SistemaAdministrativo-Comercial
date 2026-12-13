import type { Metadata } from "next";
import { getContainer } from "@/server/container";
import { IceCreamBuilder, type MenuPreset, type Option } from "./IceCreamBuilder";
import { buildToppingCatalog } from "./layers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Arma tu helado",
  description:
    "Crea tu helado desde cero o personaliza por capas uno de nuestros clásicos del menú, y mira el timelapse antes de pedirlo en el local.",
};

export default async function Page() {
  const { catalog } = getContainer();
  const items = await catalog.listWithIngredients(["sabor", "topping", "cono", "copa"]);

  const flavors: Option[] = items
    .filter((x) => x.product.categoryKind === "sabor")
    .map((x) => ({
      id: x.product.id,
      name: x.product.name,
      priceCents: x.product.price.cents,
      color: x.product.layerColor ?? "#E81F76",
    }));

  const toppings = buildToppingCatalog(
    items
      .filter((x) => x.product.categoryKind === "topping")
      .map((x) => ({
        id: x.product.id,
        name: x.product.name,
        priceCents: x.product.price.cents,
        color: x.product.layerColor,
        ingredientName: x.ingredients[0],
      })),
  );

  const presets: MenuPreset[] = items
    .filter((x): x is typeof x & { product: { categoryKind: "cono" | "copa" } } =>
      x.product.categoryKind === "cono" || x.product.categoryKind === "copa",
    )
    .map((x) => ({
      id: x.product.id,
      name: x.product.name,
      description: x.product.description,
      kind: x.product.categoryKind,
      priceCents: x.product.price.cents,
      featured: x.product.featured,
      ingredients: x.ingredients,
    }))
    .sort((a, b) => Number(b.featured) - Number(a.featured) || (a.kind === "copa" ? -1 : 1));

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <h1 className="text-4xl font-semibold">Arma tu helado</h1>
      <IceCreamBuilder flavors={flavors} toppings={toppings} presets={presets} />
    </div>
  );
}
