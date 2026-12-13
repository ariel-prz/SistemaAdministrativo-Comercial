"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { ingredientColor } from "@/lib/ingredients";
import { formatUSD } from "@/server/money";
import { IceCreamStage } from "./IceCreamStage";
import { LayerCustomizer } from "./LayerCustomizer";
import {
  buildSteps,
  MAX_SCOOPS,
  referenceTotal,
  shortFlavorName,
  type MenuPreset,
  type Option,
  type Vessel,
} from "./layers";

export type { MenuPreset, Option } from "./layers";

type Mode = "entry" | "scratch" | "menu-list" | "customize";

const SUBTITLES: Record<Mode, string> = {
  entry: "Crea tu combinación ideal paso a paso o parte de un clásico de nuestro menú y edítalo capa por capa.",
  scratch: "Elige el cono o el vaso, hasta tres sabores y tus toppings. Cuando esté listo, mira el timelapse y pídelo así en el local.",
  "menu-list": "Elige uno de los helados prearmados del menú para ver sus ingredientes por capas y personalizarlo.",
  customize: "Desliza cada bola hacia los lados para rotar su sabor, añade o quita ingredientes y mira el timelapse final.",
};

export function IceCreamBuilder({
  flavors,
  toppings,
  presets = [],
}: {
  flavors: Option[];
  toppings: Option[];
  presets?: MenuPreset[];
}) {
  const [mode, setMode] = useState<Mode>("entry");
  const [selectedPreset, setSelectedPreset] = useState<MenuPreset | null>(presets[0] ?? null);

  return (
    <div>
      <p className="mt-2 max-w-2xl text-cafe-500">{SUBTITLES[mode]}</p>

      {mode === "entry" && (
        <EntrySelection
          presetCount={presets.length}
          onPickScratch={() => setMode("scratch")}
          onPickMenu={() => setMode("menu-list")}
        />
      )}

      {mode === "scratch" && (
        <ScratchBuilder
          flavors={flavors}
          toppings={toppings}
          onBack={() => setMode("entry")}
        />
      )}

      {mode === "menu-list" && (
        <MenuPresetSelector
          presets={presets}
          onBack={() => setMode("entry")}
          onSelect={(preset) => {
            setSelectedPreset(preset);
            setMode("customize");
          }}
        />
      )}

      {mode === "customize" && selectedPreset && (
        <LayerCustomizer
          key={selectedPreset.id}
          preset={selectedPreset}
          flavors={flavors}
          toppings={toppings}
          onBackToEntry={() => setMode("entry")}
          onBackToMenu={() => setMode("menu-list")}
        />
      )}
    </div>
  );
}

function EntrySelection({
  presetCount,
  onPickScratch,
  onPickMenu,
}: {
  presetCount: number;
  onPickScratch: () => void;
  onPickMenu: () => void;
}) {
  return (
    <section aria-label="Elige cómo armar tu helado" className="mt-8 grid gap-6 md:grid-cols-2">
      <button
        type="button"
        onClick={onPickScratch}
        className="group flex flex-col justify-between rounded-[var(--radius-card)] bg-white p-6 text-left shadow-suave ring-1 ring-cafe-100 transition hover:-translate-y-0.5 hover:shadow-lg hover:ring-rosa-200 active:scale-[0.99] sm:p-8"
      >
        <div>
          <div className="flex h-32 items-center justify-center rounded-2xl bg-gradient-to-b from-rosa-50/70 to-crema">
            <ScratchIllustration />
          </div>
          <span className="mt-5 inline-block rounded-full bg-cafe-50 px-3 py-1 text-xs font-semibold text-cafe-700">
            Paso a paso
          </span>
          <h2 className="mt-3 text-2xl font-semibold text-cafe-900 sm:text-3xl">Empezar desde cero</h2>
          <p className="mt-2 text-sm leading-relaxed text-cafe-700 sm:text-base">
            Elige cono de galleta o vaso, combina hasta 3 sabores de fruta natural ($1,50 c/u) y suma tus toppings (+$0,50 c/u).
          </p>
        </div>
        <div className="mt-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-rosa-600 px-5 py-2.5 text-sm font-semibold text-white shadow-suave transition group-hover:bg-rosa-700">
            Empezar desde cero
            <span aria-hidden className="transition group-hover:translate-x-0.5">→</span>
          </span>
        </div>
      </button>

      <button
        type="button"
        onClick={onPickMenu}
        className="group flex flex-col justify-between rounded-[var(--radius-card)] bg-white p-6 text-left shadow-suave ring-1 ring-cafe-100 transition hover:-translate-y-0.5 hover:shadow-lg hover:ring-rosa-200 active:scale-[0.99] sm:p-8"
      >
        <div>
          <div className="flex h-32 items-center justify-center rounded-2xl bg-gradient-to-b from-rosa-50/90 to-[#FFF5F9]">
            <ExplodedIllustration />
          </div>
          <span className="mt-5 inline-block rounded-full bg-rosa-50 px-3 py-1 text-xs font-semibold text-rosa-700">
            {presetCount > 0 ? `${presetCount} clásicos disponibles` : "Despiece por capas"}
          </span>
          <h2 className="mt-3 text-2xl font-semibold text-cafe-900 sm:text-3xl">Personalizar del menú</h2>
          <p className="mt-2 text-sm leading-relaxed text-cafe-700 sm:text-base">
            Elige una copa o cono del menú y edita sus capas: desliza cada bola para rotar sabores o añade y quita toppings.
          </p>
        </div>
        <div className="mt-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-rosa-600 px-5 py-2.5 text-sm font-semibold text-white shadow-suave transition group-hover:bg-rosa-700">
            Personalizar del menú
            <span aria-hidden className="transition group-hover:translate-x-0.5">→</span>
          </span>
        </div>
      </button>
    </section>
  );
}

function MenuPresetSelector({
  presets,
  onBack,
  onSelect,
}: {
  presets: MenuPreset[];
  onBack: () => void;
  onSelect: (preset: MenuPreset) => void;
}) {
  return (
    <div className="mt-6">
      <Button type="button" variant="secondary" onClick={onBack}>
        <span aria-hidden>←</span> Volver al inicio
      </Button>

      {presets.length === 0 ? (
        <p className="mt-8 rounded-[var(--radius-card)] bg-white p-6 text-cafe-500 shadow-suave">
          Aún no hay conos o copas prearmados activos en el menú.
        </p>
      ) : (
        <ul aria-label="Helados del menú para personalizar" className="mt-6 grid gap-5 sm:grid-cols-2">
          {presets.map((preset) => (
            <li key={preset.id}>
              <button
                type="button"
                onClick={() => onSelect(preset)}
                className="group flex h-full w-full flex-col justify-between rounded-[var(--radius-card)] bg-white p-6 text-left shadow-suave ring-1 ring-cafe-100 transition hover:-translate-y-0.5 hover:shadow-lg hover:ring-rosa-200 active:scale-[0.99]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-cafe-50 px-2.5 py-0.5 text-xs font-semibold text-cafe-700">
                        {preset.kind === "cono" ? "Cono" : "Copa"}
                      </span>
                      {preset.featured && (
                        <span className="rounded-full bg-amarillo-100 px-2.5 py-0.5 text-xs font-semibold text-cafe-900">
                          Favorito
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-display text-2xl font-semibold text-rosa-700">
                      {formatUSD(preset.priceCents)}
                    </span>
                  </div>

                  <h2 className="mt-3 text-xl font-semibold text-cafe-900 sm:text-2xl">{preset.name}</h2>
                  {preset.description && <p className="mt-1 text-sm text-cafe-500">{preset.description}</p>}

                  {preset.ingredients.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold tracking-wide text-cafe-500 uppercase">
                        {preset.tentative ? "Ingredientes referenciales" : "Ingredientes base"}
                      </p>
                      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={`Ingredientes de ${preset.name}`}>
                        {preset.ingredients.map((ing, i) => (
                          <li
                            key={`${ing}-${i}`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-crema px-2.5 py-1 text-xs font-medium text-cafe-900 ring-1 ring-cafe-100/80"
                          >
                            <span
                              aria-hidden
                              className="size-2.5 rounded-full ring-1 ring-black/15"
                              style={{ background: ingredientColor(ing, i) }}
                            />
                            {ing}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-cafe-100/60 pt-4">
                  <span className="text-sm font-semibold text-rosa-700 group-hover:underline">
                    Editar por capas
                  </span>
                  <span
                    aria-hidden
                    className="flex size-8 items-center justify-center rounded-full bg-rosa-50 text-rosa-700 transition group-hover:bg-rosa-600 group-hover:text-white"
                  >
                    →
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ScratchBuilder({
  flavors,
  toppings,
  onBack,
}: {
  flavors: Option[];
  toppings: Option[];
  onBack: () => void;
}) {
  const [vessel, setVessel] = useState<Extract<Vessel, "cono" | "vaso">>("cono");
  const [scoops, setScoops] = useState<Option[]>(flavors.slice(0, 1));
  const [picked, setPicked] = useState<Option[]>([]);

  const steps = buildSteps(vessel, scoops, picked);
  const total = referenceTotal(scoops, picked);

  const addScoop = (f: Option) => scoops.length < MAX_SCOOPS && setScoops([...scoops, f]);
  const removeScoop = (i: number) => setScoops(scoops.filter((_, j) => j !== i));
  const toggleTopping = (t: Option) =>
    setPicked((p) => (p.some((x) => x.id === t.id) ? p.filter((x) => x.id !== t.id) : [...p, t]));

  return (
    <div className="mt-6">
      <Button type="button" variant="secondary" onClick={onBack}>
        <span aria-hidden>←</span> Volver al inicio
      </Button>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <IceCreamStage vessel={vessel} scoops={scoops} toppings={picked} />
        </div>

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
                      <span className="block truncate text-sm font-semibold text-cafe-900">{shortFlavorName(f.name)}</span>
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
                      <Swatch color={s.color} small /> {shortFlavorName(s.name)} <span aria-hidden className="text-cafe-500">×</span>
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
                          <span className="block truncate text-sm font-semibold text-cafe-900">
                            {t.name.replace(/^Extra\s+/i, "").toLocaleLowerCase("es")}
                          </span>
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
  return (
    <span
      aria-hidden
      className={cn("shrink-0 rounded-full ring-1 ring-black/10", small ? "size-6" : "size-9")}
      style={{ background: color }}
    />
  );
}

function ScratchIllustration() {
  return (
    <svg viewBox="0 0 120 110" aria-hidden className="h-24 w-auto">
      <path d="M40 58 L80 58 L62 102 Q60 105 58 102 Z" fill="#E2A55F" stroke="#6B3A14" strokeWidth="2.5" />
      <rect x="38" y="53" width="44" height="7" rx="3.5" fill="#D3924B" stroke="#6B3A14" strokeWidth="2" />
      <circle cx="60" cy="40" r="19" fill="#FFFDF7" stroke="#6B3A14" strokeWidth="2.2" />
      <circle cx="60" cy="21" r="15" fill="#E81F76" stroke="#6B3A14" strokeWidth="2.2" />
      <circle cx="92" cy="28" r="11" fill="#F5CE3E" opacity="0.9" />
      <path d="M92 23 V33 M87 28 H97" stroke="#6B3A14" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function ExplodedIllustration() {
  return (
    <svg viewBox="0 0 160 110" aria-hidden className="h-24 w-auto">
      {/* Mini capas desarmadas estilo Captura 2 */}
      <path
        d="M36 22 C36 6 84 6 84 22 C78 26 72 20 66 24 C60 28 54 20 48 24 C42 27 38 23 36 22 Z"
        fill="#F2A93B"
        stroke="#6B3A14"
        strokeOpacity="0.45"
        strokeWidth="2"
      />
      <path d="M90 18 H114" stroke="#6B3A14" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="2.5 3" />
      <rect x="118" y="15" width="26" height="5" rx="2.5" fill="#6B3A14" opacity="0.3" />

      <path
        d="M36 46 C36 30 84 30 84 46 C78 50 72 44 66 48 C60 52 54 44 48 48 C42 51 38 47 36 46 Z"
        fill="#8E2A5B"
        stroke="#6B3A14"
        strokeOpacity="0.45"
        strokeWidth="2"
      />
      <path d="M90 42 H114" stroke="#6B3A14" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="2.5 3" />
      <rect x="118" y="39" width="22" height="5" rx="2.5" fill="#E81F76" opacity="0.65" />

      <path
        d="M36 60 H84 C84 82 74 94 60 94 C46 94 36 82 36 60 Z"
        fill="#FDEEF5"
        stroke="#6B3A14"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path d="M57 94 V103 M63 94 V103" stroke="#6B3A14" strokeWidth="2.8" />
      <path d="M44 106 C44 101 76 101 76 106 Z" fill="#6B3A14" />
    </svg>
  );
}
