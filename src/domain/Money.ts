import {
  formatUSD,
  lineTotal,
  MoneyError,
  parseToCents,
} from "@/server/money";

/**
 * Value object de dinero: inmutable, siempre en centavos enteros >= 0.
 * Envuelve las funciones probadas de src/server/money.ts.
 */
export class Money {
  private constructor(readonly cents: number) {}

  static readonly ZERO = new Money(0);

  static of(cents: number): Money {
    if (!Number.isSafeInteger(cents) || cents < 0) {
      throw new MoneyError(`Centavos inválidos: ${cents}`);
    }
    return cents === 0 ? Money.ZERO : new Money(cents);
  }

  /** Texto de formulario ("2,50", "$ 1.234,56") a Money, sin floats. */
  static parse(input: string): Money {
    return Money.of(parseToCents(input));
  }

  static sum(values: Money[]): Money {
    return values.reduce((acc, m) => acc.add(m), Money.ZERO);
  }

  add(other: Money): Money {
    return Money.of(this.cents + other.cents);
  }

  /** Lanza si el resultado sería negativo. */
  subtract(other: Money): Money {
    if (other.cents > this.cents) {
      throw new MoneyError("La resta dejaría un monto negativo");
    }
    return Money.of(this.cents - other.cents);
  }

  times(qty: number): Money {
    return Money.of(lineTotal(this.cents, qty));
  }

  equals(other: Money): boolean {
    return this.cents === other.cents;
  }

  greaterThan(other: Money): boolean {
    return this.cents > other.cents;
  }

  lessThan(other: Money): boolean {
    return this.cents < other.cents;
  }

  isZero(): boolean {
    return this.cents === 0;
  }

  format(): string {
    return formatUSD(this.cents);
  }

  /** En JSON viaja como entero de centavos, nunca como dólares. */
  toJSON(): number {
    return this.cents;
  }

  toString(): string {
    return this.format();
  }
}
