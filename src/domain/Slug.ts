/**
 * Slugs para las URLs públicas (/menu/copa-rosinelda).
 * Se derivan del nombre: no hay columna que mantener y el enlace siempre
 * coincide con lo que dice el menú.
 */
export class Slug {
  /** "Copa Piña & Coco" -> "copa-pina-coco". Devuelve "" si no queda nada útil. */
  static from(text: string): string {
    return text
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/ñ/g, "n")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "");
  }

  /**
   * Asigna un slug único a cada elemento. Gana el de menor id; los repetidos
   * (o los nombres sin letras) llevan el id al final para no chocar.
   */
  static assign<T extends { id: number; name: string }>(items: readonly T[]): Map<number, string> {
    const taken = new Set<string>();
    const out = new Map<number, string>();
    for (const item of [...items].sort((a, b) => a.id - b.id)) {
      const base = Slug.from(item.name) || "producto";
      const slug = taken.has(base) ? `${base}-${item.id}` : base;
      taken.add(slug);
      out.set(item.id, slug);
    }
    return out;
  }
}
