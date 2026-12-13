import { ConflictError } from "./errors";

/** Avance de un pedido en cocina. Solo hacia adelante, un paso a la vez. */
export const KITCHEN_FLOW = ["recibido", "en_preparacion", "despachado"] as const;
export type KitchenStatus = (typeof KITCHEN_FLOW)[number];

export const KITCHEN_STATUS_LABELS: Record<KitchenStatus, string> = {
  recibido: "Recibido",
  en_preparacion: "En preparación",
  despachado: "Despachado",
};

export type KitchenItem = { name: string; qty: number };

export type KitchenOrderProps = {
  /** Número del pedido = id de la venta. */
  saleId: number;
  /** Turno del día: 1 para la primera venta del día local (anuladas incluidas, para no renumerar). */
  turn: number;
  status: KitchenStatus;
  paidAt: Date;
  customerName: string | null;
  items: KitchenItem[];
  startedAt: Date | null;
  dispatchedAt: Date | null;
};

/** El estado cambió en otra pantalla entre que se cargó y se tocó el botón. */
export class KitchenStatusConflictError extends ConflictError {
  override readonly code = "estado_cocina_cambio";
  constructor(readonly current: KitchenStatus) {
    super(`Este pedido ya está "${KITCHEN_STATUS_LABELS[current]}". Se actualizó la lista.`);
  }
  override get details() {
    return { current: this.current };
  }
}

/** Un pedido pagado visto desde la cocina. */
export class KitchenOrder {
  constructor(readonly props: KitchenOrderProps) {}

  get saleId() {
    return this.props.saleId;
  }
  get status() {
    return this.props.status;
  }

  /** Siguiente estado, o null si ya salió. */
  static next(status: KitchenStatus): KitchenStatus | null {
    const i = KITCHEN_FLOW.indexOf(status);
    return KITCHEN_FLOW[i + 1] ?? null;
  }

  /**
   * Valida el avance pedido desde `seen` (lo que la pantalla mostraba).
   * Si el estado real ya es otro o el pedido ya salió, es un conflicto.
   */
  static advance(current: KitchenStatus, seen: KitchenStatus): KitchenStatus {
    const to = KitchenOrder.next(current);
    if (current !== seen || !to) throw new KitchenStatusConflictError(current);
    return to;
  }
}

/** Lo que ve el cliente al escanear el QR del ticket. Sin datos personales. */
export type OrderTracking = {
  turn: number;
  /** null si la venta fue anulada. */
  status: KitchenStatus | null;
  paidAt: Date;
  startedAt: Date | null;
  dispatchedAt: Date | null;
  items: KitchenItem[];
};
