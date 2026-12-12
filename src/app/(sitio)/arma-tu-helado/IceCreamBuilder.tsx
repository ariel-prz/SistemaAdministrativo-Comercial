"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { formatUSD } from "@/server/money";
import { bits, buildSteps, dripPath, MAX_SCOOPS, referenceTotal, SCOOPS, sortToppings, toppingStyle, type Option, type Vessel } from "./layers";

export type { Option } from "./layers";

const STEP_MS = 650;
const OUTLINE = "#D9C3AC";

export function IceCreamBuilder({ flavors, toppings }: { flavors: Option[]; toppings: Option[] }) {
  const [vessel, setVessel] = useState<Vessel>("cono");
  const [scoops, setScoops] = useState<Option[]>(flavors.slice(0, 1));
  const [picked, setPicked] = useState<Option[]>([]);
  // Timelapse: `run` reinicia las animaciones; `step` es la capa que va cayendo.
  const [run, setRun] = useState(0);
  const [step, setStep] = useState<number | null>(null);
  const stage = useRef<HTMLElement>(null);

  const orderedToppings = useMemo(() => sortToppings(picked), [picked]);
  const steps = buildSteps(vessel, scoops, picked);
  const total = referenceTotal(scoops, picked);
  const playing = step !== null;

  useEffect(() => {
    if (step === null) return;
    const t = setTimeout(() => setStep(step + 1 >= steps.length ? null : step + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [step, steps.length]);

  function play() {
    // En el celular la vista queda arriba: la traemos a la pantalla antes de armar.
    const box = stage.current?.getBoundingClientRect();
    if (box && (box.top < 0 || box.bottom > window.innerHeight)) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      stage.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
    setRun((r) => r + 1);
    setStep(0);
  }
  const addScoop = (f: Option) => scoops.length < MAX_SCOOPS && setScoops([...scoops, f]);
  const removeScoop = (i: number) => setScoops(scoops.filter((_, j) => j !== i));
  const toggleTopping = (t: Option) =>
    setPicked((p) => (p.some((x) => x.id === t.id) ? p.filter((x) => x.id !== t.id) : [...p, t]));

  // En el timelapse cada capa espera su turno; fuera de él, solo cae la capa nueva.
  const delay = (i: number) => (playing ? { animationDelay: `${i * STEP_MS}ms` } : undefined);
  const top = SCOOPS[Math.max(scoops.length - 1, 0)];

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Vista del helado */}
      <section ref={stage} aria-label="Tu helado" className="scroll-mt-32 lg:sticky lg:top-28 lg:self-start">
        <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-white p-6 shadow-suave">
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-rosa-50 to-transparent" aria-hidden />
          <svg key={run} viewBox="0 0 240 340" className="relative mx-auto block h-[min(52vh,420px)] w-auto" role="img" aria-label={`Helado en ${vessel}: ${steps.slice(1).join(", ") || "sin sabores"}`}>
            <ellipse cx="120" cy="328" rx="58" ry="7" fill="#6B3A14" opacity="0.08" />
            <g key={vessel} className="layer-rise" style={delay(0)}>{vessel === "cono" ? <Cone /> : <Cup />}</g>
            {scoops.map((s, i) => (
              <g key={`${i}-${s.id}`} className="layer-drop" style={delay(1 + i)}>
                <Scoop {...SCOOPS[i]} color={s.color} />
              </g>
            ))}
            {scoops.length > 0 &&
              orderedToppings.map((t, i) => (
                <g key={t.id} className="layer-drop" style={delay(1 + scoops.length + i)}>
                  <Topping style={toppingStyle(t.name)} color={t.color} {...top} />
                </g>
              ))}
          </svg>
          <p aria-live="polite" className="relative mt-2 h-6 text-center text-sm font-semibold text-cafe-700">
            {playing ? `Capa ${step + 1} de ${steps.length}: ${steps[step]}` : ""}
          </p>
          <ol className="relative mt-2 flex justify-center gap-1.5" aria-hidden>
            {steps.map((s, i) => (
              <li key={`${s}-${i}`} className={cn("h-1.5 rounded-full transition-all", playing && i <= step ? "w-6 bg-rosa-600" : "w-3 bg-cafe-100")} />
            ))}
          </ol>
          <div className="relative mt-5 flex justify-center">
            <Button onClick={play} disabled={playing || scoops.length === 0} size="lg">
              {playing ? "Armando…" : run > 0 ? "Repetir timelapse" : "Ver el timelapse"}
            </Button>
          </div>
        </div>
      </section>

      {/* Opciones */}
      <div className="space-y-8">
        <Group title="1. ¿Cono o vaso?">
          <div role="radiogroup" aria-label="Recipiente" className="grid grid-cols-2 gap-3">
            {(["cono", "vaso"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={vessel === v}
                onClick={() => setVessel(v)}
                className={cn(
                  "h-14 rounded-2xl bg-white text-base font-semibold text-cafe-700 ring-1 ring-cafe-100 transition active:scale-[0.98]",
                  vessel === v && "bg-rosa-50 text-rosa-700 ring-2 ring-rosa-600",
                )}
              >
                {v === "cono" ? "Cono de galleta" : "Vaso"}
              </button>
            ))}
          </div>
        </Group>

        <Group title={`2. Sabores (${scoops.length} de ${MAX_SCOOPS})`} hint="Toca un sabor para sumar una bola. Puedes repetir.">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {flavors.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => addScoop(f)}
                  disabled={scoops.length >= MAX_SCOOPS}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-3 py-2 text-left ring-1 ring-cafe-100 transition hover:ring-rosa-200 active:scale-[0.98] disabled:opacity-50"
                >
                  <Swatch color={f.color} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-cafe-900">{f.name.replace(/^Helado de /, "")}</span>
                    <span className="block text-xs text-cafe-500">{formatUSD(f.priceCents)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {scoops.length > 0 && (
            <ul aria-label="Tus bolas" className="mt-4 flex flex-wrap gap-2">
              {scoops.map((s, i) => (
                <li key={`${i}-${s.id}`}>
                  <button
                    type="button"
                    onClick={() => removeScoop(i)}
                    className="flex h-9 items-center gap-2 rounded-full bg-cafe-50 pr-3 pl-1.5 text-sm text-cafe-900 hover:bg-cafe-100"
                    aria-label={`Quitar bola ${i + 1}: ${s.name}`}
                  >
                    <Swatch color={s.color} small /> {s.name.replace(/^Helado de /, "")} <span aria-hidden className="text-cafe-500">×</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Group>

        <Group title="3. Toppings" hint="Opcionales. Toca otra vez para quitar.">
          {toppings.length === 0 ? (
            <p className="text-sm text-cafe-500">Hoy no hay toppings disponibles.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {toppings.map((t) => {
                const on = picked.some((x) => x.id === t.id);
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleTopping(t)}
                      className={cn(
                        "flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-3 py-2 text-left ring-1 ring-cafe-100 transition active:scale-[0.98]",
                        on && "bg-rosa-50 ring-2 ring-rosa-600",
                      )}
                    >
                      <Swatch color={t.color} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-cafe-900">{t.name.replace(/^Extra /, "")}</span>
                        <span className="block text-xs text-cafe-500">+{formatUSD(t.priceCents)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Group>

        <section aria-label="Resumen" className="rounded-[var(--radius-card)] bg-white p-5 shadow-suave">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-sans text-lg font-semibold text-cafe-900">Tu helado</h2>
            <p className="text-2xl font-semibold text-rosa-700">{formatUSD(total)}</p>
          </div>
          <p className="mt-1 text-sm text-cafe-700">{steps.join(" · ")}</p>
          <p className="mt-3 text-xs text-cafe-500">
            Precio referencial con IVA de sabores y toppings. Muéstralo en caja: el cajero confirma el precio final. No hacemos pedidos en línea.
          </p>
        </section>
      </div>
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-sans text-lg font-semibold text-cafe-900">{title}</h2>
      {hint && <p className="mb-3 text-sm text-cafe-500">{hint}</p>}
      <div className={hint ? "" : "mt-3"}>{children}</div>
    </section>
  );
}

function Swatch({ color, small }: { color: string; small?: boolean }) {
  return <span aria-hidden className={cn("shrink-0 rounded-full ring-1 ring-black/10", small ? "size-6" : "size-9")} style={{ background: color }} />;
}

function Cone() {
  const id = useId();
  return (
    <g>
      <defs>
        <pattern id={`waffle-${id}`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0H14M0 0V14" stroke="#B57836" strokeWidth="2" />
        </pattern>
      </defs>
      <path d="M74 168 L166 168 L124 320 Q120 326 116 320 Z" fill="#E2A55F" />
      <path d="M74 168 L166 168 L124 320 Q120 326 116 320 Z" fill={`url(#waffle-${id})`} opacity="0.7" />
      <rect x="72" y="160" width="96" height="14" rx="7" fill="#D3924B" />
    </g>
  );
}

function Cup() {
  return (
    <g>
      <path d="M60 160 H180 L166 312 Q120 322 74 312 Z" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
      <path d="M63 196 H177 L174 226 H66 Z" fill="#E81F76" />
      <rect x="56" y="152" width="128" height="14" rx="7" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
    </g>
  );
}

function Scoop({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  // Bola con borde ondulado abajo, brillo arriba y contorno suave para sabores claros.
  const bumps = [-0.7, -0.25, 0.25, 0.7];
  return (
    <g>
      {bumps.map((b) => (
        <circle key={b} cx={cx + b * r} cy={cy + r * 0.62} r={r * 0.3} fill={color} stroke={OUTLINE} strokeWidth="1.5" />
      ))}
      <circle cx={cx} cy={cy} r={r} fill={color} stroke={OUTLINE} strokeWidth="1.5" />
      {bumps.map((b) => (
        <circle key={`f${b}`} cx={cx + b * r} cy={cy + r * 0.6} r={r * 0.28} fill={color} />
      ))}
      <ellipse cx={cx - r * 0.38} cy={cy - r * 0.42} rx={r * 0.22} ry={r * 0.13} fill="#FFFFFF" opacity="0.45" transform={`rotate(-30 ${cx - r * 0.38} ${cy - r * 0.42})`} />
    </g>
  );
}

function Topping({ style, color, cx, cy, r }: { style: ReturnType<typeof toppingStyle>; color: string; cx: number; cy: number; r: number }) {
  const clip = useId();
  if (style === "drip") {
    return (
      <g>
        <clipPath id={clip}>
          <circle cx={cx} cy={cy} r={r + 1} />
        </clipPath>
        <path d={dripPath(cx, cy, r)} fill={color} clipPath={`url(#${clip})`} />
      </g>
    );
  }
  if (style === "swirl") {
    const t = cy - r;
    return (
      <g stroke={OUTLINE} strokeWidth="1.5" fill={color}>
        <ellipse cx={cx} cy={t + 2} rx={r * 0.7} ry={r * 0.24} />
        <ellipse cx={cx} cy={t - r * 0.18} rx={r * 0.5} ry={r * 0.2} />
        <ellipse cx={cx} cy={t - r * 0.36} rx={r * 0.3} ry={r * 0.16} />
        <path d={`M${cx - 5} ${t - r * 0.46} Q${cx + 2} ${t - r * 0.7} ${cx + 8} ${t - r * 0.62}`} fill="none" strokeWidth="5" stroke={color} strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g fill={color}>
      {bits(cx, cy, r).map((b, i) => (
        <rect key={i} x={b.x - 4} y={b.y - 2.5} width="8" height="5" rx="2.5" transform={`rotate(${b.rot} ${b.x} ${b.y})`} />
      ))}
    </g>
  );
}
