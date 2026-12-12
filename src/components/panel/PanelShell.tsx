import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { navFor } from "@/lib/access";
import type { SessionUser } from "@/server/session";
import { LogoutButton } from "./LogoutButton";
import { PanelNav } from "./PanelNav";

const ROLE_LABEL = { admin: "Administrador", cajero: "Cajero" } as const;

export function PanelShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const items = navFor(user.role);
  const readOnly = items.filter((i) => i.readOnlyFor?.includes(user.role)).map((i) => i.href);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr] print:block">
      <aside className="print:hidden sticky top-0 z-10 border-b border-cafe-100 bg-white/90 px-4 py-3 backdrop-blur lg:h-dvh lg:border-r lg:border-b-0 lg:px-5 lg:py-6">
        <div className="flex items-center justify-between gap-3 lg:mb-8 lg:flex-col lg:items-start">
          <Link href={user.role === "admin" ? "/admin" : "/pos"} className="flex items-center gap-3">
            <Logo size={44} />
            <span className="font-display text-lg text-cafe-700">Rosinelda</span>
          </Link>
          <div className="text-right lg:hidden">
            <LogoutButton />
          </div>
        </div>
        <div className="mt-3 lg:mt-0">
          <PanelNav items={items} readOnly={readOnly} />
        </div>
        <div className="mt-auto hidden border-t border-cafe-100 pt-4 lg:absolute lg:right-5 lg:bottom-6 lg:left-5 lg:block">
          <p className="text-sm font-semibold text-cafe-700">{user.name}</p>
          <p className="mb-3 text-xs text-cafe-500">{ROLE_LABEL[user.role]}</p>
          <LogoutButton />
        </div>
      </aside>
      <main className="px-4 py-6 sm:px-6 lg:px-10 lg:py-10 print:p-0">{children}</main>
    </div>
  );
}
