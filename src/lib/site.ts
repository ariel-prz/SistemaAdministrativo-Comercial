/**
 * URL pública del sitio, para canónicas, Open Graph, sitemap y datos estructurados.
 * En Vercel se puede fijar con NEXT_PUBLIC_SITE_URL cuando haya dominio propio.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://sistemaadministrativo-comercial.vercel.app").replace(/\/+$/, "");

export const absoluteUrl = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
