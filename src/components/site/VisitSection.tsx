import { BUSINESS } from "@/lib/business";

/** Dirección, horario y contacto del local. Se usa en el inicio (#visitanos) y en Dulce historia. */
export function VisitSection({ id = "visitanos" }: { id?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mx-auto max-w-6xl scroll-mt-28 px-4 pt-14 sm:px-6">
      <h2 id={`${id}-title`} className="text-3xl font-semibold">Visítanos</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-3">
        <InfoCard title="Dirección">
          <p>{BUSINESS.street}</p>
          <p>{BUSINESS.city}, Ecuador</p>
          <a href={BUSINESS.mapsHref} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-semibold text-rosa-700 underline-offset-4 hover:underline">
            Cómo llegar
          </a>
        </InfoCard>
        <InfoCard title="Horario">
          <p>{BUSINESS.hours}</p>
        </InfoCard>
        <InfoCard title="Pedidos y consultas">
          <a href={BUSINESS.whatsappHref} target="_blank" rel="noopener noreferrer" className="font-semibold text-rosa-700 underline-offset-4 hover:underline">
            WhatsApp {BUSINESS.whatsappDisplay}
          </a>
          <p className="mt-1">
            <a href={BUSINESS.phoneHref} className="underline-offset-4 hover:underline">Teléfono {BUSINESS.phoneDisplay}</a>
          </p>
        </InfoCard>
      </div>
    </section>
  );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] bg-white p-6 text-cafe-700 shadow-suave">
      <h3 className="mb-2 font-sans text-sm font-semibold text-cafe-500">{title}</h3>
      {children}
    </div>
  );
}
