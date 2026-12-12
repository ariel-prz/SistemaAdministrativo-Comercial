import { cn } from "./cn";

const tones = {
  ok: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  warn: "bg-amarillo-100 text-cafe-900 ring-amarillo-400",
  danger: "bg-rosa-50 text-rosa-700 ring-rosa-200",
  neutral: "bg-cafe-50 text-cafe-700 ring-cafe-100",
} as const;

export function Badge({ tone = "neutral", children, className }: { tone?: keyof typeof tones; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1", tones[tone], className)}>
      {children}
    </span>
  );
}
