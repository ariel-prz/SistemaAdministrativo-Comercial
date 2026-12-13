"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui/cn";
import { Logo } from "@/components/ui/Logo";

const LINKS = [
  { href: "/", label: "Inicio" },
  { href: "/menu", label: "Menú" },
  { href: "/promociones", label: "Promociones" },
  { href: "/arma-tu-helado", label: "Arma tu helado" },
  { href: "/dulce-historia", label: "Dulce historia" },
];

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b border-cafe-100/70 bg-crema/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="La Rosinelda, inicio">
          <Logo size={48} priority />
          <span className="hidden font-display text-xl text-cafe-700 sm:inline">La Rosinelda</span>
        </Link>
        <nav aria-label="Principal" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={path === l.href ? "page" : undefined}
                  className={cn(
                    "rounded-full px-4 py-2.5 text-sm font-semibold text-cafe-700 transition hover:bg-rosa-50",
                    path === l.href && "bg-rosa-50 text-rosa-700",
                  )}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/login" className="rounded-full px-4 py-2.5 text-sm font-semibold text-cafe-500 hover:bg-cafe-50 hover:text-cafe-700">
          Ingresar
        </Link>
      </div>
      {/* En el celular la navegación es una fila deslizable. */}
      <nav aria-label="Principal" className="md:hidden">
        <ul className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none]">
          {LINKS.map((l) => (
            <li key={l.href} className="shrink-0">
              <Link
                href={l.href}
                aria-current={path === l.href ? "page" : undefined}
                className={cn("block rounded-full px-4 py-2.5 text-sm font-semibold text-cafe-700", path === l.href && "bg-rosa-600 text-white")}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
