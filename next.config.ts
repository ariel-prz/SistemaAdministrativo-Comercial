import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Política de contenido. Sin nonces (las páginas son dinámicas y no cargan scripts de terceros):
 * los scripts inline de Next requieren 'unsafe-inline'. vercel.live = barra de comentarios de los previews.
 * Las fuentes de next/font se sirven desde el propio dominio.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://vercel.live`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https://*.public.blob.vercel-storage.com https://vercel.live https://vercel.com",
  // Videos de producto servidos desde Vercel Blob.
  "media-src 'self' https://*.public.blob.vercel-storage.com",
  "font-src 'self' data: https://vercel.live",
  "connect-src 'self' https://vercel.live wss://ws-us3.pusher.com",
  "frame-src https://vercel.live",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

export const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // Cache Components queda apagado: casi todo el sistema lee datos vivos de Turso
  // y la sesión por cookie. Renderizado dinámico clásico = menos sorpresas en 72 h.
  poweredByHeader: false,
  images: {
    // Fotos de productos y promociones subidas a Vercel Blob.
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Las respuestas de la API traen datos de sesión: nunca en caché compartida.
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
