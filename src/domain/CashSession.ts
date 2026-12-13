import { ConflictError, ValidationError } from "./errors";
import { Money } from "./Money";

/** Fondo de caja sugerido al abrir: $100. El cajero o el admin pueden cambiarlo. */
export const DEFAULT_OPENING_FLOAT_CENTS = 10_000;

export type CashSessionStatus = "abierta" | "cerrada";

/** Lo cobrado en el turno, por método. Solo ventas no anuladas. */
export type CashSessionTotals = {
  salesCount: number;
  /** Efectivo recibido de los clientes. */
  cashTendered: Money;
  /** Vueltos entregados. */
  changeGiven: Money;
  card: Money;
  transfer: Money;
  /** Entradas (+) y salidas (−) manuales de efectivo por el cajón, en centavos con signo. */
  drawerMovementsCents: number;
};

/** Lo que queda guardado al cerrar el turno. */
export type CashSessionClosing = {
  salesCount: number;
  /** Efectivo neto de ventas: recibido − vueltos. */
  cashNet: Money;
  card: Money;
  transfer: Money;
  drawerMovementsCents: number;
  expectedCash: Money;
  counted: Money;
  /** contado − esperado: positivo = sobrante, negativo = faltante. */
  differenceCents: number;
};

export type CashSessionCount = {
  counted: Money;
  closedBy: number;
  closedAt: Date;
  note: string | null;
};

export type CashSessionProps = {
  id: number;
  status: CashSessionStatus;
  openedBy: number;
  openedByName?: string | null;
  openedAt: Date;
  openingFloat: Money;
  closedBy: number | null;
  closedByName?: string | null;
  closedAt: Date | null;
  /** Totales congelados al cerrar. Nulos mientras está abierta. */
  frozen: CashSessionClosing | null;
  note: string | null;
};

/** Ya hay un turno abierto: no se puede abrir otro. */
export class CashSessionAlreadyOpenError extends ConflictError {
  override readonly code = "caja_abierta";
  constructor(readonly sessionId: number) {
    super("Ya hay una caja abierta. Ciérrala antes de abrir otra.");
  }
  override get details() {
    return { sessionId: this.sessionId };
  }
}

/** No hay turno abierto: no se puede vender ni cerrar. */
export class CashRegisterClosedError extends ConflictError {
  override readonly code = "caja_cerrada";
  constructor() {
    super("La caja está cerrada. Abre la caja para poder vender.");
  }
}

/** Arqueo de un turno: cuánto efectivo debería haber y cuánto se contó. */
export class CashSession {
  constructor(private readonly props: CashSessionProps) {}

  /** Valida el fondo de apertura (en centavos, entero y razonable). */
  static assertOpeningFloat(cents: number): Money {
    if (!Number.isSafeInteger(cents) || cents < 0) throw new ValidationError("El fondo de caja debe ser un monto válido");
    return Money.of(cents);
  }

  /** fondo + efectivo recibido − vueltos ± movimientos del cajón. Nunca negativo. */
  static expectedCash(
    openingFloat: Money,
    totals: Pick<CashSessionTotals, "cashTendered" | "changeGiven" | "drawerMovementsCents">,
  ): Money {
    const cents = openingFloat.cents + totals.cashTendered.cents - totals.changeGiven.cents + totals.drawerMovementsCents;
    if (cents < 0) throw new ValidationError("No hay suficiente efectivo en la caja para esa salida");
    return Money.of(cents);
  }

  get id() {
    return this.props.id;
  }
  get status() {
    return this.props.status;
  }
  get isOpen() {
    return this.props.status === "abierta";
  }
  get openedBy() {
    return this.props.openedBy;
  }
  get openedByName() {
    return this.props.openedByName ?? null;
  }
  get openedAt() {
    return this.props.openedAt;
  }
  get openingFloat() {
    return this.props.openingFloat;
  }
  get closedBy() {
    return this.props.closedBy;
  }
  get closedByName() {
    return this.props.closedByName ?? null;
  }
  get closedAt() {
    return this.props.closedAt;
  }
  get note() {
    return this.props.note;
  }
  get frozen() {
    return this.props.frozen;
  }

  /** Resumen con los totales dados (en vivo si está abierta). */
  summarize(totals: CashSessionTotals) {
    const cashNet = totals.cashTendered.subtract(totals.changeGiven);
    return {
      ...totals,
      cashNet,
      expectedCash: CashSession.expectedCash(this.openingFloat, totals),
      totalSales: cashNet.add(totals.card).add(totals.transfer),
    };
  }

  /** Cierra con lo contado. Devuelve los valores a guardar; no muta. */
  close(totals: CashSessionTotals, count: CashSessionCount) {
    if (!this.isOpen) throw new ConflictError("Esta caja ya está cerrada");
    if (count.note && count.note.length > 500) throw new ValidationError("La nota admite hasta 500 caracteres");
    const summary = this.summarize(totals);
    return {
      ...summary,
      counted: count.counted,
      differenceCents: count.counted.cents - summary.expectedCash.cents,
      closedBy: count.closedBy,
      closedAt: count.closedAt,
      note: count.note?.trim() || null,
    };
  }
}
