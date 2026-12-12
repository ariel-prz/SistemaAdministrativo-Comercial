/** Formatos de pantalla en hora y convenciones de Ecuador. */
import type { SupplyUnit } from "@/db/schema";

const TZ = "America/Guayaquil";
const dateTime = new Intl.DateTimeFormat("es-EC", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" });
const dateOnly = new Intl.DateTimeFormat("es-EC", { timeZone: TZ, dateStyle: "medium" });
const timeOnly = new Intl.DateTimeFormat("es-EC", { timeZone: TZ, timeStyle: "short" });
const int = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 0 });

export const formatDateTime = (d: string | Date) => dateTime.format(new Date(d));
export const formatDate = (d: string | Date) => dateOnly.format(new Date(d));
export const formatTime = (d: string | Date) => timeOnly.format(new Date(d));

export const UNIT_LABEL: Record<SupplyUnit, string> = { g: "g", ml: "ml", unidad: "u" };

/** 19730 g -> "19.730 g". */
export function formatQty(qty: number, unit: SupplyUnit): string {
  return `${int.format(qty)} ${UNIT_LABEL[unit]}`;
}

export function formatSignedQty(qty: number, unit: SupplyUnit): string {
  return `${qty > 0 ? "+" : "−"}${formatQty(Math.abs(qty), unit)}`;
}

export const PAYMENT_LABEL = { efectivo: "Efectivo", tarjeta: "Tarjeta", transferencia: "Transferencia" } as const;
export const MOVEMENT_LABEL = { ingreso: "Ingreso", venta: "Venta", anulacion: "Anulación", ajuste: "Ajuste" } as const;
