"use client";

import { cn } from "./cn";

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex shrink-0 rounded-full bg-white p-1 ring-1 ring-cafe-100">
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "h-9 rounded-full px-4 text-sm font-semibold transition",
            value === o.id ? "bg-cafe-700 text-white" : "text-cafe-700 hover:bg-cafe-50",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
