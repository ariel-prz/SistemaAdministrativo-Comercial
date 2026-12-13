import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { navFor } from "@/lib/access";
import type { SessionUser } from "@/server/session";
import { LogoutButton } from "./LogoutButton";
import { MobileNav } from "./MobileNav";
import { PanelNav } from "./PanelNav";

const ROLE_LABEL = { admin: "Administrador", cajero: "Cajero" } as const;

/**
 * Desde 1280 px (laptop): barra lateral fija con el menú agrupado.
 * Debajo (celular, tablet y ventanas angostas): barra superior con un botón que abre el menú.
 */
export function PanelShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const items = navFor(user.role);
  const readOnly = items.filter((i) => i.readOnlyFor?.includes(user.role)).map((i) => i.href);
  const home = user.role === "admin" ? "/admin" : "/pos";
  return (
    // minmax(0,1fr): sin esto, una fila ancha (pestañas, tablas) estira la columna y la página se sale de la ventana.
    <div className="min-h-dvh xl:grid xl:grid-cols-[15rem_minmax(0,1fr)] print:block">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-cafe-100 bg-white/90 px-4 py-2.5 backdrop-blur sm:px-6 xl:hidden print:hidden">
        <Link href={home} className="flex shrink-0 items-center gap-2.5">
          <Logo size={36} />
          <span className="hidden font-display text-lg text-cafe-700 sm:inline">Rosinelda</span>
        </Link>
        <MobileNav items={items} readOnly={readOnly} userName={user.name} roleLabel={ROLE_LABEL[user.role]} />
      </header>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-cafe-100 bg-white/90 px-4 py-6 backdrop-blur xl:flex print:hidden">
        <Link href={home} className="mb-6 flex items-center gap-3 px-2">
          <Logo size={44} />
          <span className="font-display text-lg text-cafe-700">Rosinelda</span>
        </Link>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          <PanelNav items={items} readOnly={readOnly} />
        </div>
        <div className="mt-4 border-t border-cafe-100 px-2 pt-4">
          <p className="text-sm font-semibold text-cafe-700">{user.name}</p>
          <p className="mb-3 text-xs text-cafe-500">{ROLE_LABEL[user.role]}</p>
          <LogoutButton />
        </div>
      </aside>

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 2xl:px-10 2xl:py-10 print:p-0">{children}</main>
    </div>
  );
}
