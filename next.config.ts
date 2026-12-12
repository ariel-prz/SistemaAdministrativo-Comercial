import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components queda apagado: casi todo el sistema lee datos vivos de Turso
  // y la sesión por cookie. Renderizado dinámico clásico = menos sorpresas en 72 h.
  images: {
    // Fotos de productos y promociones subidas a Vercel Blob.
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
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
