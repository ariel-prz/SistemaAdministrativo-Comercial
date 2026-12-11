import { eq } from "drizzle-orm";
import { users, type Role } from "@/db/schema";
import { DrizzleRepository } from "./DrizzleRepository";

export type UserRecord = {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  active: boolean;
};

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: number): Promise<UserRecord | null>;
}

export class DrizzleUserRepository extends DrizzleRepository implements UserRepository {
  async findByEmail(email: string): Promise<UserRecord | null> {
    const [row] = await this.db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
    return row ?? null;
  }

  async findById(id: number): Promise<UserRecord | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  }
}
