import { eq } from "drizzle-orm";
import { customers } from "@/db/schema";
import { Customer } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export interface CustomerRepository {
  findById(id: number): Promise<Customer | null>;
  findByIdNumber(idNumber: string): Promise<Customer | null>;
  /** Crea el cliente o actualiza su nombre y correo. Devuelve el id. */
  upsert(customer: Customer): Promise<number>;
}

export class DrizzleCustomerRepository extends DrizzleRepository implements CustomerRepository {
  async findById(id: number) {
    const [row] = await this.db.select().from(customers).where(eq(customers.id, id));
    return row ? new Customer(row.id, row.idNumber, row.name, row.email) : null;
  }

  async findByIdNumber(idNumber: string) {
    const [row] = await this.db.select().from(customers).where(eq(customers.idNumber, idNumber));
    return row ? new Customer(row.id, row.idNumber, row.name, row.email) : null;
  }

  async upsert(customer: Customer) {
    const set = customer.isFinalConsumer()
      ? { idNumber: customer.idNumber } // no renombrar al Consumidor final
      : { name: customer.name, email: customer.email };
    const [row] = await this.db
      .insert(customers)
      .values({ idNumber: customer.idNumber, name: customer.name, email: customer.email })
      .onConflictDoUpdate({ target: customers.idNumber, set })
      .returning({ id: customers.id });
    return row.id;
  }
}
