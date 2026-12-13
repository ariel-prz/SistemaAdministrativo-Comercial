import { createCipheriv, createDecipheriv, createHash, createHmac } from "node:crypto";

const DEV_SECRET = "dev-only-secret-change-me-dev-only-secret";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const ID_BYTES = 4;

/**
 * Código público del QR de turno. Cifra el id de la venta (AES-256-GCM) para que
 * el enlace no revele cuántas ventas hay ni se pueda adivinar el de otro cliente.
 * El IV sale de un HMAC del id: el mismo pedido da siempre el mismo código (reimpresión).
 */
export class TrackingCodec {
  private cachedKey: Buffer | undefined;

  /** `secret` puede ser una función: el secreto se lee recién al primer uso (no durante el build). */
  constructor(private readonly secret: string | (() => string)) {}

  static fromEnv(): TrackingCodec {
    return new TrackingCodec(() => {
      const secret = process.env.AUTH_SECRET;
      if (secret) return secret;
      if (process.env.NODE_ENV === "production") throw new Error("Falta AUTH_SECRET");
      return DEV_SECRET;
    });
  }

  private get key(): Buffer {
    // Clave propia derivada del secreto: no se reutiliza la de las sesiones tal cual.
    const secret = typeof this.secret === "function" ? this.secret() : this.secret;
    return (this.cachedKey ??= createHash("sha256").update(`rosinelda:turno:${secret}`).digest());
  }

  encode(saleId: number): string {
    if (!Number.isInteger(saleId) || saleId <= 0 || saleId > 0xffffffff) throw new RangeError("saleId fuera de rango");
    const plain = Buffer.alloc(ID_BYTES);
    plain.writeUInt32BE(saleId);
    const iv = createHmac("sha256", this.key).update(plain).digest().subarray(0, IV_BYTES);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const body = Buffer.concat([cipher.update(plain), cipher.final()]);
    return Buffer.concat([iv, body, cipher.getAuthTag()]).toString("base64url");
  }

  /** Id de la venta, o null si el código no es nuestro o fue alterado. */
  decode(code: string): number | null {
    if (!/^[A-Za-z0-9_-]{40,48}$/.test(code)) return null;
    const raw = Buffer.from(code, "base64url");
    if (raw.length !== IV_BYTES + ID_BYTES + TAG_BYTES) return null;
    try {
      const decipher = createDecipheriv("aes-256-gcm", this.key, raw.subarray(0, IV_BYTES));
      decipher.setAuthTag(raw.subarray(IV_BYTES + ID_BYTES));
      const plain = Buffer.concat([decipher.update(raw.subarray(IV_BYTES, IV_BYTES + ID_BYTES)), decipher.final()]);
      const id = plain.readUInt32BE();
      return id > 0 ? id : null;
    } catch {
      return null;
    }
  }
}
