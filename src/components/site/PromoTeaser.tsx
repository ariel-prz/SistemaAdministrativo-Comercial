import Link from "next/link";
import { ExplodedProduct } from "./ExplodedProduct";

/**
 * Inicio, sección "Promociones": en vez de listar promociones, un producto
 * que se desarma en sus ingredientes al hacer scroll. Todo el bloque lleva a /promociones.
 */
export function PromoTeaser({ count, productName, ingredients }: { count: number; productName: string | null; ingredients: string[] }) {
  const showVisual = productName !== null && ingredients.length >= 2;
  const countText = count === 0 ? "Hoy no hay promociones activas" : count === 1 ? "1 promoción disponible hoy" : `${count} promociones disponibles hoy`;

  return (
    <section id="promociones" aria-labelledby="promos-title" className="mx-auto max-w-6xl scroll-mt-28 px-4 pt-14 sm:px-6">
      <div className={showVisual ? "explode-track" : undefined}>
        <Link
          href="/promociones"
          aria-describedby="promos-count"
          className="explode-stage group grid grid-rows-[auto_minmax(0,1fr)] overflow-hidden md:grid-rows-1 rounded-[var(--radius-card)] bg-white shadow-suave transition hover:shadow-lg md:grid-cols-[1fr_1.2fr]"
        >
          <div className="flex flex-col justify-center gap-2 p-5 sm:gap-3 sm:p-10">
            <h2 id="promos-title" className="text-3xl font-semibold sm:text-4xl">Promociones</h2>
            {showVisual && (
              <p className="max-w-sm text-sm text-cafe-700 sm:text-base">
                Desliza y mira cómo se desarma una {productName}, capa por capa.
              </p>
            )}
            <p id="promos-count" className="font-semibold text-rosa-700">{countText}</p>
            <span className="mt-2 inline-flex w-fit items-center gap-2 rounded-full bg-rosa-600 px-5 py-2.5 sm:py-3 font-semibold text-white transition group-hover:bg-rosa-700">
              Ver todas las promociones
              <span aria-hidden className="transition group-hover:translate-x-0.5">→</span>
            </span>
          </div>
          {showVisual && (
            <div className="flex min-h-0 items-center justify-center bg-rosa-50/60 px-2 py-4 sm:px-6">
              <ExplodedProduct productName={productName} ingredients={ingredients} />
            </div>
          )}
        </Link>
      </div>
    </section>
  );
}
