import type { MovementType, SupplyUnit } from "@/db/schema";

export type SupplyRow = { id: number; name: string; unit: SupplyUnit; stockQty: number; minQty: number; active: boolean; low: boolean };
export type Movement = {
  id: number;
  type: MovementType;
  qty: number;
  invoiceId: number | null;
  note: string | null;
  createdAt: string;
};
