import Image from "next/image";
import Link from "next/link";
import { ProductCard, toPublicProduct } from "@/components/site/ProductCard";
import { Slug } from "@/domain";
import { PromoTeaser } from "@/components/site/PromoTeaser";
import { VisitSection } from "@/components/site/VisitSection";
import { buttonClass } from "@/components/ui/Button";
import { BUSINESS } from "@/lib/business";
import { getContainer } from "@/server/container";

// Lee la base en cada visita: precios y promociones siempre al día.
export const dynamic = "force-dynamic";

/** Producto que se desarma en la sección "Promociones" del inicio. */
const SHOWCASE_SLUG = "copa-rosinelda";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "IceCreamShop",
  name: BUSINESS.name,
  description: BUSINESS.tagline,
  foundingDate: String(BUSINESS.since),
  telephone: "+593-6-264-0108",
  address: {
    "@type": "PostalAddress",
    streetAddress: BUSINESS.street,
    addressLocality: BUSINESS.city,
    postalCode: BUSINESS.postalCode,
    addressCountry: BUSINESS.country,
  },
  openingHours: BUSINESS.openingHours,
  sameAs: [BUSINESS.facebookHref],
  servesCuisine: ["Helados", "Frutas", "Café"],
};

export default async function Home() {
  const { catalog, promotions, productPages } = getContainer();
  const [featured, promos, active, showcase] = await Promise.all([
    catalog.listFeatured(),
    promotions.listCurrent(),
    catalog.listActive(),
    // El producto que se desarma en "Promociones". Si falla o no existe, la sección sale sin dibujo.
    productPages.bySlug(SHOWCASE_SLUG).catch(() => null),
  ]);
  // Los slugs se asignan sobre todo el menú activo, igual que en /menu y /menu/[slug].
  const slugs = Slug.assign(active);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-6 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:pt-16">
        <div>
          <p className="text-sm font-semibold text-rosa-700">{BUSINESS.kind} · Ibarra</p>
          <h1 className="mt-3 text-4xl leading-[1.05] font-semibold sm:text-6xl">El placer de saborear</h1>
          <p className="mt-5 max-w-md text-lg text-cafe-700">{BUSINESS.tagline}.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/menu" className={buttonClass("primary", "lg")}>Ver el menú</Link>
            <Link href="/arma-tu-helado" className={buttonClass("secondary", "lg")}>Arma tu helado</Link>
          </div>
        </div>
        <div className="relative aspect-[2000/761] overflow-hidden rounded-[var(--radius-card)] shadow-suave lg:aspect-[4/3]">
          <Image
            src="/brand/portada.webp"
            alt="Copas, helados de palo, waffles y granizados de La Rosinelda"
            fill
            priority
            sizes="(min-width: 1024px) 580px, 100vw"
            className="object-cover"
          />
        </div>
      </section>

      <PromoTeaser count={promos.length} productName={showcase?.product.name ?? null} ingredients={showcase?.ingredients.map((i) => i.name) ?? []} />

      {featured.length > 0 && (
        <section aria-labelledby="fav-title" className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="fav-title" className="text-3xl font-semibold">Los favoritos de la casa</h2>
            <Link href="/menu" className="text-sm font-semibold text-rosa-700 underline-offset-4 hover:underline">Ver todo el menú</Link>
          </div>
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {featured.slice(0, 8).map((p) => (
              <li key={p.id}>
                <ProductCard p={toPublicProduct(p, slugs.get(p.id))} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="arma-title" className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
        <div className="grid items-center gap-6 overflow-hidden rounded-[var(--radius-card)] bg-rosa-600 p-8 text-white sm:grid-cols-[1fr_auto] sm:p-10">
          <div>
            <h2 id="arma-title" className="text-3xl font-semibold text-white">Arma tu helado</h2>
            <p className="mt-2 max-w-lg text-white/90">Elige el cono o el vaso, hasta tres sabores y tus toppings. Lo verás armarse capa por capa, y luego lo pides en el local.</p>
          </div>
          <Link href="/arma-tu-helado" className={buttonClass("secondary", "lg", "text-rosa-700")}>Empezar</Link>
        </div>
      </section>

      <VisitSection />
    </>
  );
}
