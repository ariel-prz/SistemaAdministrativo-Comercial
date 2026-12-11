import "server-only";
import { cookies } from "next/headers";
import { db } from "@/db/client";
import type { Role } from "@/db/schema";
import { DrizzleUserRepository } from "./repositories/UserRepository";
import { AuthService } from "./services/AuthService";
import { SESSION_COOKIE, type SessionUser } from "./session";

// Se moverá a src/server/container.ts cuando exista.
export const authService = new AuthService(new DrizzleUserRepository(db));

async function sessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/** Usuario actual o null. Para pantallas (Server Components). */
export async function getCurrentUser(): Promise<SessionUser | null> {
  return authService.resolve(await sessionToken());
}

/**
 * Llamar al inicio de CADA ruta de API protegida. El proxy no basta,
 * porque la API se puede llamar directo.
 *   const user = await requireRole("admin");
 *   const user = await requireRole("admin", "cajero");
 */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  return authService.authorize(await sessionToken(), roles);
}
