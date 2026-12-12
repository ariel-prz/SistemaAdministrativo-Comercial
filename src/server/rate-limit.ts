/**
 * Límite de intentos de login en memoria (ventana fija).
 * En Vercel cada instancia tiene su propio contador: frena fuerza bruta casual,
 * no un ataque distribuido. Para eso haría falta un almacén compartido (Redis/Turso).
 */
export class TooManyAttemptsError extends Error {
  readonly status = 429;
  readonly code = "too_many_attempts";
  constructor(readonly details: { retryAfterSeconds: number }) {
    super(`Demasiados intentos. Espera ${Math.ceil(details.retryAfterSeconds / 60)} min e inténtalo otra vez.`);
  }
}

type Bucket = { count: number; resetAt: number };

export class FixedWindowLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Lanza 429 si la clave ya agotó sus intentos en la ventana actual. */
  assertAllowed(key: string): void {
    const b = this.live(key);
    if (b && b.count >= this.max) {
      throw new TooManyAttemptsError({ retryAfterSeconds: Math.ceil((b.resetAt - this.now()) / 1000) });
    }
  }

  hit(key: string): void {
    const b = this.live(key) ?? { count: 0, resetAt: this.now() + this.windowMs };
    b.count += 1;
    this.buckets.set(key, b);
    if (this.buckets.size > 10_000) this.sweep();
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }

  private live(key: string): Bucket | undefined {
    const b = this.buckets.get(key);
    if (b && b.resetAt <= this.now()) {
      this.buckets.delete(key);
      return undefined;
    }
    return b;
  }

  private sweep() {
    for (const [k, b] of this.buckets) if (b.resetAt <= this.now()) this.buckets.delete(k);
  }
}

/** IP del cliente según el proxy de Vercel. */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

const WINDOW_MS = 15 * 60 * 1000;

/** Login: 5 fallos por correo+IP y 30 por IP cada 15 min. Un login correcto limpia el par correo+IP. */
export class LoginGuard {
  constructor(
    readonly perAccount = new FixedWindowLimiter(5, WINDOW_MS),
    readonly perIp = new FixedWindowLimiter(30, WINDOW_MS),
  ) {}

  private keys(ip: string, email: string) {
    return { account: `${ip}|${email.trim().toLowerCase()}`, ip };
  }

  assertAllowed(ip: string, email: string) {
    const k = this.keys(ip, email);
    this.perIp.assertAllowed(k.ip);
    this.perAccount.assertAllowed(k.account);
  }

  failed(ip: string, email: string) {
    const k = this.keys(ip, email);
    this.perIp.hit(k.ip);
    this.perAccount.hit(k.account);
  }

  succeeded(ip: string, email: string) {
    this.perAccount.reset(this.keys(ip, email).account);
  }
}

export const loginGuard = new LoginGuard();
