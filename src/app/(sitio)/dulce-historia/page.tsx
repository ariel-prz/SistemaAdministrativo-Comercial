import type { Metadata } from "next";
import Link from "next/link";
import { VisitSection } from "@/components/site/VisitSection";
import { buttonClass } from "@/components/ui/Button";
import { BUSINESS } from "@/lib/business";

export const metadata: Metadata = {
  title: "Dulce historia",
  description: `La historia de ${BUSINESS.name}: heladería, cafetería y frutería en ${BUSINESS.city} desde ${BUSINESS.since}, en la ciudad del helado de paila.`,
};

/**
 * Solo hechos con fuente. Si aparece información nueva (fundadores, fotos, anécdotas),
 * se agrega aquí con su fuente; nunca se inventan fechas ni nombres.
 */
const SOURCES = {
  marca: { label: "Manual de marca de La Rosinelda (material oficial del local)" },
  elComercio: {
    label: "El Comercio: «Imbabura es el paraíso de los helados tradicionales y exóticos»",
    href: "https://www.elcomercio.com/actualidad/ecuador/imbabura-paraiso-helados-tradicionales-exoticos.html",
  },
  forbes: {
    label: "Forbes Ecuador: «Momalía, la tradición de Rosalía Suárez se transforma 126 años después» (2022)",
    href: "https://www.forbes.com.ec/lifestyle/momalia-tradicion-rosalia-suarez-transforma-126-anos-despues-n19714",
  },
} as const;

type SourceKey = keyof typeof SOURCES;
const ORDER: SourceKey[] = ["marca", "elComercio", "forbes"];
const ref = (k: SourceKey) => ORDER.indexOf(k) + 1;

const TIMELINE: { year: string; title: string; text: string; sources: SourceKey[] }[] = [
  {
    year: "1896",
    title: "Ibarra empieza a hacer helado de paila",
    text: "Rosalía Suárez comienza a preparar helados en Ibarra, en una paila de bronce que se gira sobre hielo y sal en grano. Desde entonces el helado de paila es uno de los dulces preferidos de la ciudad.",
    sources: ["elComercio", "forbes"],
  },
  {
    year: String(BUSINESS.since),
    title: "Abre La Rosinelda",
    text: "La Rosinelda abre sus puertas como heladería, cafetería y frutería, con una idea que mantiene hasta hoy: producto natural y de alta calidad.",
    sources: ["marca"],
  },
  {
    year: "Hoy",
    title: "Fruta escogida a mano",
    text: "Los helados se preparan de forma artesanal, con frutas frescas escogidas meticulosamente.",
    sources: ["marca"],
  },
];

export default function DulceHistoriaPage() {
  return (
    <>
      <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
        <p className="text-sm font-semibold text-rosa-700">Desde {BUSINESS.since} · {BUSINESS.city}</p>
        <h1 className="mt-1 text-4xl font-semibold">Dulce historia</h1>
        <p className="mt-4 text-lg leading-relaxed text-cafe-700">
          {BUSINESS.name} es una heladería, cafetería y frutería icónica y tradicional de {BUSINESS.city}, que abre sus
          puertas desde {BUSINESS.since} para ofrecer un producto natural y de alta calidad.
          <Ref k="marca" />
        </p>

        <ol className="mt-10 space-y-8 border-l-2 border-rosa-100 pl-6" aria-label="Línea de tiempo">
          {TIMELINE.map((t) => (
            <li key={t.year} className="relative">
              <span aria-hidden className="absolute top-1.5 -left-[33px] size-4 rounded-full border-2 border-white bg-rosa-600 shadow-suave" />
              <p className="font-display text-2xl font-semibold text-rosa-700">{t.year}</p>
              <h2 className="mt-1 font-sans text-xl font-semibold text-cafe-900">{t.title}</h2>
              <p className="mt-2 leading-relaxed text-cafe-700">
                {t.text}
                {t.sources.map((s) => (
                  <Ref key={s} k={s} />
                ))}
              </p>
            </li>
          ))}
        </ol>

        <section aria-labelledby="natural-title" className="mt-12 rounded-[var(--radius-card)] bg-white p-6 shadow-suave sm:p-8">
          <h2 id="natural-title" className="text-2xl font-semibold">Lo que no ha cambiado</h2>
          <p className="mt-3 leading-relaxed text-cafe-700">
            Productos 100 % naturales, con ingredientes frescos, nutritivos y sabrosos.
            <Ref k="marca" /> Así nos sumamos a una ciudad que lleva más de un siglo haciendo helados.
            <Ref k="elComercio" />
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/menu" className={buttonClass("primary", "md")}>Ver el menú</Link>
            <a href={BUSINESS.whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "md")}>
              ¿Tienes un recuerdo de La Rosinelda? Cuéntanos
            </a>
          </div>
        </section>

        <section aria-labelledby="fuentes-title" className="mt-10">
          <h2 id="fuentes-title" className="font-sans text-sm font-semibold text-cafe-500">Fuentes</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-cafe-500">
            {ORDER.map((k) => {
              const s = SOURCES[k];
              return (
                <li key={k} id={`fuente-${ref(k)}`}>
                  {"href" in s ? (
                    <a href={s.href} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                      {s.label}
                    </a>
                  ) : (
                    s.label
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <VisitSection />
    </>
  );
}

function Ref({ k }: { k: SourceKey }) {
  const n = ref(k);
  return (
    <sup className="ml-0.5">
      <a href={`#fuente-${n}`} aria-label={`Fuente ${n}`} className="text-rosa-700 no-underline hover:underline">
        [{n}]
      </a>
    </sup>
  );
}
