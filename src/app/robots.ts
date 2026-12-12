import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/** El panel, el POS y la API no se indexan. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/pos", "/api/", "/login"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
