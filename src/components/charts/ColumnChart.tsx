"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";
import { niceTicks } from "./scale";

export type Column = { key: string; label: string; value: number; tooltipTitle: string; tooltipLines: string[] };

type Props = {
  data: Column[];
  /** Texto de una marca del eje Y (recibe el valor crudo). */
  formatTick: (v: number) => string;
  /** Etiqueta directa sobre una sola columna (la que cuenta la historia). */
  highlightKey?: string;
  formatValue: (v: number) => string;
  /** Color de la serie única. */
  color?: string;
  height?: number;
  ariaLabel: string;
};

/**
 * Columnas de una sola serie: barras de ≤24 px con punta redondeada de 4 px,
 * cuadradas en la base; rejilla de 1 px; tooltip al pasar el mouse o con teclado.
 */
export function ColumnChart({ data, formatTick, formatValue, highlightKey, color = "#C7135F", height = 220, ariaLabel }: Props) {
  const [active, setActive] = useState<string | null>(null);
  const ticks = niceTicks(Math.max(...data.map((d) => d.value), 0));
  const top = ticks[ticks.length - 1];
  const pct = (v: number) => (top === 0 ? 0 : (v / top) * 100);
  const activeIdx = data.findIndex((d) => d.key === active);

  return (
    <figure aria-label={ariaLabel} className="m-0 pt-3">
      <div className="flex gap-2">
        {/* Eje Y */}
        <div className="relative w-12 shrink-0 text-right text-xs tabular-nums text-cafe-500" style={{ height }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${pct(t)}%` }}>
              {formatTick(t)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height }}>
            {ticks.map((t) => (
              <div key={t} aria-hidden className={cn("absolute inset-x-0 h-px", t === 0 ? "bg-cafe-100" : "bg-cafe-50")} style={{ bottom: `${pct(t)}%` }} />
            ))}
            <ul className="absolute inset-0 flex">
              {data.map((d) => {
                const h = pct(d.value);
                const isActive = d.key === active;
                return (
                  <li key={d.key} className="relative flex flex-1 justify-center">
                    <button
                      type="button"
                      className="group absolute inset-0 flex cursor-default items-end justify-center rounded-md outline-offset-2"
                      aria-label={`${d.tooltipTitle}: ${d.tooltipLines.join(", ")}`}
                      onMouseEnter={() => setActive(d.key)}
                      onMouseLeave={() => setActive(null)}
                      onFocus={() => setActive(d.key)}
                      onBlur={() => setActive(null)}
                    >
                      {isActive && <span aria-hidden className="absolute inset-0 rounded-md bg-cafe-50/70" />}
                      <span
                        aria-hidden
                        className="relative w-full max-w-6 rounded-t-[4px] transition-[height] duration-500 ease-out motion-reduce:transition-none"
                        style={{ height: `${h}%`, minHeight: d.value > 0 ? 2 : 0, background: color, opacity: active && !isActive ? 0.55 : 1 }}
                      />
                      {highlightKey === d.key && d.value > 0 && (
                        <span aria-hidden className="absolute -translate-y-1.5 text-xs font-semibold text-cafe-900" style={{ bottom: `${h}%` }}>
                          {formatValue(d.value)}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            {activeIdx >= 0 && (
              <div
                role="status"
                className="pointer-events-none absolute z-10 w-max max-w-52 -translate-x-1/2 rounded-xl bg-cafe-900 px-3 py-2 text-xs text-white shadow-lg"
                style={{
                  left: `clamp(4.5rem, ${((activeIdx + 0.5) / data.length) * 100}%, calc(100% - 4.5rem))`,
                  bottom: `calc(${Math.min(pct(data[activeIdx].value), 70)}% + 1.25rem)`,
                }}
              >
                <p className="font-semibold">{data[activeIdx].tooltipTitle}</p>
                {data[activeIdx].tooltipLines.map((l) => (
                  <p key={l} className="text-white/85">{l}</p>
                ))}
              </div>
            )}
          </div>
          {/* Eje X */}
          <ul aria-hidden className="mt-2 flex text-xs text-cafe-500">
            {data.map((d) => (
              <li key={d.key} className={cn("flex-1 text-center", d.key === highlightKey && "font-semibold text-cafe-900")}>
                {d.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}
