import { describe, expect, it } from "vitest";
import { niceTicks, shortDay } from "./scale";

describe("niceTicks", () => {
  it("redondea el tope hacia arriba con pasos limpios", () => {
    expect(niceTicks(4730)).toEqual([0, 2000, 4000, 6000]);
    expect(niceTicks(100)).toEqual([0, 25, 50, 75, 100]);
  });
  it("sin datos devuelve una escala mínima", () => {
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});

describe("shortDay", () => {
  it("no corre la fecha por el huso", () => {
    expect(shortDay("2026-12-07")).toMatch(/7$/);
  });
});
