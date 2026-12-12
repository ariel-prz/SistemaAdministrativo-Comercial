import type { Metadata } from "next";
import { ProductCard } from "@/components/site/ProductCard";
import { getContainer } from "@/server/container";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Menú",
  description: "Helados de fruta natural, conos, copas, toppings y bebidas de La Rosinelda en Ibarra. Precios con IVA incluido.",
};

export default async function MenuPage() {
  const { catalog } = getContainer();
  const [categories, products] = await Promise.all([catalog.listCategories(), catalog.listActive()]);
  const groups = categories
    .map((c) => ({ ...c, items: products.filter((p) => p.categoryId === c.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <h1 className="text-4xl font-semibold">Menú</h1>
      <p className="mt-2 text-cafe-500">Precios con IVA incluido. Se cobra en el local.</p>

      {groups.length > 1 && (
        <nav aria-label="Categorías" className="sticky top-[7.25rem] z-10 -mx-4 mt-6 bg-crema/95 px-4 py-2 backdrop-blur md:top-[4.5rem]">
          <ul className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
            {groups.map((g) => (
              <li key={g.id} className="shrink-0">
                <a href={`#cat-${g.id}`} className="block rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-cafe-700 ring-1 ring-cafe-100 hover:bg-rosa-50">
                  {g.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {groups.length === 0 && <p className="mt-10 text-cafe-500">El menú se está actualizando. Vuelve en un rato.</p>}

      {groups.map((g) => (
        <section key={g.id} id={`cat-${g.id}`} aria-labelledby={`cat-title-${g.id}`} className="scroll-mt-44 pt-10">
          <h2 id={`cat-title-${g.id}`} className="text-2xl font-semibold">{g.name}</h2>
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {g.items.map((p) => (
              <li key={p.id}>
                <ProductCard p={{ id: p.id, name: p.name, description: p.description, priceCents: p.price.cents, imageUrl: p.imageUrl, layerColor: p.layerColor }} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
