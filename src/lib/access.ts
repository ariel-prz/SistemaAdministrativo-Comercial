/**
 * Qué rol entra a qué pantalla. Lo usan el proxy y el menú del panel.
 * La API valida aparte con requireRole: esto solo protege pantallas.
 */
import type { Role } from "@/db/schema";

export const NAV_GROUPS = ["Ventas", "Productos", "Administración"] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

export type NavItem = {
  href: string;
  label: string;
  roles: readonly Role[];
  readOnlyFor?: readonly Role[];
  /** Sin grupo = va arriba, suelto (el Panel). */
  group?: NavGroup;
};

// En el orden del menú: agrupado para que 11 opciones se lean como 3 temas.
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/admin", label: "Panel", roles: ["admin"] },
  { href: "/pos", label: "Punto de venta", roles: ["admin", "cajero"], group: "Ventas" },
  { href: "/pos/caja", label: "Caja", roles: ["admin", "cajero"], group: "Ventas" },
  { href: "/pos/cocina", label: "Cocina", roles: ["admin", "cajero"], group: "Ventas" },
  { href: "/admin/facturas", label: "Facturas", roles: ["admin", "cajero"], readOnlyFor: ["cajero"], group: "Ventas" },
  { href: "/admin/puntos", label: "Puntos", roles: ["admin", "cajero"], readOnlyFor: ["cajero"], group: "Ventas" },
  { href: "/admin/catalogo", label: "Catálogo", roles: ["admin", "cajero"], group: "Productos" },
  { href: "/admin/inventario", label: "Inventario", roles: ["admin", "cajero"], readOnlyFor: ["cajero"], group: "Productos" },
  { href: "/admin/promociones", label: "Promociones", roles: ["admin"], group: "Productos" },
  { href: "/admin/contabilidad", label: "Contabilidad", roles: ["admin"], group: "Administración" },
  { href: "/admin/auditoria", label: "Auditoría", roles: ["admin"], group: "Administración" },
  { href: "/admin/ajustes", label: "Ajustes", roles: ["admin"], group: "Administración" },
];

/** Pantalla de inicio de cada rol después del login. */
export const HOME_BY_ROLE: Record<Role, string> = { admin: "/admin", cajero: "/pos" };

/** Prefijos protegidos y los roles que los pueden abrir. El más específico gana. */
const RULES: { prefix: string; roles: readonly Role[] }[] = [
  ...NAV_ITEMS.filter((i) => i.href !== "/admin").map((i) => ({ prefix: i.href, roles: i.roles })),
  { prefix: "/admin", roles: ["admin"] },
];

export function isProtectedPath(pathname: string): boolean {
  return pathname === "/pos" || pathname.startsWith("/pos/") || pathname === "/admin" || pathname.startsWith("/admin/");
}

export function canAccess(role: Role, pathname: string): boolean {
  const match = RULES.filter((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)).sort(
    (a, b) => b.prefix.length - a.prefix.length,
  )[0];
  return match ? match.roles.includes(role) : true;
}

export function navFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((i) => i.roles.includes(role));
}

/** Evita redirecciones abiertas: solo rutas internas. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}
