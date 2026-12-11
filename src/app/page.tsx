import Image from "next/image";
import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";

// Portada provisional: el sitio promocional completo (catálogo y promociones desde la base) va en su bloque.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-6 py-8">
      <header className="flex items-center justify-between">
        <Logo size={56} priority />
        <Link href="/login" className={buttonClass("secondary")}>
          Ingresar
        </Link>
      </header>
      <section className="my-auto py-12 text-center">
        <h1 className="text-4xl font-semibold sm:text-6xl">El placer de saborear</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-cafe-500">
          Helados de paila 100 % naturales, frutas y café en Ibarra desde 1988.
        </p>
        <div className="relative mx-auto mt-10 aspect-[2000/761] w-full overflow-hidden rounded-[var(--radius-card)] shadow-suave">
          <Image src="/brand/portada.webp" alt="Copas, helados de palo, waffles y granizados de La Rosinelda" fill priority sizes="(min-width: 1152px) 1104px, 100vw" className="object-cover" />
        </div>
      </section>
    </main>
  );
}
