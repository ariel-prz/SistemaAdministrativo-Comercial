import { describe, expect, it } from "vitest";
import { flavorOfTheDay } from "./DashboardService";

const u = (name: string, grams: number, supplyId = 1) => ({ supplyId, name: `Helado de ${name}`, grams });

describe("flavorOfTheDay", () => {
  it("más y menos vendido, con bolas aproximadas", () => {
    const r = flavorOfTheDay([u("mora", 900), u("coco", 0), u("taxo", 180)]);
    expect(r.best).toEqual({ name: "mora", grams: 900, scoops: 10 });
    expect(r.worst).toEqual({ name: "coco", grams: 0, scoops: 0 });
    expect(r.ranking.map((f) => f.name)).toEqual(["mora", "taxo", "coco"]);
  });

  it("sin ventas no hay más vendido; sin sabores no hay nada", () => {
    expect(flavorOfTheDay([u("mora", 0), u("coco", 0)]).best).toBeNull();
    expect(flavorOfTheDay([])).toEqual({ best: null, worst: null, ranking: [] });
  });

  it("un solo sabor no es a la vez el más y el menos vendido", () => {
    const r = flavorOfTheDay([u("mora", 90)]);
    expect(r.best?.name).toBe("mora");
    expect(r.worst).toBeNull();
  });
});
