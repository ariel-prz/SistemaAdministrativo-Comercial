import { AsyncLocalStorage } from "node:async_hooks";
import type { SessionUser } from "./session";
import type { AuditActor, AuditActorSource } from "./repositories";

type Scope = { ip: string | null; user: SessionUser | null };

/**
 * Alcance de una petición HTTP: `api()` lo abre con la IP y `requireRole()` le pone el
 * usuario. DrizzleUnitOfWork lo lee para anotar quién escribe, sin que cada servicio
 * tenga que recibir el usuario por parámetro.
 */
export class RequestScope implements AuditActorSource {
  private readonly storage = new AsyncLocalStorage<Scope>();

  run<T>(ip: string | null, fn: () => T): T {
    return this.storage.run({ ip, user: null }, fn);
  }

  setUser(user: SessionUser) {
    const scope = this.storage.getStore();
    if (scope) scope.user = user;
  }

  current(): AuditActor | null {
    const scope = this.storage.getStore();
    if (!scope) return null;
    return {
      userId: scope.user?.id ?? null,
      userName: scope.user?.name ?? null,
      role: scope.user?.role ?? null,
      ip: scope.ip,
      origin: "api",
    };
  }
}

export const requestScope = new RequestScope();

/**
 * IP del cliente. En Vercel `x-forwarded-for` lo fija la plataforma; el primer valor es el
 * cliente. Se recorta a 64 caracteres para que un encabezado inventado no llene la auditoría.
 */
export function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || req.headers.get("x-real-ip")?.trim() || null;
  return ip ? ip.slice(0, 64) : null;
}
