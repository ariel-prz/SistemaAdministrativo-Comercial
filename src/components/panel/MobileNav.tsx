"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { NavItem } from "@/lib/access";
import { LogoutButton } from "./LogoutButton";
import { currentItem, PanelNav } from "./PanelNav";

/**
 * Celular y tablet: un botón con la sección actual abre el menú agrupado en un
 * panel lateral (dialog nativo: Esc, foco atrapado y fondo inerte).
 */
export function MobileNav({ items, readOnly, userName, roleLabel }: { items: NavItem[]; readOnly: string[]; userName: string; roleLabel: string }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const label = currentItem(items, pathname)?.label ?? "Menú";

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex min-w-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-cafe-700 ring-1 ring-cafe-100 hover:bg-rosa-50"
      >
        <svg aria-hidden viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M3 5h14M3 10h14M3 15h14" />
        </svg>
        <span className="truncate">{label}</span>
      </button>

      <dialog
        ref={ref}
        aria-label="Menú del panel"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === ref.current && setOpen(false)}
        className="m-0 h-dvh max-h-none w-[min(20rem,85vw)] max-w-none bg-white p-0 shadow-2xl backdrop:bg-cafe-900/40 open:animate-[drawer_180ms_ease-out]"
      >
        <div className="flex h-full flex-col px-4 py-5">
          <div className="mb-5 flex items-center justify-between px-2">
            <div>
              <p className="text-sm font-semibold text-cafe-700">{userName}</p>
              <p className="text-xs text-cafe-500">{roleLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar menú"
              className="grid size-10 place-items-center rounded-full text-cafe-700 hover:bg-rosa-50"
            >
              <svg aria-hidden viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <PanelNav items={items} readOnly={readOnly} onNavigate={() => setOpen(false)} />
          </div>
          <div className="border-t border-cafe-100 px-2 pt-4">
            <LogoutButton />
          </div>
        </div>
      </dialog>
    </>
  );
}
