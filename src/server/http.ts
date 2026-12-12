/** Respuestas y errores uniformes para las rutas de API. */
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { MoneyError } from "./money";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "error",
  ) {
    super(message);
  }
}

export function jsonError(status: number, message: string, code = "error", details?: unknown) {
  return NextResponse.json({ error: { code, message, details } }, { status });
}

function isStatusError(err: unknown): err is Error & { status: number; code: string } {
  if (!(err instanceof Error)) return false;
  const e = err as Error & { status?: unknown; code?: unknown };
  return typeof e.status === "number" && e.status >= 400 && e.status < 600 && typeof e.code === "string";
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Envuelve un route handler: traduce errores conocidos a JSON y oculta los demás. */
export function api<C = unknown>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      // HttpError y cualquier DomainError (src/domain/errors.ts) traen su propio status y code.
      if (isStatusError(err)) {
        return jsonError(err.status, err.message, err.code, (err as { details?: unknown }).details);
      }
      if (err instanceof ZodError) {
        return jsonError(400, "Datos inválidos", "validation", err.issues.map((i) => ({ path: i.path, message: i.message })));
      }
      if (err instanceof MoneyError) return jsonError(400, err.message, "money");
      console.error(err);
      return jsonError(500, "Error interno del servidor", "internal");
    }
  };
}

/** Lee el cuerpo JSON sin reventar si viene vacío o mal formado. */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "El cuerpo debe ser JSON válido", "bad_json");
  }
}
