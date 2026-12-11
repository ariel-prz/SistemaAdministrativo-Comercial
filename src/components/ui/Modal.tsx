"use client";

import { useEffect, useRef } from "react";
import { cn } from "./cn";

/** Diálogo nativo: foco atrapado, Esc para cerrar y fondo inerte sin librerías. */
export function Modal({
  open,
  onClose,
  title,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Cerrar desde el código (open=false) no debe disparar onClose: solo Esc, la X o el fondo.
  const closingFromProp = useRef(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) {
      closingFromProp.current = true;
      d.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={() => {
        if (closingFromProp.current) closingFromProp.current = false;
        else onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="modal-title"
      className={cn(
        "m-auto w-[min(100%-2rem,40rem)] rounded-[var(--radius-card)] bg-white p-0 text-cafe-900 shadow-2xl",
        "backdrop:bg-cafe-900/40 backdrop:backdrop-blur-sm open:animate-[pop_160ms_ease-out]",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-cafe-100 px-6 py-4">
        <h2 id="modal-title" className="text-xl font-semibold">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="grid size-9 place-items-center rounded-full text-cafe-500 hover:bg-cafe-50"
        >
          ✕
        </button>
      </div>
      <div className="max-h-[75dvh] overflow-y-auto px-6 py-5">{open && children}</div>
    </dialog>
  );
}
