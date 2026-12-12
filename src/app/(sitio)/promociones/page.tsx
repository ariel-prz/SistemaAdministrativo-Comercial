import type { Metadata } from "next";
import Link from "next/link";
import { PromoCard } from "@/components/site/PromoCard";
import { buttonClass } from "@/components/ui/Button";
import { getContainer } from "@/server/container";

// Lee la base en cada visita: solo promociones activas y vigentes hoy.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Promociones",
  description: "Promociones vigentes de La Rosinelda en Ibarra: helados, copas y café a precio especial.",
};

export default async function PromocionesPage() {
  const promos = await getContainer().promotions.listCurrent();

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <h1 className="text-4xl font-semibold">Promociones</h1>
      <p className="mt-2 text-cafe-500">Vigentes hoy. Se aplican en el local, al pagar.</p>

      {promos.length === 0 ? (
        <div className="mt-8 rounded-[var(--radius-card)] border border-dashed border-cafe-100 bg-white p-8 text-center text-cafe-500">
          <p>Hoy no hay promociones activas. Pásate igual: siempre hay fruta fresca.</p>
          <Link href="/menu" className={buttonClass("primary", "md", "mt-5")}>Ver el menú</Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {promos.map((p, i) => (
            <li key={p.id}>
              <PromoCard index={i} p={{ id: p.id, title: p.title, description: p.description, imageUrl: p.imageUrl, endsAt: p.endsAt?.toISOString() ?? null }} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
