import type { CSSProperties, ReactNode } from "react";
import { ingredientColor } from "@/lib/ingredients";

/** Hasta 6 piezas: más ya no caben legibles en un celular. */
export const EXPLODE_MAX = 6;

type Shape = "bola" | "crema" | "salsa" | "trozos" | "migas" | "disco";

/** Forma de la pieza según el nombre del ingrediente. Primero lo más específico. */
function shapeOf(name: string): Shape {
  if (/salsa|jarabe|sirope|caramelo|manjar|miel/i.test(name)) return "salsa";
  if (/crema|chantilly|nata/i.test(name)) return "crema";
  if (/helado|bola|sorbete/i.test(name)) return "bola";
  if (/granola|galleta|man[ií]|chispas|grageas|avena|nuez|almendra/i.test(name)) return "migas";
  if (/fruta|fresa|frutilla|durazno|banana|guineo|kiwi|mango|pi[nñ]a|uva|mora|cereza/i.test(name)) return "trozos";
  return "disco";
}

const EDGE = "#6b3a14";

function Piece({ shape, fill }: { shape: Shape; fill: string }): ReactNode {
  const stroke = { stroke: EDGE, strokeOpacity: 0.35, strokeWidth: 2, strokeLinejoin: "round" as const };
  switch (shape) {
    case "bola":
      return <path d="M-46 8 C-46 -34 46 -34 46 8 C38 15 30 6 22 13 C14 20 6 8 -2 15 C-10 21 -18 8 -26 15 C-34 20 -40 11 -46 8 Z" fill={fill} {...stroke} />;
    case "crema":
      return (
        <g fill={fill} {...stroke}>
          <ellipse cx="0" cy="8" rx="48" ry="11" />
          <ellipse cx="0" cy="-2" rx="34" ry="10" />
          <path d="M-18 -8 C-16 -24 4 -28 0 -14 C12 -20 18 -10 18 -8 Z" />
        </g>
      );
    case "salsa":
      return (
        <path
          d="M-48 -8 C-48 -14 48 -14 48 -8 V2 C48 8 42 8 40 2 C38 18 30 18 30 4 C28 10 20 10 18 2 C16 20 6 20 6 4 C4 10 -6 10 -8 2 C-10 16 -20 16 -20 4 C-22 10 -30 10 -32 2 C-34 14 -44 14 -44 4 C-46 6 -48 4 -48 0 Z"
          fill={fill}
          {...stroke}
        />
      );
    case "trozos":
      return (
        <g fill={fill} {...stroke}>
          {[
            [-38, 0, -12],
            [-16, -6, 10],
            [6, 2, -6],
            [28, -4, 14],
            [-4, -16, 24],
          ].map(([x, y, r]) => (
            <rect key={`${x}${y}`} x={x - 9} y={y - 9} width="18" height="18" rx="4" transform={`rotate(${r} ${x} ${y})`} />
          ))}
        </g>
      );
    case "migas":
      return (
        <g fill={fill} {...stroke} strokeWidth={1.5}>
          {[-40, -26, -12, 2, 16, 30, 42, -32, -18, -4, 10, 24].map((x, i) => (
            <circle key={x} cx={x} cy={i < 7 ? 4 : -6} r={i % 3 === 0 ? 6 : 5} />
          ))}
        </g>
      );
    default:
      return <ellipse cx="0" cy="0" rx="46" ry="12" fill={fill} {...stroke} />;
  }
}

/**
 * Un producto que se "desarma" en sus ingredientes mientras se hace scroll.
 * Solo CSS (view timeline con nombre): cero JavaScript, nada que descargar.
 * Sin soporte o con movimiento reducido se ve ya desarmado, con todos los nombres.
 */
export function ExplodedProduct({ productName, ingredients }: { productName: string; ingredients: string[] }) {
  const items = ingredients.slice(0, EXPLODE_MAX);
  const n = items.length;
  const cx = 120;
  // Armado: piezas encimadas sobre la copa. Desarmado: separadas con aire para su nombre.
  const assembledY = (i: number) => 352 - i * 20;
  const explodedY = (i: number) => 330 - i * ((330 - 50) / Math.max(n - 1, 1));

  return (
    <svg
      viewBox="50 24 350 492"
      role="img"
      aria-label={`${productName} desarmada: ${items.join(", ")}`}
      className="h-full max-h-[34rem] w-full"
    >
      {/* Armada, la copa se ve de cerca; al desarmarse la vista se aleja y deja lugar a los nombres (ver .explode-shift). */}
      <g className="explode-shift">
      {/* Copa: vidrio, tallo y base. */}
      <g aria-hidden>
        <path d="M60 360 H180 C180 418 154 452 120 452 C86 452 60 418 60 360 Z" fill="#fdeef5" stroke={EDGE} strokeWidth="5" strokeLinejoin="round" />
        <path d="M112 452 V494 M128 452 V494" stroke={EDGE} strokeWidth="5" />
        <path d="M78 506 C78 492 162 492 162 506 Z" fill={EDGE} />
        <path d="M72 376 C76 404 86 426 100 440" fill="none" stroke="white" strokeOpacity="0.7" strokeWidth="5" strokeLinecap="round" />
      </g>

      {items.map((name, i) => {
        const y = explodedY(i);
        const dy = assembledY(i) - y;
        return (
          // La pieza vive en su lugar desarmado; la animación la trae desde la copa (translateY(dy) → 0).
          // El transform CSS de la animación va en un grupo interno: si no, pisaría el translate del SVG.
          <g key={name} transform={`translate(${cx} ${y})`}>
            <g className="explode-piece" style={{ "--assembled": `${dy}px` } as CSSProperties}>
            <Piece shape={shapeOf(name)} fill={ingredientColor(name, i)} />
            <g className="explode-label" aria-hidden>
              <path d="M56 0 H84" stroke={EDGE} strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="3 4" />
              <circle cx="56" cy="0" r="3" fill={EDGE} fillOpacity="0.5" />
              <text x="92" y="6" className="fill-cafe-900 font-sans text-[19px] font-semibold">
                {name}
              </text>
            </g>
            </g>
          </g>
        );
      })}
      </g>
    </svg>
  );
}
