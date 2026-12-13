/** Geometría, catálogo de capas y cálculo de precios de "Arma tu helado". Sin React: se prueba sola. */
import { ingredientColor } from "@/lib/ingredients";

export type Vessel = "cono" | "vaso" | "copa";
export type ToppingStyle = "drip" | "swirl" | "bits";
export type LayerShape = "bola" | "crema" | "salsa" | "trozos" | "migas" | "disco";
export type Option = { id: number; name: string; priceCents: number; color: string };

export type MenuPreset = {
  id: number;
  name: string;
  description: string;
  kind: "cono" | "copa";
  priceCents: number;
  featured: boolean;
  ingredients: string[];
  /** true si los ingredientes salen de RECETAS_TENTATIVAS y no de la receta real del inventario. */
  tentative?: boolean;
};

export type ParsedPreset = {
  vessel: Vessel;
  scoops: Option[];
  toppings: Option[];
  basePriceCents: number;
  baseReferenceCents: number;
};

export const MAX_SCOOPS = 3;

/** Bolas de abajo hacia arriba; cada una un poco más chica. */
export const SCOOPS = [
  { cx: 120, cy: 150, r: 50 },
  { cx: 120, cy: 100, r: 44 },
  { cx: 120, cy: 58, r: 38 },
];

export function vesselLabel(vessel: Vessel): string {
  if (vessel === "cono") return "Cono de galleta";
  if (vessel === "copa") return "Copa";
  return "Vaso";
}

export function shortFlavorName(name: string): string {
  return name.replace(/^Helado de\s+/i, "").trim();
}

export function fullFlavorLabel(name: string): string {
  const clean = name.trim();
  return /^helado\b/i.test(clean) ? clean : `Helado de ${clean}`;
}

const norm = (s: string) =>
  s
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/** Forma de la pieza en la vista de despiece por capas (basada en ExplodedProduct). */
export function layerShape(name: string, kind: "scoop" | "topping"): LayerShape {
  if (kind === "scoop") return "bola";
  if (/salsa|chocolate|jarabe|sirope|caramelo|manjar|miel/i.test(name)) return "salsa";
  if (/crema|chantilly|nata/i.test(name)) return "crema";
  if (/granola|galleta|man[ií]|chispas|grageas|avena|nuez|almendra/i.test(name)) return "migas";
  if (/fruta|fresa|frutilla|durazno|banana|guineo|kiwi|mango|pi[nñ]a|uva|mora|cereza/i.test(name)) return "trozos";
  return "disco";
}

/** Cómo se dibuja un topping en el helado armado, según su nombre. */
export function toppingStyle(name: string): ToppingStyle {
  const n = name.toLowerCase();
  if (/(chocolate|salsa|jarabe|caramelo|miel|manjar)/.test(n)) return "drip";
  if (/(crema|chantilly|nata)/.test(n)) return "swirl";
  return "bits";
}

export function isFruitTopping(name: string): boolean {
  return /fruta|fresa|frutilla|durazno|mango|pi[nñ]a|kiwi/i.test(name);
}

/** Orden en que caen los toppings: primero la salsa, luego los trocitos, la crema al final. */
const ORDER: Record<ToppingStyle, number> = { drip: 0, bits: 1, swirl: 2 };
export function sortToppings<T extends { name: string }>(toppings: T[]): T[] {
  return [...toppings].sort((a, b) => ORDER[toppingStyle(a.name)] - ORDER[toppingStyle(b.name)]);
}

/** Pasos del timelapse, en el orden en que se arma. */
export function buildSteps(vessel: Vessel, scoops: Option[], toppings: Option[]): string[] {
  return [
    vesselLabel(vessel),
    ...scoops.map((s) => s.name),
    ...sortToppings(toppings).map((t) => t.name),
  ];
}

/** Total referencial de lo elegido desde cero (precios con IVA). */
export function referenceTotal(scoops: Option[], toppings: Option[]): number {
  return [...scoops, ...toppings].reduce((sum, o) => sum + o.priceCents, 0);
}

/**
 * Total dinámico al personalizar un helado del menú:
 * respeta el precio base del producto cuando no hay cambios y suma o resta
 * la diferencia al añadir o quitar bolas y toppings.
 */
export function presetTotal(
  preset: Pick<ParsedPreset, "basePriceCents" | "baseReferenceCents">,
  scoops: Option[],
  toppings: Option[],
): number {
  if (scoops.length === 0 && toppings.length === 0) return 0;
  const delta = referenceTotal(scoops, toppings) - preset.baseReferenceCents;
  const floor = scoops.length > 0 ? Math.min(preset.basePriceCents, scoops[0].priceCents) : 50;
  return Math.max(floor, preset.basePriceCents + delta);
}

/** Rota circularmente al sabor anterior (-1) o siguiente (+1). */
export function rotateFlavor(flavors: Option[], current: Option, direction: -1 | 1): Option {
  if (flavors.length === 0) return current;
  const currentKey = norm(shortFlavorName(current.name));
  const idx = flavors.findIndex((f) => f.id === current.id || norm(shortFlavorName(f.name)) === currentKey);
  const base = idx === -1 ? 0 : idx;
  const next = (base + direction + flavors.length) % flavors.length;
  return flavors[next];
}

/**
 * Normaliza el catálogo de toppings usando el nombre del insumo de su receta
 * (ej. "Extra crema" -> "Crema chantilly") y garantiza "Fruta picada" (+$0,50).
 */
export function buildToppingCatalog(
  items: { id: number; name: string; priceCents: number; color: string | null; ingredientName?: string }[],
): Option[] {
  const defaultPrice = items[0]?.priceCents ?? 50;
  const result: Option[] = items.map((t, i) => {
    const label = (t.ingredientName ?? t.name.replace(/^Extra\s+/i, "")).trim();
    return {
      id: t.id,
      name: label,
      priceCents: t.priceCents,
      color: t.color ?? ingredientColor(label, i),
    };
  });
  if (!result.some((t) => /fruta/i.test(t.name))) {
    result.push({
      id: -101,
      name: "Fruta picada",
      priceCents: defaultPrice,
      color: ingredientColor("Fruta picada", result.length),
    });
  }
  return result;
}

/** En una copa el barquillo es un topping (galleta en barra); el recipiente es el cono o la copa. */
const VESSEL_INGREDIENT = /\b(cono|copa)\b/i;

/**
 * Copas del menú que se arman por capas (helado + toppings) y por eso se pueden personalizar.
 * Postres como helados de palo, waffles o crepes NO van aquí aunque su categoría sea "copa".
 *
 * TENTATIVO: estas recetas se dedujeron de la descripción pública de cada copa en /menu
 * (sabores y cantidades no confirmados por el local). Solo se usan si el producto no tiene
 * receta en el inventario. Para corregirlas: edita esta lista o carga la receta real en
 * Admin > Inventario, que tiene prioridad.
 */
export const RECETAS_TENTATIVAS: Record<string, string[]> = {
  "banana split": ["Banano", "Helado de mora", "Helado de guanábana", "Helado de taxo", "Crema chantilly", "Queso rallado", "Fresas"],
  "copa amor": ["Helado de mora", "Fresas", "Fruta picada", "Salsa de chocolate", "Barquillos"],
  "copa frisky": ["Helado de guanábana", "Fruta picada", "Crema chantilly", "Queso rallado", "Fresas"],
  "copa mix": ["Helado de mora", "Helado de naranjilla", "Helado de coco", "Crema chantilly", "Queso rallado", "Barquillo"],
  "copa payaso": ["Helado de coco", "Crema chantilly", "Grageas"],
  "copa rosinelda": ["Helado de mora", "Helado de guanábana", "Helado de naranjilla", "Crema chantilly", "Salsa de chocolate", "Fruta picada"],
  "copa tropical": ["Helado de naranjilla", "Fruta picada", "Crema chantilly", "Salsa de chocolate", "Barquillos"],
  "copa de frutas": ["Fruta picada", "Crema chantilly", "Granola"],
};

/**
 * Deja solo lo que se arma por capas: todos los conos y las copas de RECETAS_TENTATIVAS.
 * Usa la receta real si existe; si no, la tentativa (y lo marca).
 */
export function selectLayeredPresets(
  items: { id: number; name: string; description: string; kind?: string | null; priceCents: number; featured: boolean; ingredients: string[] }[],
): MenuPreset[] {
  const result: MenuPreset[] = [];
  for (const x of items) {
    if (x.kind !== "cono" && x.kind !== "copa") continue;
    const fallback = RECETAS_TENTATIVAS[norm(x.name)];
    if (x.kind === "copa" && !fallback) continue;
    const useFallback = x.ingredients.length === 0 && Boolean(fallback);
    result.push({
      id: x.id,
      name: x.name,
      description: x.description,
      kind: x.kind,
      priceCents: x.priceCents,
      featured: x.featured,
      ingredients: useFallback ? fallback! : x.ingredients,
      tentative: useFallback,
    });
  }
  return result.sort((a, b) => Number(b.featured) - Number(a.featured) || (a.kind === b.kind ? 0 : a.kind === "copa" ? -1 : 1));
}

/** Convierte la receta pública de un cono o copa del menú en capas editables. */
export function parsePresetLayers(preset: MenuPreset, flavors: Option[], toppings: Option[]): ParsedPreset {
  const vessel: Vessel = preset.kind === "cono" ? "cono" : "copa";
  const scoops: Option[] = [];
  const pickedToppings: Option[] = [];
  let syntheticId = -200;

  for (let i = 0; i < preset.ingredients.length; i++) {
    const raw = preset.ingredients[i];
    if (VESSEL_INGREDIENT.test(raw)) continue;
    const key = norm(raw);
    const shortKey = norm(shortFlavorName(raw));

    const matchedFlavor = flavors.find((f) => norm(f.name) === key || norm(shortFlavorName(f.name)) === shortKey);
    if (matchedFlavor && (/^helado\b/i.test(raw) || norm(matchedFlavor.name) === key)) {
      if (scoops.length < MAX_SCOOPS) scoops.push(matchedFlavor);
      continue;
    }

    const matchedTopping = toppings.find((t) => {
      const tk = norm(t.name.replace(/^Extra\s+/i, ""));
      return tk === key || tk.includes(key) || key.includes(tk);
    });
    if (matchedTopping) {
      if (!pickedToppings.some((x) => x.id === matchedTopping.id)) {
        pickedToppings.push(matchedTopping);
      }
      continue;
    }

    if (/^helado\b/i.test(raw) && scoops.length < MAX_SCOOPS) {
      scoops.push({
        id: syntheticId--,
        name: fullFlavorLabel(raw),
        priceCents: flavors[0]?.priceCents ?? 150,
        color: ingredientColor(raw, i),
      });
    } else {
      pickedToppings.push({
        id: syntheticId--,
        name: raw,
        priceCents: toppings[0]?.priceCents ?? 50,
        color: ingredientColor(raw, i),
      });
    }
  }

  return {
    vessel,
    scoops,
    toppings: pickedToppings,
    basePriceCents: preset.priceCents,
    baseReferenceCents: referenceTotal(scoops, pickedToppings),
  };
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

/** Trocitos (granola) sobre la bola de arriba, en posiciones fijas. */
export function bits(cx: number, cy: number, r: number) {
  const spots = [
    [-0.55, -0.55], [-0.2, -0.8], [0.2, -0.75], [0.55, -0.5], [-0.35, -0.3],
    [0.05, -0.45], [0.4, -0.2], [-0.65, -0.15], [0.7, -0.05], [-0.1, -0.15],
  ];
  return spots.map(([dx, dy], i) => ({ x: cx + dx * r, y: cy + dy * r, rot: (i * 47) % 180 }));
}

/** Cubitos de fruta picada, desplazados respecto a la granola para que ambos se vean juntos. */
export function fruitBits(cx: number, cy: number, r: number) {
  const spots = [
    [-0.42, -0.68], [0.02, -0.78], [0.42, -0.62], [-0.18, -0.42], [0.24, -0.35], [-0.52, -0.22], [0.52, -0.18],
  ];
  return spots.map(([dx, dy], i) => ({ x: cx + dx * r, y: cy + dy * r, rot: ((i * 31) % 50) - 25 }));
}
