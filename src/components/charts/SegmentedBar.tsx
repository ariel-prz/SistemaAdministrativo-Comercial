"use client";

import { useState } from "react";

export type Segment = { key: string; label: string; value: number; valueLabel: string; color: string; detail: string };

/**
 * Un todo dividido en partes (barra segmentada alta, 28 px). Cada parte lleva su
 * porcentaje adentro si cabe; la leyenda nombra las partes en el mismo orden.
 */
export function SegmentedBar({ segments, ariaLabel }: { segments: Segment[]; ariaLabel: string }) {
  const [active, setActive] = useState<string | null>(null);
  const total = segments.reduce((s, x) => s + x.value, 0);
  const parts = segments.filter((s) => s.value > 0);
  const share = (v: number) => (total === 0 ? 0 : Math.round((v / total) * 100));

  return (
    <div>
      <div role="list" aria-label={ariaLabel} className="relative flex h-7 gap-0.5">
        {parts.map((s) => {
          const p = share(s.value);
          return (
            <div
              key={s.key}
              role="listitem"
              tabIndex={0}
              aria-label={`${s.label}: ${s.valueLabel}, ${p} %`}
              className="relative flex h-7 min-w-1 items-center rounded-[4px] px-2 text-xs font-semibold text-white outline-offset-2"
              style={{ flexGrow: s.value, flexBasis: 0, background: s.color, opacity: active && active !== s.key ? 0.55 : 1 }}
              onMouseEnter={() => setActive(s.key)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(s.key)}
              onBlur={() => setActive(null)}
            >
              {/* Solo se imprime si la parte es lo bastante ancha. */}
              {p >= 12 && <span aria-hidden>{p} %</span>}
              {active === s.key && (
                <span role="status" className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 w-max rounded-xl bg-cafe-900 px-3 py-1.5 text-xs font-normal text-white shadow-lg">
                  <b className="font-semibold">{s.label}</b> · {s.valueLabel} · {p} % · {s.detail}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-cafe-900">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-[3px]" style={{ background: s.color }} />
            {s.label}
            <span className="text-cafe-500 tabular-nums">{s.valueLabel}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
