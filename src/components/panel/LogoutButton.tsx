"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/components/ui/cn";

export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await fetch("/api/auth/logout", { method: "POST" });
        router.replace("/login");
        router.refresh();
      }}
      className={cn("text-sm font-semibold text-cafe-500 hover:text-rosa-600 disabled:opacity-60", className)}
    >
      {pending ? "Saliendo…" : "Cerrar sesión"}
    </button>
  );
}
