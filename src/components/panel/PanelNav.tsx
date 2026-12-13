"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui/cn";
import type { NavItem } from "@/lib/access";

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

export function PanelNav({ items, readOnly }: { items: NavItem[]; readOnly: string[] }) {
  const pathname = usePathname();
  // Solo se marca la entrada más específica (/pos/caja no marca también /pos).
  const current = items
    .filter((i) => isActive(pathname, i.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label="Secciones" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {items.map((item) => {
        const active = item.href === current;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center justify-between gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition",
              active ? "bg-rosa-600 text-white shadow-suave" : "text-cafe-700 hover:bg-rosa-50",
            )}
          >
            {item.label}
            {readOnly.includes(item.href) && (
              <span className={cn("rounded-full px-2 py-0.5 text-xs", active ? "bg-white/20" : "bg-cafe-50 text-cafe-500")}>
                consulta
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
