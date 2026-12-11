import bcrypt from "bcryptjs";
import type { Role } from "@/db/schema";
import { HttpError } from "../http";
import type { UserRepository } from "../repositories/UserRepository";
import { signSession, verifySession, type SessionUser } from "../session";

// Hash válido de una contraseña aleatoria: se compara igual cuando el correo no existe,
// para que el tiempo de respuesta no revele qué correos están registrados.
const DUMMY_HASH = "$2b$10$0FcNN4nHaIFKcGVjyIh1SezGE4pNztA/jnnDl8zyXeEjIGbIbyAbm";

export class AuthService {
  constructor(private readonly users: UserRepository) {}

  /** Valida credenciales y devuelve el usuario y el token de sesión. */
  async login(email: string, password: string): Promise<{ user: SessionUser; token: string }> {
    const record = await this.users.findByEmail(email.trim());
    const ok = await bcrypt.compare(password, record?.passwordHash ?? DUMMY_HASH);
    if (!record || !ok || !record.active) {
      throw new HttpError(401, "Correo o contraseña incorrectos", "invalid_credentials");
    }
    const user: SessionUser = { id: record.id, name: record.name, role: record.role };
    return { user, token: await signSession(user) };
  }

  /** Token -> usuario vigente. Revisa la base: un usuario desactivado pierde la sesión al instante. */
  async resolve(token: string | undefined | null): Promise<SessionUser | null> {
    const session = await verifySession(token);
    if (!session) return null;
    const record = await this.users.findById(session.id);
    if (!record || !record.active) return null;
    return { id: record.id, name: record.name, role: record.role };
  }

  /** Lanza 401 sin sesión y 403 si el rol no está permitido. */
  async authorize(token: string | undefined | null, roles: readonly Role[]): Promise<SessionUser> {
    const user = await this.resolve(token);
    if (!user) throw new HttpError(401, "Inicia sesión para continuar", "unauthenticated");
    if (roles.length > 0 && !roles.includes(user.role)) {
      throw new HttpError(403, "No tienes permiso para esta acción", "forbidden");
    }
    return user;
  }
}
