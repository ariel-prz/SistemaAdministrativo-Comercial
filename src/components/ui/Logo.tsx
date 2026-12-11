import Image from "next/image";
import { cn } from "./cn";

export function Logo({ size = 48, className, priority }: { size?: number; className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/logo-rosinelda.png"
      alt="La Rosinelda, heladería, frutería y cafetería desde 1988"
      width={size}
      height={size}
      priority={priority}
      className={cn("rounded-full", className)}
    />
  );
}
