import type { Metadata, Viewport } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// Myriad Pro y Harrington (fuentes de marca) no son libres: Source Sans 3 es la
// alternativa abierta más cercana a Myriad; Fraunces da el aire clásico de los títulos.
const body = Source_Sans_3({ variable: "--font-body", subsets: ["latin"], display: "swap" });
const display = Fraunces({ variable: "--font-display-face", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  // Base de las URLs relativas en canónicas y Open Graph.
  metadataBase: new URL(SITE_URL),
  title: { default: "La Rosinelda · Heladería, frutería y cafetería", template: "%s · La Rosinelda" },
  description: "Helados y fruta natural, hechos a mano en Ibarra desde 1988. Heladería, cafetería y frutería en Bartolomé García y Teodoro Gómez.",
};

export const viewport: Viewport = { themeColor: "#e81f76" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-EC" className={`${body.variable} ${display.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
