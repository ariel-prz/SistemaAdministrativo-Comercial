/**
 * Sesión: JWT HS256 firmado con AUTH_SECRET, guardado en una cookie httpOnly.
 * Sin dependencias de next/headers para poder usarse en el proxy y en tests.
 */
import { jwtVerify, SignJWT } from "jose";
import { ROLES, type Role } from "@/db/schema";

export const SESSION_COOKIE = "rosinelda_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // un turno largo

export type SessionUser = { id: number; name: string; role: Role };

const DEV_SECRET = "dev-only-secret-change-me-dev-only-secret";

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") throw new Error("Falta AUTH_SECRET");
    return new TextEncoder().encode(DEV_SECRET);
  }
  if (secret.length < 32) throw new Error("AUTH_SECRET debe tener al menos 32 caracteres");
  return new TextEncoder().encode(secret);
}

export async function signSession(user: SessionUser, now = Date.now()): Promise<string> {
  return new SignJWT({ name: user.name, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt(Math.floor(now / 1000))
    .setExpirationTime(Math.floor(now / 1000) + SESSION_TTL_SECONDS)
    .sign(secretKey());
}

/** Devuelve null si el token falta, está vencido, alterado o mal formado. */
export async function verifySession(token: string | undefined | null): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    const role = payload.role;
    const name = payload.name;
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    if (typeof role !== "string" || !(ROLES as readonly string[]).includes(role)) return null;
    if (typeof name !== "string") return null;
    return { id, name, role: role as Role };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
