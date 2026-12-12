/** Geometría y orden de capas de "Arma tu helado". Sin React: se prueba sola. */

export type Vessel = "cono" | "vaso";
export type ToppingStyle = "drip" | "swirl" | "bits";
export type Option = { id: number; name: string; priceCents: number; color: string };

export const MAX_SCOOPS = 3;

/** Bolas de abajo hacia arriba; cada una un poco más chica. */
export const SCOOPS = [
  { cx: 120, cy: 150, r: 50 },
  { cx: 120, cy: 100, r: 44 },
  { cx: 120, cy: 58, r: 38 },
];

/** Cómo se dibuja un topping, según su nombre. */
export function toppingStyle(name: string): ToppingStyle {
  const n = name.toLowerCase();
  if (/(chocolate|salsa|jarabe|caramelo|miel|manjar)/.test(n)) return "drip";
  if (/(crema|chantilly|nata)/.test(n)) return "swirl";
  return "bits";
}

/** Orden en que caen los toppings: primero la salsa, luego los trocitos, la crema al final. */
const ORDER: Record<ToppingStyle, number> = { drip: 0, bits: 1, swirl: 2 };
export function sortToppings<T extends { name: string }>(toppings: T[]): T[] {
  return [...toppings].sort((a, b) => ORDER[toppingStyle(a.name)] - ORDER[toppingStyle(b.name)]);
}

/** Pasos del timelapse, en el orden en que se arma. */
export function buildSteps(vessel: Vessel, scoops: Option[], toppings: Option[]): string[] {
  return [
    vessel === "cono" ? "Cono de galleta" : "Vaso",
    ...scoops.map((s) => s.name),
    ...sortToppings(toppings).map((t) => t.name),
  ];
}

/** Total referencial de lo elegido (precios con IVA). */
export function referenceTotal(scoops: Option[], toppings: Option[]): number {
  return [...scoops, ...toppings].reduce((sum, o) => sum + o.priceCents, 0);
}

/** Borde de la salsa que chorrea: ondas hacia abajo, deterministas. */
export function dripPath(cx: number, cy: number, r: number): string {
  const top = cy - r - 4;
  const base = cy - r * 0.2;
  const n = 6;
  const left = cx - r - 2;
  const width = 2 * r + 4;
  let d = `M${left} ${top} H${left + width} V${base}`;
  for (let i = n; i > 0; i--) {
    const x0 = left + (width * i) / n;
    const x1 = left + (width * (i - 1)) / n;
    const drop = i % 2 === 0 ? r * 0.38 : r * 0.12;
    d += ` Q${(x0 + x1) / 2} ${base + drop} ${x1} ${base}`;
  }
  return `${d} Z`;
}

/** Trocitos (granola, frutas) sobre la bola de arriba, en posiciones fijas. */
export function bits(cx: number, cy: number, r: number) {
  const spots = [
    [-0.55, -0.55], [-0.2, -0.8], [0.2, -0.75], [0.55, -0.5], [-0.35, -0.3],
    [0.05, -0.45], [0.4, -0.2], [-0.65, -0.15], [0.7, -0.05], [-0.1, -0.15],
  ];
  return spots.map(([dx, dy], i) => ({ x: cx + dx * r, y: cy + dy * r, rot: (i * 47) % 180 }));
}
