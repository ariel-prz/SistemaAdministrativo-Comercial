"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { safeNext } from "@/lib/access";

type ApiError = { error?: { message?: string; details?: { path: (string | number)[]; message: string }[] } };

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setFieldErrors({});
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      const data = (await res.json()) as ApiError & { home?: string };
      if (!res.ok) {
        const fe: Record<string, string> = {};
        const det = data.error?.details;
        if (Array.isArray(det)) for (const d of det) fe[String(d.path[0])] = d.message;
        setFieldErrors(fe);
        setError(Object.keys(fe).length ? null : (data.error?.message ?? "No se pudo iniciar sesión"));
        setPending(false);
        return;
      }
      router.replace(safeNext(params.get("next")) ?? data.home ?? "/");
      router.refresh();
    } catch {
      setError("Sin conexión. Revisa tu internet e intenta de nuevo.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <Field
        label="Correo"
        name="email"
        type="email"
        autoComplete="username"
        inputMode="email"
        placeholder="cajero@rosinelda.demo"
        required
        error={fieldErrors.email}
      />
      <Field
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={fieldErrors.password}
      />
      <div aria-live="polite" className="min-h-6">
        {error && <p className="rounded-xl bg-rosa-50 px-4 py-3 text-sm font-medium text-rosa-700">{error}</p>}
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
