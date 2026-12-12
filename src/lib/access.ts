/**
 * Qué rol entra a qué pantalla. Lo usan el proxy y el menú del panel.
 * La API valida aparte con requireRole: esto solo protege pantallas.
 */
import type { Role } from "@/db/schema";

export type NavItem = { href: string; label: string; roles: readonly Role[]; readOnlyFor?: readonly Role[] };

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/admin", label: "Panel", roles: ["admin"] },
  { href: "/pos", label: "Punto de venta", roles: ["admin", "cajero"] },
  { href: "/pos/caja", label: "Caja", roles: ["admin", "cajero"] },
  { href: "/admin/catalogo", label: "Catálogo", roles: ["admin", "cajero"] },
  { href: "/admin/inventario", label: "Inventario", roles: ["admin", "cajero"], readOnlyFor: ["cajero"] },
  { href: "/admin/facturas", label: "Facturas", roles: ["admin", "cajero"], readOnlyFor: ["cajero"] },
  { href: "/admin/contabilidad", label: "Contabilidad", roles: ["admin"] },
  { href: "/admin/promociones", label: "Promociones", roles: ["admin"] },
  { href: "/admin/ajustes", label: "Ajustes", roles: ["admin"] },
  { href: "/admin/auditoria", label: "Auditoría", roles: ["admin"] },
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
