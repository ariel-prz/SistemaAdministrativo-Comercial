import Image from "next/image";
import { formatDate } from "@/lib/format";

export type PublicPromotion = { id: number; title: string; description: string; imageUrl: string | null; endsAt: string | null };

const TINTS = ["bg-rosa-600", "bg-azul-700", "bg-cafe-700"];

export function PromoCard({ p, index }: { p: PublicPromotion; index: number }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] bg-white shadow-suave">
      {p.imageUrl ? (
        <div className="relative aspect-[16/9]">
          <Image src={p.imageUrl} alt="" fill sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
        </div>
      ) : (
        // Sin foto: una franja de color de marca con el título grande.
        <div className={`flex aspect-[2/1] items-end p-5 sm:aspect-[16/9] ${TINTS[index % TINTS.length]}`}>
          <p className="font-display text-3xl leading-tight text-white">{p.title}</p>
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        {p.imageUrl && <h3 className="font-sans text-lg font-semibold text-cafe-900">{p.title}</h3>}
        {p.description && <p className="text-cafe-700">{p.description}</p>}
        {p.endsAt && <p className="mt-auto pt-4 text-sm text-cafe-500">Válida hasta el {formatDate(p.endsAt)}</p>}
      </div>
    </article>
  );
}
