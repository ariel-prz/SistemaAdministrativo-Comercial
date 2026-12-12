import type { CSSProperties } from "react";
import { formatQty, ingredientColor } from "@/lib/ingredients";
import type { PublicIngredient } from "@/server/services";

/**
 * "Qué lleva": una copa dibujada en SVG que se va llenando, capa por capa,
 * mientras cada ingrediente de la lista entra en pantalla.
 * Solo CSS (view timelines con nombre + timeline-scope): cero JavaScript.
 * Sin soporte o con movimiento reducido, la copa se ve llena y la lista fija.
 */
export function RecipeLayers({ productName, ingredients }: { productName: string; ingredients: PublicIngredient[] }) {
  const names = ingredients.map((_, i) => `--ing-${i}`);
  // Copa: el cuerpo ocupa y = 40..250 del viewBox. Las capas se apilan de abajo hacia arriba.
  const top = 40;
  const bottom = 250;
  const h = (bottom - top) / ingredients.length;

  return (
    <div className="grid gap-10 md:grid-cols-[minmax(0,18rem)_1fr]" style={{ timelineScope: names.join(", ") } as CSSProperties}>
      {/* En celular la copa queda fija arriba, pequeña, para ver cómo se llena mientras pasa la lista. */}
      <div className="sticky top-[7.25rem] z-10 -mx-4 self-start bg-crema/90 py-2 backdrop-blur md:top-28 md:mx-0 md:bg-transparent md:py-0 md:backdrop-blur-none">
        <svg viewBox="0 0 240 340" role="img" aria-label={`Copa de ${productName} con ${ingredients.length} capas`} className="mx-auto w-20 md:w-full">
          <defs>
            <clipPath id="copa-cuerpo">
              <path d="M20 40 H220 C220 150 180 250 120 250 C60 250 20 150 20 40 Z" />
            </clipPath>
          </defs>
          <g clipPath="url(#copa-cuerpo)">
            <rect x="0" y="0" width="240" height="260" fill="#fdeef5" />
            {ingredients.map((ing, i) => (
              <rect
                key={ing.name}
                x="0"
                y={bottom - (i + 1) * h}
                width="240"
                height={h + 0.5}
                fill={ingredientColor(ing.name, i)}
                className="recipe-layer"
                style={{ animationTimeline: names[i] } as CSSProperties}
              />
            ))}
          </g>
          {/* Vidrio, tallo y base */}
          <path d="M20 40 H220 C220 150 180 250 120 250 C60 250 20 150 20 40 Z" fill="none" stroke="#6b3a14" strokeWidth="5" strokeLinejoin="round" />
          <path d="M112 250 V305 M128 250 V305" stroke="#6b3a14" strokeWidth="5" />
          <path d="M70 318 C70 304 170 304 170 318 Z" fill="#6b3a14" />
          <path d="M40 60 C44 120 62 180 90 222" fill="none" stroke="white" strokeOpacity="0.6" strokeWidth="6" strokeLinecap="round" />
        </svg>
      </div>

      <ol className="space-y-4">
        {ingredients.map((ing, i) => (
          <li
            key={ing.name}
            className="reveal-on-scroll flex items-center gap-4 rounded-[var(--radius-card)] bg-white p-5 shadow-suave"
            style={{ viewTimelineName: names[i] } as CSSProperties}
          >
            <span className="size-10 shrink-0 rounded-full ring-4 ring-rosa-50" style={{ background: ingredientColor(ing.name, i) }} aria-hidden />
            <div className="flex-1">
              <p className="font-semibold text-cafe-900">{ing.name}</p>
              <p className="text-sm text-cafe-500">Capa {i + 1}</p>
            </div>
            <p className="font-display text-lg text-rosa-700">{formatQty(ing.qty, ing.unit)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
