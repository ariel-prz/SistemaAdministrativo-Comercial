import { describe, expect, it } from "vitest";
import { changes } from "./audit-format";

describe("changes", () => {
  it("UPDATE: solo lo que cambió, con dinero en dólares", () => {
    const c = changes({ id: 1, name: "Copa", price_cents: 450, updated_at: 1 }, { id: 1, name: "Copa", price_cents: 500, updated_at: 2 });
    expect(c).toHaveLength(1);
    expect(c[0].field).toBe("price_cents");
    expect(c[0].from).toMatch(/4[.,]50/);
    expect(c[0].to).toMatch(/5[.,]00/);
  });

  it("UPDATE sin cambios visibles: lista vacía", () => {
    expect(changes({ updated_at: 1 }, { updated_at: 2 })).toEqual([]);
  });

  it("INSERT: campos del lado nuevo, sin nulos ni ocultos", () => {
    const c = changes(null, { id: 3, name: "Fresa", image_url: null, active: 1 });
    expect(c).toEqual([
      { field: "name", from: null, to: "Fresa" },
      { field: "active", from: null, to: "sí" },
    ]);
  });

  it("password_changed se muestra como sí/no", () => {
    expect(changes({ name: "A" }, { name: "A", password_changed: true })).toEqual([{ field: "password_changed", from: null, to: "sí" }]);
  });
});
