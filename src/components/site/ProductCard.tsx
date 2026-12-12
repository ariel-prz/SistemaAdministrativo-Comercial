import Image from "next/image";
import { ConeIcon } from "@/components/icons/ConeIcon";
import { formatUSD } from "@/server/money";

export type PublicProduct = {
  id: number;
  name: string;
  description: string;
  priceCents: number;
  imageUrl: string | null;
  layerColor: string | null;
};

export function ProductCard({ p }: { p: PublicProduct }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] bg-white shadow-suave">
      <div className="relative aspect-[4/3] bg-rosa-50">
        {p.imageUrl ? (
          <Image src={p.imageUrl} alt={p.name} fill sizes="(min-width: 1024px) 270px, (min-width: 640px) 33vw, 50vw" className="object-cover" />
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
        <h3 className="font-sans text-base font-semibold text-cafe-900">{p.name}</h3>
        {p.description && <p className="mt-1 line-clamp-2 text-sm text-cafe-500">{p.description}</p>}
        <p className="mt-auto pt-3 text-lg font-semibold text-rosa-700">{formatUSD(p.priceCents)}</p>
      </div>
    </article>
  );
}
