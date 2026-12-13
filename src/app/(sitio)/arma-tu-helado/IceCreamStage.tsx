"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import {
  bits,
  buildSteps,
  dripPath,
  fruitBits,
  isFruitTopping,
  SCOOPS,
  sortToppings,
  toppingStyle,
  vesselLabel,
  type Option,
  type Vessel,
} from "./layers";

const STEP_MS = 650;
const OUTLINE = "#D9C3AC";
const GOBLET_EDGE = "#6B3A14";

export function IceCreamStage({
  vessel,
  scoops,
  toppings,
  compact = false,
}: {
  vessel: Vessel;
  scoops: Option[];
  toppings: Option[];
  compact?: boolean;
}) {
  // Timelapse: `run` reinicia las animaciones; `step` es la capa que va cayendo.
  const [run, setRun] = useState(0);
  const [step, setStep] = useState<number | null>(null);
  const stage = useRef<HTMLElement>(null);

  const orderedToppings = useMemo(() => sortToppings(toppings), [toppings]);
  const steps = useMemo(() => buildSteps(vessel, scoops, toppings), [vessel, scoops, toppings]);
  const playing = step !== null;
  const canPlay = scoops.length > 0 || (vessel === "copa" && toppings.length > 0);

  useEffect(() => {
    if (step === null) return;
    const t = setTimeout(() => setStep(step + 1 >= steps.length ? null : step + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [step, steps.length]);

  function play() {
    const box = stage.current?.getBoundingClientRect();
    if (box && (box.top < 0 || box.bottom > window.innerHeight)) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      stage.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
    setRun((r) => r + 1);
    setStep(0);
  }

  const delay = (i: number) => (playing ? { animationDelay: `${i * STEP_MS}ms` } : undefined);
  const top = scoops.length > 0 ? SCOOPS[Math.min(scoops.length - 1, SCOOPS.length - 1)] : { cx: 120, cy: 174, r: 46 };

  return (
    <section ref={stage} aria-label="Vista previa y timelapse" className="scroll-mt-32">
      <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-white p-6 shadow-suave">
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-rosa-50 to-transparent" aria-hidden />
        <svg
          key={run}
          viewBox="0 0 240 340"
          className={cn(
            "relative mx-auto block w-auto",
            compact ? "h-[min(38vh,290px)]" : "h-[min(52vh,420px)]",
          )}
          role="img"
          aria-label={`Helado en ${vesselLabel(vessel).toLowerCase()}: ${steps.slice(1).join(", ") || "sin ingredientes"}`}
        >
          <ellipse cx="120" cy="328" rx="58" ry="7" fill="#6B3A14" opacity="0.08" />
          <g key={vessel} className="layer-rise" style={delay(0)}>
            {vessel === "cono" ? <Cone /> : vessel === "copa" ? <Goblet /> : <Cup />}
          </g>
          {scoops.map((s, i) => (
            <g key={`${i}-${s.id}`} className="layer-drop" style={delay(1 + i)}>
              <Scoop {...SCOOPS[i]} color={s.color} />
            </g>
          ))}
          {(scoops.length > 0 || vessel === "copa") &&
            orderedToppings.map((t, i) => (
              <g key={`${t.id}-${t.name}`} className="layer-drop" style={delay(1 + scoops.length + i)}>
                <Topping style={toppingStyle(t.name)} isFruit={isFruitTopping(t.name)} color={t.color} {...top} />
              </g>
            ))}
        </svg>
        <p aria-live="polite" className="relative mt-2 h-6 text-center text-sm font-semibold text-cafe-700">
          {playing ? `Capa ${step + 1} de ${steps.length}: ${steps[step]}` : ""}
        </p>
        <ol className="relative mt-2 flex justify-center gap-1.5" aria-hidden>
          {steps.map((s, i) => (
            <li
              key={`${s}-${i}`}
              className={cn("h-1.5 rounded-full transition-all", playing && i <= step ? "w-6 bg-rosa-600" : "w-3 bg-cafe-100")}
            />
          ))}
        </ol>
        <div className="relative mt-5 flex justify-center">
          <Button onClick={play} disabled={playing || !canPlay} size="lg">
            {playing ? "Armando…" : run > 0 ? "Repetir timelapse" : "Ver el timelapse"}
          </Button>
        </div>
      </div>
    </section>
  );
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

function Goblet() {
  return (
    <g>
      <path
        d="M58 162 H182 C182 224 154 262 120 262 C86 262 58 224 58 162 Z"
        fill="#FDEEF5"
        stroke={GOBLET_EDGE}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path d="M112 262 V308 M128 262 V308" stroke={GOBLET_EDGE} strokeWidth="4.5" />
      <path d="M78 320 C78 306 162 306 162 320 Z" fill={GOBLET_EDGE} />
      <path
        d="M72 178 C76 208 86 232 102 246"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.75"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </g>
  );
}

function Scoop({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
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
      <ellipse
        cx={cx - r * 0.38}
        cy={cy - r * 0.42}
        rx={r * 0.22}
        ry={r * 0.13}
        fill="#FFFFFF"
        opacity="0.45"
        transform={`rotate(-30 ${cx - r * 0.38} ${cy - r * 0.42})`}
      />
    </g>
  );
}

function Topping({
  style,
  isFruit,
  color,
  cx,
  cy,
  r,
}: {
  style: ReturnType<typeof toppingStyle>;
  isFruit?: boolean;
  color: string;
  cx: number;
  cy: number;
  r: number;
}) {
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
        <path
          d={`M${cx - 5} ${t - r * 0.46} Q${cx + 2} ${t - r * 0.7} ${cx + 8} ${t - r * 0.62}`}
          fill="none"
          strokeWidth="5"
          stroke={color}
          strokeLinecap="round"
        />
      </g>
    );
  }
  if (isFruit) {
    return (
      <g fill={color} stroke={GOBLET_EDGE} strokeOpacity="0.3" strokeWidth="1">
        {fruitBits(cx, cy, r).map((b, i) => (
          <rect key={i} x={b.x - 4.5} y={b.y - 4.5} width="9" height="9" rx="2.2" transform={`rotate(${b.rot} ${b.x} ${b.y})`} />
        ))}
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

