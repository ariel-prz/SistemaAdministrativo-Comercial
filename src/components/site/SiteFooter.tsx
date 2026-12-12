import Link from "next/link";
import { BUSINESS } from "@/lib/business";

export function SiteFooter() {
  return (
    <footer className="mt-20 bg-cafe-900 text-cafe-50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="font-display text-2xl text-white">{BUSINESS.name}</p>
          <p className="mt-2 text-sm text-cafe-100">{BUSINESS.kind} en {BUSINESS.city} desde {BUSINESS.since}.</p>
        </div>
        <address className="text-sm not-italic text-cafe-100">
          <p className="font-semibold text-white">Dónde estamos</p>
          <p className="mt-2">{BUSINESS.street}</p>
          <p>{BUSINESS.city}, Ecuador</p>
          <p className="mt-2">{BUSINESS.hours}</p>
        </address>
        <div className="text-sm">
          <p className="font-semibold text-white">Escríbenos</p>
          <ul className="mt-2 space-y-1.5 text-cafe-100">
            <li><a className="underline-offset-4 hover:text-white hover:underline" href={BUSINESS.whatsappHref} target="_blank" rel="noopener noreferrer">WhatsApp {BUSINESS.whatsappDisplay}</a></li>
            <li><a className="underline-offset-4 hover:text-white hover:underline" href={BUSINESS.phoneHref}>Teléfono {BUSINESS.phoneDisplay}</a></li>
            <li><a className="underline-offset-4 hover:text-white hover:underline" href={BUSINESS.facebookHref} target="_blank" rel="noopener noreferrer">Facebook</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-4 text-xs text-cafe-100 sm:px-6">
          <span>© {new Date().getFullYear()} {BUSINESS.name}. Precios con IVA incluido.</span>
          <Link href="/login" className="hover:text-white">Acceso del personal</Link>
        </p>
      </div>
    </footer>
  );
}
