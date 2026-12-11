import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { signSession, verifySession } from "./session";

const user = { id: 7, name: "Cajero Demo", role: "cajero" as const };

describe("session", () => {
  it("firma y verifica", async () => {
    expect(await verifySession(await signSession(user))).toEqual(user);
  });

  it("rechaza token vencido", async () => {
    const old = await signSession(user, Date.now() - 13 * 60 * 60 * 1000);
    expect(await verifySession(old)).toBeNull();
  });

  it("rechaza token alterado o vacío", async () => {
    const token = await signSession(user);
    const [h, , s] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "1", name: "x", role: "admin" })).toString("base64url");
    expect(await verifySession(`${h}.${forged}.${s}`)).toBeNull();
    expect(await verifySession("")).toBeNull();
    expect(await verifySession("basura")).toBeNull();
  });

  it("rechaza token firmado con otra clave", async () => {
    const other = await new SignJWT({ name: "x", role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("1")
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("otra-clave-otra-clave-otra-clave-otra"));
    expect(await verifySession(other)).toBeNull();
  });

  it("rechaza rol desconocido", async () => {
    const t = await signSession({ ...user, role: "root" as never });
    expect(await verifySession(t)).toBeNull();
  });
});
