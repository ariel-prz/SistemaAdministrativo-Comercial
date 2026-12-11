/**
 * Errores de dominio. Cada subclase sabe su código HTTP y un código estable,
 * así la capa HTTP traduce cualquier DomainError sin conocer las subclases.
 */
export abstract class DomainError extends Error {
  abstract readonly status: number;
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }

  /** Datos extra para el cliente (ej. qué insumos faltan). */
  get details(): unknown {
    return undefined;
  }
}

export class ValidationError extends DomainError {
  readonly status = 400;
  readonly code = "validation";
}

export class UnauthorizedError extends DomainError {
  readonly status = 401;
  readonly code = "unauthorized";
}

export class PaymentRejectedError extends DomainError {
  readonly status = 402;
  readonly code = "payment_rejected";
  constructor(
    message: string,
    /** Id del intento rechazado guardado en payment_attempts. */
    readonly attemptId?: number,
  ) {
    super(message);
  }

  override get details() {
    return { attemptId: this.attemptId };
  }
}

export class ForbiddenError extends DomainError {
  readonly status = 403;
  readonly code = "forbidden";
}

export class NotFoundError extends DomainError {
  readonly status = 404;
  readonly code = "not_found";
  constructor(entity: string, id: number | string) {
    super(`${entity} ${id} no existe`);
  }
}

export class ConflictError extends DomainError {
  readonly status: number = 409;
  readonly code: string = "conflict";
}

export type StockShortage = {
  supplyId: number;
  name: string;
  required: number;
  available: number;
};

export class InsufficientStockError extends ConflictError {
  override readonly code = "insufficient_stock";
  constructor(readonly shortages: StockShortage[]) {
    super(`Stock insuficiente: ${shortages.map((s) => s.name).join(", ")}`);
  }

  override get details() {
    return { shortages: this.shortages };
  }
}
