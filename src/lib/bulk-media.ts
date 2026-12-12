import { Slug } from "@/domain/Slug";

/**
 * Carga en lote de videos de producto: empareja archivos <slug>.mp4|webm
 * con su póster <slug>.webp|jpg|png y con el producto de ese slug.
 */
export type BulkFile = { name: string; type: string };

export type BulkMatch<F extends BulkFile> = {
  slug: string;
  productId: number;
  productName: string;
  video: F;
  poster: F | null;
};

export type BulkPlan<F extends BulkFile> = {
  matches: BulkMatch<F>[];
  /** Slugs con video que no tienen producto activo (ej. un producto que aún no está en el catálogo). */
  unmatched: string[];
};

const VIDEO = /^video\/(mp4|webm)$/;
const IMAGE = /^image\/(webp|jpeg|png)$/;

/** "Copa Mix.MP4" → "copa-mix": el nombre sin extensión, con la misma regla que las URLs. */
export function fileSlug(name: string): string {
  return Slug.from(name.replace(/\.[^.]+$/, ""));
}

export function planBulkVideos<F extends BulkFile>(
  files: readonly F[],
  products: ReadonlyMap<string, { id: number; name: string }>,
): BulkPlan<F> {
  const videos = new Map<string, F>();
  const posters = new Map<string, F>();
  for (const f of files) {
    const slug = fileSlug(f.name);
    if (!slug) continue;
    if (VIDEO.test(f.type)) {
      // Si llegan MP4 y WEBM del mismo producto, gana el MP4 (lo reproduce todo navegador).
      const prev = videos.get(slug);
      if (!prev || f.type === "video/mp4") videos.set(slug, f);
    } else if (IMAGE.test(f.type) && !posters.has(slug)) {
      posters.set(slug, f);
    }
  }
  const matches: BulkMatch<F>[] = [];
  const unmatched: string[] = [];
  for (const [slug, video] of [...videos].sort(([a], [b]) => a.localeCompare(b))) {
    const p = products.get(slug);
    if (!p) unmatched.push(slug);
    else matches.push({ slug, productId: p.id, productName: p.name, video, poster: posters.get(slug) ?? null });
  }
  return { matches, unmatched };
}
