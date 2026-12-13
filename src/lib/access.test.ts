import { describe, expect, it } from "vitest";
import { canAccess, isProtectedPath, navFor, safeNext } from "./access";

describe("access", () => {
  it("admin entra a todo", () => {
    for (const p of ["/admin", "/admin/catalogo", "/admin/ajustes", "/pos"]) expect(canAccess("admin", p)).toBe(true);
  });

  it("cajero entra a POS, facturas, inventario y catálogo (solo precios), no al resto", () => {
    expect(canAccess("cajero", "/pos")).toBe(true);
    expect(canAccess("cajero", "/pos/caja")).toBe(true);
    expect(canAccess("cajero", "/pos/cocina")).toBe(true);
    expect(canAccess("cajero", "/admin/puntos")).toBe(true);
    expect(canAccess("cajero", "/admin/contabilidad")).toBe(false);
    expect(canAccess("cajero", "/admin/facturas")).toBe(true);
    expect(canAccess("cajero", "/admin/facturas/12")).toBe(true);
    expect(canAccess("cajero", "/admin/inventario")).toBe(true);
    expect(canAccess("cajero", "/admin")).toBe(false);
    expect(canAccess("cajero", "/admin/catalogo")).toBe(true);
    expect(canAccess("cajero", "/admin/ajustes")).toBe(false);
    expect(canAccess("cajero", "/admin/auditoria")).toBe(false);
    expect(canAccess("cajero", "/admin/catalogoX")).toBe(false);
  });

  it("solo /pos y /admin están protegidos", () => {
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/arma-tu-helado")).toBe(false);
    expect(isProtectedPath("/posters")).toBe(false);
    expect(isProtectedPath("/pos")).toBe(true);
    expect(isProtectedPath("/admin/x")).toBe(true);
  });

  it("menú del cajero", () => {
    expect(navFor("cajero").map((i) => i.href)).toEqual(["/pos", "/pos/caja", "/pos/cocina", "/admin/facturas", "/admin/puntos", "/admin/catalogo", "/admin/inventario"]);
  });

  it("safeNext bloquea redirecciones externas", () => {
    expect(safeNext("/pos")).toBe("/pos");
    expect(safeNext("//evil.com")).toBeNull();
    expect(safeNext("https://evil.com")).toBeNull();
    expect(safeNext("/\\evil.com")).toBeNull();
    expect(safeNext(null)).toBeNull();
  });
});
