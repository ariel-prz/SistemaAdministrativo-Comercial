import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";
import { getContainer } from "@/server/container";

export const dynamic = "force-dynamic";

/** Páginas públicas: inicio, menú, promociones, "Arma tu helado", Dulce historia y una por producto activo. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/menu"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/promociones"), changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/arma-tu-helado"), changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/dulce-historia"), changeFrequency: "monthly", priority: 0.5 },
  ];
  try {
    const items = await getContainer().productPages.listWithSlugs();
    return [
      ...fixed,
      ...items.map(({ product, slug }) => ({
        url: absoluteUrl(`/menu/${slug}`),
        lastModified: product.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ];
  } catch (e) {
    // Sin base disponible, el sitemap sale igual con las páginas fijas.
    console.error("[sitemap] no se pudieron leer los productos", e);
    return fixed;
  }
}
