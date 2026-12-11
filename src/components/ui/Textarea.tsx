import { useId } from "react";
import { cn } from "./cn";

export function Textarea({
  label,
  error,
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-cafe-700">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        className={cn(
          "w-full rounded-xl border bg-white px-4 py-3 text-base text-cafe-900 focus:border-rosa-500 focus:ring-4 focus:ring-rosa-100 focus:outline-none",
          error ? "border-rojo-500" : "border-cafe-100",
          className,
        )}
        {...props}
      />
      {error && <p className="text-sm text-rojo-500">{error}</p>}
    </div>
  );
}
