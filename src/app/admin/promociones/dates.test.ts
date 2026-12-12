import { describe, expect, it } from "vitest";
import { endOfDayIso, startOfDayIso, toDayInput } from "./dates";

describe("fechas de vigencia en hora de Ecuador", () => {
  it("el día completo va de 00:00 a 23:59:59 en UTC-5", () => {
    expect(new Date(startOfDayIso("2026-12-11")!).toISOString()).toBe("2026-12-11T05:00:00.000Z");
    expect(new Date(endOfDayIso("2026-12-11")!).toISOString()).toBe("2026-12-12T04:59:59.000Z");
    expect(startOfDayIso("")).toBeNull();
  });
  it("vuelve al mismo día al editar", () => {
    expect(toDayInput(endOfDayIso("2026-12-31"))).toBe("2026-12-31");
    expect(toDayInput(null)).toBe("");
  });
});
