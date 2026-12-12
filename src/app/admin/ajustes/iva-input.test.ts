import { describe, expect, it } from "vitest";
import { bpsToPercentText, percentToBps } from "./iva-input";

describe("percentToBps", () => {
  it("acepta enteros y decimales con coma o punto", () => {
    expect(percentToBps("15")).toBe(1500);
    expect(percentToBps("12,5")).toBe(1250);
    expect(percentToBps(" 0 ")).toBe(0);
  });
  it("rechaza texto, negativos y más de 100 %", () => {
    expect(percentToBps("abc")).toBeNull();
    expect(percentToBps("-1")).toBeNull();
    expect(percentToBps("100.01")).toBeNull();
    expect(percentToBps("")).toBeNull();
  });
  it("vuelve al texto con coma decimal", () => {
    expect(bpsToPercentText(1250)).toBe("12,5");
  });
});
