"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui/cn";
import { NAV_GROUPS, type NavItem } from "@/lib/access";

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Solo se marca la entrada más específica (/pos/caja no marca también /pos). */
export function currentItem(items: readonly NavItem[], pathname: string): NavItem | undefined {
  return items.filter((i) => isActive(pathname, i.href)).sort((a, b) => b.href.length - a.href.length)[0];
}

/** Menú del panel en grupos (Ventas, Productos, Administración). Lo usan la barra lateral y el menú del celular. */
export function PanelNav({ items, readOnly, onNavigate }: { items: NavItem[]; readOnly: string[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const current = currentItem(items, pathname)?.href;
  const sections = [
    { title: null, items: items.filter((i) => !i.group) },
    ...NAV_GROUPS.map((g) => ({ title: g, items: items.filter((i) => i.group === g) })),
  ].filter((s) => s.items.length > 0);

  return (
    <nav aria-label="Secciones" className="space-y-5">
      {sections.map((s) => (
        <div key={s.title ?? "inicio"}>
          {s.title && <p className="mb-1.5 px-4 text-xs font-semibold tracking-wide text-cafe-500 uppercase">{s.title}</p>}
          <ul className="space-y-0.5">
            {s.items.map((item) => {
              const active = item.href === current;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-full px-4 py-2 text-sm font-semibold transition",
                      active ? "bg-rosa-600 text-white shadow-suave" : "text-cafe-700 hover:bg-rosa-50",
                    )}
                  >
                    {item.label}
                    {readOnly.includes(item.href) && (
                      <span className={cn("rounded-full px-2 py-0.5 text-xs", active ? "bg-white/20" : "bg-cafe-50 text-cafe-500")}>consulta</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
