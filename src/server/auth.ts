import "server-only";
import { cookies } from "next/headers";
import type { Role } from "@/db/schema";
import { getContainer } from "./container";
import { requestScope } from "./RequestScope";
import { SESSION_COOKIE, type SessionUser } from "./session";

const authService = () => getContainer().auth;

async function sessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/** Usuario actual o null. Para pantallas (Server Components). */
export async function getCurrentUser(): Promise<SessionUser | null> {
  return authService().resolve(await sessionToken());
}

/**
 * Llamar al inicio de CADA ruta de API protegida. El proxy no basta,
 * porque la API se puede llamar directo.
 *   const user = await requireRole("admin");
 *   const user = await requireRole("admin", "cajero");
 */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await authService().authorize(await sessionToken(), roles);
  requestScope.setUser(user); // la auditoría registra a esta persona
  return user;
}
