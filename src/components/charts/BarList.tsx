"use client";

import { useState } from "react";

export type BarRow = { key: string | number; label: string; value: number; valueLabel: string; detail: string };

/**
 * Barras horizontales de una serie (ranking). La barra mide ≤12 px de alto,
 * punta redondeada; el valor va al final y el detalle en el tooltip.
 */
export function BarList({ rows, color = "#C7135F", ariaLabel }: { rows: BarRow[]; color?: string; ariaLabel: string }) {
  const [active, setActive] = useState<BarRow["key"] | null>(null);
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ol aria-label={ariaLabel} className="space-y-3">
      {rows.map((r, i) => (
        <li
          key={r.key}
          tabIndex={0}
          aria-label={`${i + 1}. ${r.label}: ${r.valueLabel}, ${r.detail}`}
          className="relative rounded-lg outline-offset-4"
          onMouseEnter={() => setActive(r.key)}
          onMouseLeave={() => setActive(null)}
          onFocus={() => setActive(r.key)}
          onBlur={() => setActive(null)}
        >
          <div aria-hidden className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-cafe-900">{r.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-cafe-900">{r.valueLabel}</span>
          </div>
          <div aria-hidden className="h-3 rounded-r-[4px] bg-transparent">
            <div
              className="h-3 rounded-r-[4px] transition-[width] duration-500 ease-out motion-reduce:transition-none"
              style={{ width: `${Math.max((r.value / max) * 100, 2)}%`, background: color, opacity: active !== null && active !== r.key ? 0.55 : 1 }}
            />
          </div>
          {active === r.key && (
            <p role="status" className="pointer-events-none absolute top-0 right-0 z-10 -translate-y-full rounded-xl bg-cafe-900 px-3 py-1.5 text-xs text-white shadow-lg">
              {r.detail}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
