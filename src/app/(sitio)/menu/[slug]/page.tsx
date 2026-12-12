import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ConeIcon } from "@/components/icons/ConeIcon";
import { ProductCard, toPublicProduct } from "@/components/site/ProductCard";
import { ProductVideo } from "@/components/site/ProductVideo";
import { RecipeLayers } from "@/components/site/RecipeLayers";
import { buttonClass } from "@/components/ui/Button";
import { BUSINESS } from "@/lib/business";
import { absoluteUrl } from "@/lib/site";
import { getContainer } from "@/server/container";
import { formatUSD } from "@/server/money";
import type { ProductPage } from "@/server/services";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

// Una sola lectura por visita, compartida entre generateMetadata y la página.
const load = cache((slug: string) => getContainer().productPages.bySlug(slug));

const HERO_SIZES = "(min-width: 1024px) 600px, 100vw";

function metaDescription(page: ProductPage) {
  const { product, ingredients } = page;
  const base = product.description || `${product.name} de La Rosinelda, heladería en Ibarra.`;
  const lleva = ingredients.length ? ` Lleva ${ingredients.map((i) => i.name.toLocaleLowerCase("es")).join(", ")}.` : "";
  return `${base}${lleva} ${formatUSD(product.price.cents)} con IVA.`.slice(0, 300);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load((await params).slug);
  if (!page) return { title: "Producto no encontrado", robots: { index: false } };
  const { product, slug, media } = page;
  const image = product.imageUrl ?? media.find((m) => m.thumbnailUrl)?.thumbnailUrl ?? "/brand/portada.webp";
  const description = metaDescription(page);
  return {
    title: product.name,
    description,
    alternates: { canonical: `/menu/${slug}` },
    openGraph: {
      type: "website",
      locale: "es_EC",
      siteName: BUSINESS.name,
      url: `/menu/${slug}`,
      title: `${product.name} · ${BUSINESS.name}`,
      description,
      images: [{ url: image, alt: product.name }],
      videos: page.heroVideo
        ? [{ url: page.heroVideo.url, type: page.heroVideo.url.endsWith(".webm") ? "video/webm" : "video/mp4" }]
        : undefined,
    },
    twitter: { card: "summary_large_image" },
  };
}

function jsonLd(page: ProductPage) {
  const { product, slug, media, heroVideo, ingredients, categoryName } = page;
  const url = absoluteUrl(`/menu/${slug}`);
  const images = [product.imageUrl, ...media.filter((m) => !m.isVideo).map((m) => m.url)].filter((u): u is string => !!u);
  const thumb = heroVideo?.posterUrl ?? product.imageUrl;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: product.description || undefined,
      category: categoryName ?? undefined,
      image: images.length ? images : undefined,
      url,
      brand: { "@type": "Brand", name: BUSINESS.name },
      // Ingredientes como propiedades: schema.org no tiene "ingredients" en Product.
      additionalProperty: ingredients.length
        ? [{ "@type": "PropertyValue", name: "Ingredientes", value: ingredients.map((i) => i.name).join(", ") }]
        : undefined,
      offers: {
        "@type": "Offer",
        price: (product.price.cents / 100).toFixed(2),
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url,
        seller: { "@type": "IceCreamShop", name: BUSINESS.name },
      },
      subjectOf:
        heroVideo && thumb
          ? {
              "@type": "VideoObject",
              name: `${product.name} · ${BUSINESS.name}`,
              description: heroVideo.alt || `Así se prepara ${product.name} en La Rosinelda.`,
              contentUrl: heroVideo.url,
              thumbnailUrl: thumb,
              uploadDate: (heroVideo.createdAt ?? new Date()).toISOString(),
            }
          : undefined,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Menú", item: absoluteUrl("/menu") },
        { "@type": "ListItem", position: 3, name: product.name, item: url },
      ],
    },
  ];
}

function Hero({ page }: { page: ProductPage }) {
  const { product, heroVideo } = page;
  const frame = "aspect-[4/3] rounded-[var(--radius-card)] shadow-suave";
  if (heroVideo) {
    return (
      <ProductVideo
        src={heroVideo.url}
        poster={heroVideo.posterUrl ?? product.imageUrl}
        label={heroVideo.alt || `Preparación de ${product.name}`}
        priority
        sizes={HERO_SIZES}
        className={frame}
      />
    );
  }
  if (product.imageUrl) {
    return (
      <div className={`relative overflow-hidden bg-rosa-50 ${frame}`}>
        <Image src={product.imageUrl} alt={product.name} fill priority sizes={HERO_SIZES} className="object-cover" />
      </div>
    );
  }
  return (
    <div className={`grid place-items-center bg-rosa-50 ${frame}`} aria-hidden>
      {product.layerColor ? (
        <span className="size-40 rounded-full shadow-inner ring-8 ring-white" style={{ background: product.layerColor }} />
      ) : (
        <ConeIcon className="size-28 text-rosa-500" />
      )}
    </div>
  );
}

export default async function ProductDetailPage({ params }: Props) {
  const page = await load((await params).slug);
  if (!page) notFound();
  const { product, categoryName, ingredients, media, heroVideo, related } = page;
  const gallery = media.filter((m) => m.id !== heroVideo?.id);

  return (
    <article className="mx-auto max-w-6xl px-4 pt-6 pb-4 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(page)).replace(/</g, "\\u003c") }} />

      <nav aria-label="Ruta" className="text-sm text-cafe-500">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/" className="hover:text-rosa-700 hover:underline">Inicio</Link></li>
          <li aria-hidden>›</li>
          <li><Link href={`/menu#cat-${product.categoryId}`} className="hover:text-rosa-700 hover:underline">{categoryName ?? "Menú"}</Link></li>
          <li aria-hidden>›</li>
          <li aria-current="page" className="font-semibold text-cafe-700">{product.name}</li>
        </ol>
      </nav>

      <section className="mt-6 grid items-center gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
        <Hero page={page} />
        <div>
          {categoryName && <p className="text-sm font-semibold tracking-wide text-rosa-700 uppercase">{categoryName}</p>}
          <h1 className="mt-2 text-4xl leading-tight font-semibold sm:text-5xl">{product.name}</h1>
          {product.description && <p className="mt-4 text-lg text-cafe-700">{product.description}</p>}
          <p className="mt-6 font-display text-4xl text-rosa-600">{formatUSD(product.price.cents)}</p>
          <p className="mt-1 text-sm text-cafe-500">IVA incluido. Se pide y se paga en el local.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={BUSINESS.mapsHref} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg")}>
              Cómo llegar
            </a>
            <Link href="/menu" className={buttonClass("secondary", "lg")}>Ver todo el menú</Link>
          </div>
          <p className="mt-6 text-sm text-cafe-500">{BUSINESS.street}, {BUSINESS.city} · {BUSINESS.hours}</p>
        </div>
      </section>

      {ingredients.length > 0 && (
        <section aria-labelledby="receta" className="pt-16">
          <h2 id="receta" className="text-3xl font-semibold">Qué lleva</h2>
          <p className="mt-2 max-w-xl text-cafe-500">Así armamos cada porción, capa por capa, con la receta de nuestra cocina.</p>
          <div className="mt-8">
            <RecipeLayers productName={product.name} ingredients={ingredients} />
          </div>
        </section>
      )}

      {gallery.length > 0 && (
        <section aria-labelledby="galeria" className="pt-16">
          <h2 id="galeria" className="text-3xl font-semibold">Galería</h2>
          <ul className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
            {gallery.map((m) => (
              <li key={m.id} className="reveal-on-scroll">
                {m.isVideo ? (
                  <ProductVideo
                    src={m.url}
                    poster={m.posterUrl}
                    label={m.alt || product.name}
                    sizes="(min-width: 1024px) 380px, 50vw"
                    className="aspect-square rounded-[var(--radius-card)]"
                  />
                ) : (
                  <div className="relative aspect-square overflow-hidden rounded-[var(--radius-card)] bg-rosa-50">
                    <Image src={m.url} alt={m.alt || product.name} fill sizes="(min-width: 1024px) 380px, 50vw" className="object-cover" />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {related.length > 0 && (
        <section aria-labelledby="relacionados" className="pt-16">
          <h2 id="relacionados" className="text-3xl font-semibold">También te puede gustar</h2>
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {related.map((r) => (
              <li key={r.product.id}>
                <ProductCard p={toPublicProduct(r.product, r.slug)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
