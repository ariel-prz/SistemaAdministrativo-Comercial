import { describe, expect, it } from "vitest";
import { ProductMedia } from "./ProductMedia";
import { Slug } from "./Slug";

describe("Slug", () => {
  it("quita tildes, eñes y símbolos", () => {
    expect(Slug.from("Copa Piña & Coco")).toBe("copa-pina-coco");
    expect(Slug.from("  Helado de guanábana  ")).toBe("helado-de-guanabana");
    expect(Slug.from("Café frío (grande)")).toBe("cafe-frio-grande");
    expect(Slug.from("¡¡!!")).toBe("");
  });

  it("asigna slugs únicos: gana el id menor y los nombres vacíos llevan su id", () => {
    const m = Slug.assign([
      { id: 7, name: "Copa Mix" },
      { id: 3, name: "copa mix" },
      { id: 9, name: "***" },
    ]);
    expect(m.get(3)).toBe("copa-mix");
    expect(m.get(7)).toBe("copa-mix-7");
    expect(m.get(9)).toBe("producto");
  });

  it("corta en 80 caracteres sin guion final", () => {
    const s = Slug.from(`${"a".repeat(79)} b`);
    expect(s.length).toBeLessThanOrEqual(80);
    expect(s.endsWith("-")).toBe(false);
  });
});

describe("ProductMedia", () => {
  const base = { id: 1, productId: 1, alt: "", sort: 0 };
  it("exige https y póster solo en videos", () => {
    expect(() => new ProductMedia({ ...base, kind: "imagen", url: "http://x/a.jpg", posterUrl: null })).toThrow();
    expect(() => new ProductMedia({ ...base, kind: "imagen", url: "https://x/a.jpg", posterUrl: "https://x/p.jpg" })).toThrow();
    const v = new ProductMedia({ ...base, kind: "video", url: "https://x/v.mp4", posterUrl: "https://x/p.jpg" });
    expect(v.isVideo).toBe(true);
    expect(v.thumbnailUrl).toBe("https://x/p.jpg");
  });
});
