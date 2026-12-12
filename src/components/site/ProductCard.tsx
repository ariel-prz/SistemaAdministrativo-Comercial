import Image from "next/image";
import Link from "next/link";
import { ConeIcon } from "@/components/icons/ConeIcon";
import type { Product } from "@/domain";
import { formatUSD } from "@/server/money";

export type PublicProduct = {
  id: number;
  name: string;
  description: string;
  priceCents: number;
  imageUrl: string | null;
  layerColor: string | null;
  /** Con slug, la tarjeta enlaza a /menu/[slug]. */
  slug?: string;
};

export const toPublicProduct = (p: Product, slug?: string): PublicProduct => ({
  id: p.id,
  name: p.name,
  description: p.description,
  priceCents: p.price.cents,
  imageUrl: p.imageUrl,
  layerColor: p.layerColor,
  slug,
});

export function ProductCard({ p }: { p: PublicProduct }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] bg-white shadow-suave transition focus-within:ring-2 focus-within:ring-rosa-500 hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] overflow-hidden bg-rosa-50">
        {p.imageUrl ? (
          <Image
            src={p.imageUrl}
            alt={p.name}
            fill
            sizes="(min-width: 1024px) 270px, (min-width: 640px) 33vw, 50vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : p.layerColor ? (
          <div className="flex h-full items-center justify-center" aria-hidden>
            <span className="size-20 rounded-full shadow-inner ring-4 ring-white" style={{ background: p.layerColor }} />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-rosa-500" aria-hidden>
            <ConeIcon className="size-14" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-sans text-base font-semibold text-cafe-900">
          {p.slug ? (
            // El enlace cubre toda la tarjeta (::after), sin anidar elementos interactivos.
            <Link href={`/menu/${p.slug}`} className="after:absolute after:inset-0 focus:outline-none">
              {p.name}
            </Link>
          ) : (
            p.name
          )}
        </h3>
        {p.description && <p className="mt-1 line-clamp-2 text-sm text-cafe-500">{p.description}</p>}
        <p className="mt-auto pt-3 text-lg font-semibold text-rosa-700">{formatUSD(p.priceCents)}</p>
      </div>
    </article>
  );
}
