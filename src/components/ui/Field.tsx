import { useId } from "react";
import { cn } from "./cn";

export function Field({
  label,
  error,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const id = useId();
  const errId = `${id}-error`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-cafe-700">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
        className={cn(
          "h-12 w-full rounded-xl border bg-white px-4 text-base text-cafe-900 transition",
          "placeholder:text-cafe-500/60 focus:border-rosa-500 focus:outline-none focus:ring-4 focus:ring-rosa-100",
          error ? "border-rojo-500" : "border-cafe-100",
          className,
        )}
        {...props}
      />
      {error && (
        <p id={errId} className="text-sm text-rojo-500">
          {error}
        </p>
      )}
    </div>
  );
}
