import { describe, expect, it } from "vitest";
import { TrackingCodec } from "./TrackingCodec";

describe("TrackingCodec", () => {
  const codec = new TrackingCodec("clave-de-prueba-clave-de-prueba-123");

  it("ida y vuelta, determinista, sin el id a la vista", () => {
    for (const id of [1, 23, 4096, 0xffffffff]) {
      const code = codec.encode(id);
      expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(codec.encode(id)).toBe(code);
      expect(codec.decode(code)).toBe(id);
    }
    expect(codec.encode(1)).not.toBe(codec.encode(2));
  });

  it("rechaza códigos alterados, de otra clave o mal formados", () => {
    const code = codec.encode(42);
    const tampered = (code[5] === "A" ? "B" : "A").padStart(1);
    expect(codec.decode(code.slice(0, 5) + tampered + code.slice(6))).toBeNull();
    expect(new TrackingCodec("otra-clave-otra-clave-otra-clave-12").decode(code)).toBeNull();
    for (const bad of ["", "42", "x".repeat(43), "../../etc", code + "A"]) expect(codec.decode(bad)).toBeNull();
  });

  it("no acepta ids fuera de rango", () => {
    expect(() => codec.encode(0)).toThrow(RangeError);
    expect(() => codec.encode(1.5)).toThrow(RangeError);
  });
});
