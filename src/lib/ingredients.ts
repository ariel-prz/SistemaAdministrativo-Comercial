/**
 * Presentación pública de los ingredientes de una receta.
 * La receta del inventario incluye empaques (vaso, cuchara); el público solo ve lo que se come.
 */
const PACKAGING = /\b(vaso|cuchara|cucharita|servilleta|tapa|sorbete|pajilla|funda|envase|caja|plato desechable)\b/i;

export const isPackaging = (name: string) => PACKAGING.test(name);

/** Color aproximado del ingrediente para dibujar su capa. Primero las palabras más específicas. */
const COLORS: [RegExp, string][] = [
  [/chocolate|cacao|caf[eé]|mocca|moca/i, "#4A2511"],
  [/mora|frutos rojos|uva/i, "#8E2A5B"],
  [/fresa|frutilla|frambuesa|cereza/i, "#E8475F"],
  [/mango|durazno|maracuy[aá]|naranja|papaya/i, "#F6A93B"],
  [/naranjilla|lulo|taxo|tomate de [aá]rbol/i, "#E8B23A"],
  [/banana|guineo|pi[nñ]a|lim[oó]n/i, "#F5D76E"],
  [/kiwi|menta|pistacho|aguacate/i, "#8DB600"],
  [/coco|guan[aá]bana|vainilla|leche|crema|chantilly|yogur|queso/i, "#FFF3DC"],
  [/granola|galleta|cono|waffle|barquillo|pan|avena|man[ií]/i, "#C89B5A"],
  [/caramelo|manjar|dulce de leche|miel/i, "#C7782E"],
  [/hielo|granizado|agua/i, "#CDEBF7"],
  [/fruta/i, "#F28C5B"],
];
const FALLBACK = ["#F7A9CB", "#F5CE3E", "#6BC4E8", "#E81F76", "#EAD8C6"];

export function ingredientColor(name: string, index: number): string {
  return COLORS.find(([re]) => re.test(name))?.[1] ?? FALLBACK[index % FALLBACK.length];
}

export function formatQty(qty: number, unit: "g" | "ml" | "unidad"): string {
  if (unit === "unidad") return qty === 1 ? "1 unidad" : `${qty} unidades`;
  return `${qty} ${unit}`;
}
