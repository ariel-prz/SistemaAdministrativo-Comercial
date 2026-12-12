import { describe, expect, it } from "vitest";
import { isSuspiciousPriceChange, priceChangeLabel } from "./price-check";

describe("isSuspiciousPriceChange", () => {
  it.each([
    [375, 3755, true], // un dígito de más
    [450, 45, true], // un dígito de menos
    [450, 900, false], // el doble justo aún pasa
    [450, 901, true],
    [450, 225, false],
    [450, 224, true],
    [450, 500, false],
    [0, 500, false], // sin precio previo no hay con qué comparar
  ])("%i -> %i: %s", (a, b, expected) => {
    expect(isSuspiciousPriceChange(a, b)).toBe(expected);
  });

  it("etiqueta del cambio", () => {
    expect(priceChangeLabel(450, 3755)).toBe("+734 %");
    expect(priceChangeLabel(450, 45)).toBe("−90 %");
  });
});
