import { ValidationError } from "./errors";
import { Money } from "./Money";

export type LedgerAccount = "efectivo" | "banco";
export type LedgerKind =
  | "saldo_inicial"
  | "ventas"
  | "diferencia_caja"
  | "pago_proveedor"
  | "impuesto"
  | "ingreso_adicional"
  | "transferencia"
  | "correccion";

/** Movimientos que el admin registra a mano y en qué sentido mueven el dinero. */
export const MANUAL_KINDS = {
  saldo_inicial: "entrada",
  ingreso_adicional: "entrada",
  pago_proveedor: "salida",
  impuesto: "salida",
} as const satisfies Partial<Record<LedgerKind, "entrada" | "salida">>;
export type ManualKind = keyof typeof MANUAL_KINDS;

export const LEDGER_KIND_LABELS: Record<LedgerKind, string> = {
  saldo_inicial: "Saldo inicial",
  ventas: "Ventas",
  diferencia_caja: "Diferencia de caja",
  pago_proveedor: "Pago a proveedor",
  impuesto: "Impuesto",
  ingreso_adicional: "Ingreso adicional",
  transferencia: "Transferencia entre cuentas",
  correccion: "Corrección",
};

export const LEDGER_ACCOUNT_LABELS: Record<LedgerAccount, string> = { efectivo: "Efectivo", banco: "Banco" };

export type LedgerEntryProps = {
  id: number;
  account: LedgerAccount;
  kind: LedgerKind;
  /** Con signo: + entra, − sale. */
  amountCents: number;
  description: string;
  occurredAt: Date;
  cashSessionId: number | null;
  groupId: string | null;
  reversesId: number | null;
  /** Id de la corrección que la revirtió, si existe. */
  reversedById: number | null;
  userId: number | null;
  userName: string | null;
  createdAt: Date;
};

/** Fila nueva para el libro (sin id). */
export type NewLedgerEntry = Omit<LedgerEntryProps, "id" | "reversedById" | "userName" | "createdAt">;

/** Un movimiento del libro de tesorería. Inmutable: se corrige con otro movimiento. */
export class LedgerEntry {
  constructor(readonly props: LedgerEntryProps) {}

  get id() {
    return this.props.id;
  }
  get isReversed() {
    return this.props.reversedById !== null;
  }
  get isCorrection() {
    return this.props.kind === "correccion";
  }

  /** Arma un movimiento manual: el admin escribe el monto en positivo y aquí se le pone el signo. */
  static manual(input: {
    kind: ManualKind;
    account: LedgerAccount;
    amount: Money;
    description: string;
    occurredAt: Date;
    userId: number;
    cashSessionId: number | null;
  }): NewLedgerEntry {
    if (input.amount.cents === 0) throw new ValidationError("El monto debe ser mayor que cero");
    if (input.cashSessionId !== null && input.account !== "efectivo") {
      throw new ValidationError("Solo el efectivo puede pasar por el cajón");
    }
    const sign = MANUAL_KINDS[input.kind] === "salida" ? -1 : 1;
    return {
      account: input.account,
      kind: input.kind,
      amountCents: sign * input.amount.cents,
      description: LedgerEntry.cleanDescription(input.description),
      occurredAt: input.occurredAt,
      cashSessionId: input.cashSessionId,
      groupId: null,
      reversesId: null,
      userId: input.userId,
    };
  }

  /** Dos filas que mueven el mismo monto de una cuenta a la otra (ej. depósito del efectivo al banco). */
  static transfer(input: {
    from: LedgerAccount;
    amount: Money;
    description: string;
    occurredAt: Date;
    userId: number;
    groupId: string;
    cashSessionId: number | null;
  }): [NewLedgerEntry, NewLedgerEntry] {
    if (input.amount.cents === 0) throw new ValidationError("El monto debe ser mayor que cero");
    const to: LedgerAccount = input.from === "efectivo" ? "banco" : "efectivo";
    const description = LedgerEntry.cleanDescription(input.description);
    const base = { kind: "transferencia" as const, description, occurredAt: input.occurredAt, groupId: input.groupId, reversesId: null, userId: input.userId };
    return [
      { ...base, account: input.from, amountCents: -input.amount.cents, cashSessionId: input.from === "efectivo" ? input.cashSessionId : null },
      { ...base, account: to, amountCents: input.amount.cents, cashSessionId: to === "efectivo" ? input.cashSessionId : null },
    ];
  }

  /** Solo se corrigen movimientos manuales; ventas y diferencias salen del cierre de caja. */
  get isReversible() {
    return this.props.kind in MANUAL_KINDS || this.props.kind === "transferencia";
  }

  /**
   * Corrección que deja en cero a esta fila. `openSessionId`: el turno abierto, si el
   * movimiento original pasó por ese mismo cajón (la plata vuelve al cajón).
   */
  reversal(input: { reason: string; userId: number; occurredAt: Date; groupId: string | null; openSessionId: number | null }): NewLedgerEntry {
    if (!this.isReversible) throw new ValidationError("Este movimiento no se puede corregir aquí");
    return {
      account: this.props.account,
      kind: "correccion",
      amountCents: -this.props.amountCents,
      description: LedgerEntry.cleanDescription(`Corrige #${this.props.id}: ${input.reason}`),
      occurredAt: input.occurredAt,
      cashSessionId: this.props.cashSessionId !== null && this.props.cashSessionId === input.openSessionId ? input.openSessionId : null,
      groupId: input.groupId,
      reversesId: this.props.id,
      userId: input.userId,
    };
  }

  static cleanDescription(text: string): string {
    const t = text.trim().replace(/\s+/g, " ");
    if (t.length < 3) throw new ValidationError("Describe el movimiento (al menos 3 caracteres)");
    return t.slice(0, 200);
  }
}
