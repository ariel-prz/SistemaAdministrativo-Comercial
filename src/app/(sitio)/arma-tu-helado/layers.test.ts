import { describe, expect, it } from "vitest";
import {
  buildSteps,
  buildToppingCatalog,
  layerShape,
  parsePresetLayers,
  presetTotal,
  referenceTotal,
  rotateFlavor,
  sortToppings,
  toppingStyle,
  type MenuPreset,
  selectLayeredPresets,
} from "./layers";

const o = (id: number, name: string, priceCents = 50, color = "#000000") => ({ id, name, priceCents, color });

const FLAVORS = [
  o(1, "Helado de coco", 150, "#FFFDF7"),
  o(2, "Helado de guanábana", 150, "#F4F1E6"),
  o(3, "Helado de mora", 150, "#8E2A5B"),
  o(4, "Helado de naranjilla", 150, "#F2A93B"),
  o(5, "Helado de taxo", 150, "#F5CE3E"),
];

describe("Arma tu helado", () => {
  it("reconoce el estilo de cada topping por su nombre", () => {
    expect(toppingStyle("Extra salsa de chocolate")).toBe("drip");
    expect(toppingStyle("Extra crema")).toBe("swirl");
    expect(toppingStyle("Extra granola")).toBe("bits");
    expect(toppingStyle("Fruta picada")).toBe("bits");
  });

  it("asigna la forma correcta en el despiece por capas", () => {
    expect(layerShape("Helado de mora", "scoop")).toBe("bola");
    expect(layerShape("Crema chantilly", "topping")).toBe("crema");
    expect(layerShape("Salsa de chocolate", "topping")).toBe("salsa");
    expect(layerShape("Granola", "topping")).toBe("migas");
    expect(layerShape("Fruta picada", "topping")).toBe("trozos");
  });

  it("el timelapse va del recipiente a la crema", () => {
    const steps = buildSteps("cono", [o(1, "Mora"), o(2, "Coco")], [o(3, "Extra crema"), o(4, "Extra granola"), o(5, "Salsa de chocolate")]);
    expect(steps).toEqual(["Cono de galleta", "Mora", "Coco", "Salsa de chocolate", "Extra granola", "Extra crema"]);
    expect(buildSteps("copa", [o(1, "Helado de mora")], [])).toEqual(["Copa", "Helado de mora"]);
  });

  it("no cambia el arreglo original al ordenar", () => {
    const t = [o(1, "Extra crema"), o(2, "Salsa de chocolate")];
    sortToppings(t);
    expect(t[0].name).toBe("Extra crema");
  });

  it("suma sabores y toppings en centavos", () => {
    expect(referenceTotal([o(1, "Mora", 150), o(1, "Mora", 150)], [o(3, "Crema", 50)])).toBe(350);
  });

  it("rota circularmente entre los 5 sabores hacia adelante y hacia atrás", () => {
    expect(rotateFlavor(FLAVORS, FLAVORS[0], -1).name).toBe("Helado de taxo");
    expect(rotateFlavor(FLAVORS, FLAVORS[4], 1).name).toBe("Helado de coco");
    expect(rotateFlavor(FLAVORS, FLAVORS[2], 1).name).toBe("Helado de naranjilla");
    expect(rotateFlavor(FLAVORS, FLAVORS[2], -1).name).toBe("Helado de guanábana");
  });

  it("construye el catálogo de toppings incluyendo fruta picada", () => {
    const catalog = buildToppingCatalog([
      { id: 10, name: "Extra crema", priceCents: 50, color: "#FFF6EA", ingredientName: "Crema chantilly" },
      { id: 11, name: "Extra granola", priceCents: 50, color: "#C89B5A", ingredientName: "Granola" },
      { id: 12, name: "Extra salsa de chocolate", priceCents: 50, color: "#4A2511", ingredientName: "Salsa de chocolate" },
    ]);
    expect(catalog.map((t) => t.name)).toEqual(["Crema chantilly", "Granola", "Salsa de chocolate", "Fruta picada"]);
    expect(catalog.every((t) => t.priceCents === 50)).toBe(true);
  });

  it("desarma un helado del menú en recipiente, bolas y toppings y recalcula su precio dinámicamente", () => {
    const toppings = buildToppingCatalog([
      { id: 10, name: "Extra crema", priceCents: 50, color: "#FFF6EA", ingredientName: "Crema chantilly" },
      { id: 11, name: "Extra granola", priceCents: 50, color: "#C89B5A", ingredientName: "Granola" },
      { id: 12, name: "Extra salsa de chocolate", priceCents: 50, color: "#4A2511", ingredientName: "Salsa de chocolate" },
    ]);
    const copa: MenuPreset = {
      id: 99,
      name: "Copa Rosinelda",
      description: "Tres sabores con crema, salsa y fruta.",
      kind: "copa",
      priceCents: 450,
      featured: true,
      ingredients: [
        "Helado de mora",
        "Helado de guanábana",
        "Helado de naranjilla",
        "Crema chantilly",
        "Salsa de chocolate",
        "Fruta picada",
      ],
    };

    const parsed = parsePresetLayers(copa, FLAVORS, toppings);
    expect(parsed.vessel).toBe("copa");
    expect(parsed.scoops.map((s) => s.name)).toEqual(["Helado de mora", "Helado de guanábana", "Helado de naranjilla"]);
    expect(parsed.toppings.map((t) => t.name)).toEqual(["Crema chantilly", "Salsa de chocolate", "Fruta picada"]);

    // Sin cambios mantiene el precio del menú ($4,50)
    expect(presetTotal(parsed, parsed.scoops, parsed.toppings)).toBe(450);
    // Cambiar un sabor por otro del mismo precio mantiene $4,50
    const swapped = [FLAVORS[0], parsed.scoops[1], parsed.scoops[2]];
    expect(presetTotal(parsed, swapped, parsed.toppings)).toBe(450);
    // Añadir granola (+$0,50) sube a $5,00
    expect(presetTotal(parsed, parsed.scoops, [...parsed.toppings, toppings[1]])).toBe(500);
    // Quitar un topping (-$0,50) baja a $4,00
    expect(presetTotal(parsed, parsed.scoops, parsed.toppings.slice(0, 2))).toBe(400);
    // Quitar una bola (-$1,50) baja a $3,00
    expect(presetTotal(parsed, parsed.scoops.slice(0, 2), parsed.toppings)).toBe(300);
  });

  it("solo deja personalizar conos y copas armadas por capas, con receta tentativa si falta", () => {
    const base = { description: "", priceCents: 100, featured: false };
    const presets = selectLayeredPresets([
      { ...base, id: 1, name: "Helados de palo", kind: "copa", ingredients: [] },
      { ...base, id: 2, name: "Waffles", kind: "copa", ingredients: [] },
      { ...base, id: 3, name: "Copa Amor", kind: "copa", ingredients: [] },
      { ...base, id: 4, name: "Copa Rosinelda", kind: "copa", ingredients: ["Helado de mora"] },
      { ...base, id: 5, name: "Cono simple de mora", kind: "cono", ingredients: ["Helado de mora"] },
      { ...base, id: 6, name: "Batido de mora", kind: "bebida", ingredients: ["Helado de mora"] },
    ]);
    expect(presets.map((p) => p.name)).toEqual(["Copa Amor", "Copa Rosinelda", "Cono simple de mora"]);
    expect(presets[0].tentative).toBe(true);
    expect(presets[0].ingredients).toContain("Barquillos");
    expect(presets[1]).toMatchObject({ tentative: false, ingredients: ["Helado de mora"] });

    // El barquillo de una copa es topping, no recipiente.
    const parsed = parsePresetLayers(presets[0], FLAVORS, []);
    expect(parsed.toppings.map((t) => t.name)).toContain("Barquillos");
  });
});
