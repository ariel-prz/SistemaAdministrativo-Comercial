import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { VisitSection } from "@/components/site/VisitSection";
import { buttonClass } from "@/components/ui/Button";
import { BUSINESS } from "@/lib/business";

export const metadata: Metadata = {
  title: "Dulce historia",
  description: `La historia de ${BUSINESS.name}: heladería, cafetería y frutería en ${BUSINESS.city} desde ${BUSINESS.since}, fundada por Rosinelda con helados de palo.`,
};

/**
 * Solo hechos con fuente. Si aparece información nueva (fundadores, fotos, anécdotas),
 * se agrega aquí con su fuente; nunca se inventan fechas ni nombres.
 */
const SOURCES = {
  rosinelda: { label: "Testimonio de Rosinelda, la persona detrás del local" },
  marca: { label: "Manual de marca de La Rosinelda (material oficial del local)" },
  elComercio: {
    label: "El Comercio: «Imbabura es el paraíso de los helados tradicionales y exóticos»",
    href: "https://www.elcomercio.com/actualidad/ecuador/imbabura-paraiso-helados-tradicionales-exoticos.html",
  },
} as const;

type SourceKey = keyof typeof SOURCES;
const ORDER: SourceKey[] = ["rosinelda", "marca", "elComercio"];
const ref = (k: SourceKey) => ORDER.indexOf(k) + 1;

const TIMELINE: { year: string; title: string; text: string; sources: SourceKey[] }[] = [
  {
    year: "1896",
    title: "Ibarra, ciudad de helados",
    text: "Rosalía Suárez empieza a preparar helados de paila en Ibarra, girando una paila de bronce sobre hielo y sal en grano. Desde entonces el helado es uno de los dulces preferidos de la ciudad.",
    sources: ["elComercio"],
  },
  {
    year: String(BUSINESS.since),
    title: "De San Gabriel a Ibarra, con helados de palo",
    text: "Rosinelda llega desde San Gabriel a Ibarra y empieza vendiendo helados de palo. Mientras ella trabajaba, sus hijos le ayudaban a venderlos. En esa Ibarra había carretas, muy pocos carros y muy pocas casas.",
    sources: ["rosinelda"],
  },
  {
    year: "Con los años",
    title: "Crecer sin dejar de mejorar",
    text: "La familia ha ido ampliando, innovando y mejorando sus instalaciones para perfeccionarse cada día.",
    sources: ["rosinelda"],
  },
  {
    year: "Hoy",
    title: "El mismo lugar, ahora en el centro",
    text: "El sitio al que Rosinelda llegó en 1988 es hoy el centro de Ibarra. Seguimos usando fruta de primera calidad, escogida meticulosamente y preparada de forma artesanal.",
    sources: ["rosinelda", "marca"],
  },
];

export default function DulceHistoriaPage() {
  return (
    <>
      <div className="mx-auto max-w-5xl px-4 pt-10 sm:px-6">
        <p className="text-sm font-semibold text-rosa-700">Desde {BUSINESS.since} · {BUSINESS.city}</p>
        <h1 className="mt-1 text-4xl font-semibold">Dulce historia</h1>

        <div className="mt-6 grid items-center gap-8 md:grid-cols-[1.1fr_1fr]">
          <figure>
            <Image
              src="/historia/rosinelda.webp"
              alt="Rosinelda, sentada en su local junto a una mesa con un café"
              width={1134}
              height={630}
              priority
              sizes="(min-width: 768px) 540px, 100vw"
              className="w-full rounded-[var(--radius-card)] shadow-suave"
            />
            <figcaption className="mt-2 text-sm text-cafe-500">Rosinelda, la persona detrás de todo.</figcaption>
          </figure>
          <div>
            <p className="text-lg leading-relaxed text-cafe-700">
              {BUSINESS.name} empezó con Rosinelda vendiendo helados de palo y sus hijos ayudándole a venderlos. Desde{" "}
              {BUSINESS.since}, esa idea creció hasta ser una heladería, cafetería y frutería icónica de {BUSINESS.city}, con
              un producto natural y de alta calidad.
              <Ref k="rosinelda" />
              <Ref k="marca" />
            </p>
          </div>
        </div>

        <ol className="mx-auto mt-12 max-w-3xl space-y-8 border-l-2 border-rosa-100 pl-6" aria-label="Línea de tiempo">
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

        <section aria-labelledby="natural-title" className="mx-auto mt-12 max-w-3xl rounded-[var(--radius-card)] bg-white p-6 shadow-suave sm:p-8">
          <h2 id="natural-title" className="text-2xl font-semibold">Lo que no ha cambiado</h2>
          <p className="mt-3 leading-relaxed text-cafe-700">
            Fruta de primera calidad y productos 100 % naturales, con ingredientes frescos, nutritivos y sabrosos.
            <Ref k="rosinelda" />
            <Ref k="marca" />
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/menu" className={buttonClass("primary", "md")}>Ver el menú</Link>
            <a href={BUSINESS.whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "md")}>
              ¿Tienes un recuerdo de La Rosinelda? Cuéntanos
            </a>
          </div>
        </section>

        <section aria-labelledby="fuentes-title" className="mx-auto mt-10 max-w-3xl">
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

      <section aria-labelledby="cta-title" className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
        <div className="grid items-center gap-6 rounded-[var(--radius-card)] bg-rosa-600 p-8 text-white sm:grid-cols-[1fr_auto] sm:p-10">
          <div>
            <h2 id="cta-title" className="text-3xl font-semibold text-white">Ven a conocer a Rosinelda</h2>
            <p className="mt-2 max-w-xl text-white/90">
              Desde {BUSINESS.since} te esperamos en {BUSINESS.street}, en el centro de {BUSINESS.city}. {BUSINESS.hours}: pasa por un
              helado de fruta, una copa o un café, y sé parte de esta dulce historia.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={BUSINESS.mapsHref} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "lg", "text-rosa-700")}>
              Cómo llegar
            </a>
            <Link href="/menu" className="inline-flex h-12 items-center justify-center rounded-full px-6 text-base font-semibold text-white ring-1 ring-white/70 transition duration-150 hover:bg-white/10 active:scale-[0.98]">
              Ver el menú
            </Link>
          </div>
        </div>
      </section>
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
