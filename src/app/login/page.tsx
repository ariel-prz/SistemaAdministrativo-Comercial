import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/ui/Logo";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section
        className="hidden flex-col items-center justify-center gap-8 bg-[#ea1974] p-12 lg:flex"
        aria-hidden="true"
      >
        <Image src="/brand/logo-rosinelda.png" alt="" width={360} height={360} priority />
        <p className="max-w-sm text-center font-display text-3xl leading-tight text-white">
          El placer de saborear, desde 1988.
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          {/* Salida visible para quien llegó aquí desde el sitio y no es del personal. */}
          <Link
            href="/"
            className="-ml-3 mb-6 inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-cafe-700 transition hover:bg-rosa-50 hover:text-rosa-700"
          >
            <span aria-hidden>←</span>
            Volver al sitio
          </Link>
          <Link href="/" className="mb-8 flex w-fit items-center gap-3" tabIndex={-1}>
            <Logo size={64} priority />
            <span className="sr-only">La Rosinelda, inicio</span>
          </Link>
          <h1 className="text-3xl font-semibold">Bienvenido</h1>
          <p className="mt-2 mb-8 text-cafe-500">Ingresa para abrir caja o administrar la heladería.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
