"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { cn } from "@/components/ui/cn";

export type Ticket = { turn: number; code: string };

/** Ruta pública de seguimiento del pedido para un código de QR. */
export const trackingPath = (code: string) => `/pedido/${code}`;

/** QR en SVG generado en el navegador. El SVG sale de la librería, no de datos del usuario. */
export function QrCode({ value, label, className }: { value: string; label: string; className?: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#3d2009", light: "#ffffff" } })
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setSvg(null));
    return () => {
      alive = false;
    };
  }, [value]);
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("aspect-square bg-white [&>svg]:size-full", !svg && "animate-pulse rounded-lg bg-cafe-50", className)}
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}

/** Bloque del ticket: número de turno grande + QR para seguir el pedido desde el celular. */
export function TurnTicket({ ticket, compact = false }: { ticket: Ticket; compact?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(`${window.location.origin}${trackingPath(ticket.code)}`);
  }, [ticket.code]);
  return (
    <div className={cn("flex items-center gap-4 rounded-2xl border-2 border-dashed border-rosa-200 bg-white p-3 text-left", compact && "border-cafe-100")}>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wide text-cafe-500 uppercase">Tu turno</p>
        <p className="font-display text-5xl leading-none text-rosa-700 tabular-nums">{ticket.turn}</p>
        <p className="mt-2 text-xs text-cafe-500">Escanea el código para ver cuándo está listo tu pedido.</p>
        {url && (
          <a href={url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-rosa-700 underline print:hidden">
            Abrir seguimiento
          </a>
        )}
      </div>
      {url && <QrCode value={url} label={`Código QR del turno ${ticket.turn}`} className="size-28 shrink-0" />}
    </div>
  );
}
