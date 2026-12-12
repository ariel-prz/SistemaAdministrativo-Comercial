import Image from "next/image";
import Link from "next/link";
import { ProductCard, toPublicProduct } from "@/components/site/ProductCard";
import { Slug } from "@/domain";
import { PromoCard } from "@/components/site/PromoCard";
import { buttonClass } from "@/components/ui/Button";
import { BUSINESS } from "@/lib/business";
import { getContainer } from "@/server/container";

// Lee la base en cada visita: precios y promociones siempre al día.
export const dynamic = "force-dynamic";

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
  const { catalog, promotions } = getContainer();
  const [featured, promos, active] = await Promise.all([catalog.listFeatured(), promotions.listCurrent(), catalog.listActive()]);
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

      <section id="promociones" aria-labelledby="promos-title" className="mx-auto max-w-6xl scroll-mt-28 px-4 pt-14 sm:px-6">
        <h2 id="promos-title" className="text-3xl font-semibold">Promociones de hoy</h2>
        {promos.length === 0 ? (
          <p className="mt-4 rounded-[var(--radius-card)] border border-dashed border-cafe-100 bg-white p-8 text-center text-cafe-500">
            Hoy no hay promociones activas. Pásate igual: siempre hay fruta fresca.
          </p>
        ) : (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {promos.map((p, i) => (
              <li key={p.id}>
                <PromoCard index={i} p={{ id: p.id, title: p.title, description: p.description, imageUrl: p.imageUrl, endsAt: p.endsAt?.toISOString() ?? null }} />
              </li>
            ))}
          </ul>
        )}
      </section>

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

      <section id="visitanos" aria-labelledby="visit-title" className="mx-auto max-w-6xl scroll-mt-28 px-4 pt-14 sm:px-6">
        <h2 id="visit-title" className="text-3xl font-semibold">Visítanos</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          <InfoCard title="Dirección">
            <p>{BUSINESS.street}</p>
            <p>{BUSINESS.city}, Ecuador</p>
            <a href={BUSINESS.mapsHref} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-semibold text-rosa-700 underline-offset-4 hover:underline">
              Cómo llegar
            </a>
          </InfoCard>
          <InfoCard title="Horario">
            <p>{BUSINESS.hours}</p>
          </InfoCard>
          <InfoCard title="Pedidos y consultas">
            <a href={BUSINESS.whatsappHref} target="_blank" rel="noopener noreferrer" className="font-semibold text-rosa-700 underline-offset-4 hover:underline">
              WhatsApp {BUSINESS.whatsappDisplay}
            </a>
            <p className="mt-1">
              <a href={BUSINESS.phoneHref} className="underline-offset-4 hover:underline">Teléfono {BUSINESS.phoneDisplay}</a>
            </p>
          </InfoCard>
        </div>
      </section>
    </>
  );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] bg-white p-6 text-cafe-700 shadow-suave">
      <h3 className="mb-2 font-sans text-sm font-semibold text-cafe-500">{title}</h3>
      {children}
    </div>
  );
}
