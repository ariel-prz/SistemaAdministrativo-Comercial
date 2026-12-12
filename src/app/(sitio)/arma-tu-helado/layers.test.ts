import { describe, expect, it } from "vitest";
import { buildSteps, referenceTotal, sortToppings, toppingStyle } from "./layers";

const o = (id: number, name: string, priceCents = 50) => ({ id, name, priceCents, color: "#000000" });

describe("Arma tu helado", () => {
  it("reconoce el estilo de cada topping por su nombre", () => {
    expect(toppingStyle("Extra salsa de chocolate")).toBe("drip");
    expect(toppingStyle("Extra crema")).toBe("swirl");
    expect(toppingStyle("Extra granola")).toBe("bits");
  });

  it("el timelapse va del recipiente a la crema", () => {
    const steps = buildSteps("cono", [o(1, "Mora"), o(2, "Coco")], [o(3, "Extra crema"), o(4, "Extra granola"), o(5, "Salsa de chocolate")]);
    expect(steps).toEqual(["Cono de galleta", "Mora", "Coco", "Salsa de chocolate", "Extra granola", "Extra crema"]);
  });

  it("no cambia el arreglo original al ordenar", () => {
    const t = [o(1, "Extra crema"), o(2, "Salsa de chocolate")];
    sortToppings(t);
    expect(t[0].name).toBe("Extra crema");
  });

  it("suma sabores y toppings en centavos", () => {
    expect(referenceTotal([o(1, "Mora", 150), o(1, "Mora", 150)], [o(3, "Crema", 50)])).toBe(350);
  });
});
