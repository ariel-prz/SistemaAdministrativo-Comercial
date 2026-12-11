import { ValidationError } from "./errors";

export const FINAL_CONSUMER_ID = "9999999999";

/** Cliente de la factura. Cédula (10 dígitos) o RUC (13), o Consumidor final. */
export class Customer {
  constructor(
    readonly id: number | null,
    readonly idNumber: string,
    readonly name: string,
    readonly email: string | null = null,
  ) {
    if (!/^(\d{10}|\d{13})$/.test(idNumber)) {
      throw new ValidationError("La cédula debe tener 10 dígitos o el RUC 13");
    }
    if (name.trim() === "") throw new ValidationError("El cliente necesita nombre");
  }

  static finalConsumer(): Customer {
    return new Customer(null, FINAL_CONSUMER_ID, "Consumidor final");
  }

  isFinalConsumer(): boolean {
    return this.idNumber === FINAL_CONSUMER_ID;
  }
}
