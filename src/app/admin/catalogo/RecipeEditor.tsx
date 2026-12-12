"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ApiError, apiFetch } from "@/lib/api-client";
import type { Product, RecipeItem, Supply } from "./types";

const UNIT: Record<Supply["unit"], string> = { g: "g", ml: "ml", unidad: "u" };

export function RecipeEditor({ product, supplies, onDone }: { product: Product; supplies: Supply[]; onDone: () => void }) {
  const [items, setItems] = useState<RecipeItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pick, setPick] = useState<number | "">("");

  useEffect(() => {
    apiFetch<{ items: RecipeItem[] }>(`/api/products/${product.id}/recipe`)
      .then((r) => setItems(r.items))
      .catch((e) => setError(e instanceof ApiError ? e.message : "No se pudo cargar la receta"));
  }, [product.id]);

  const byId = new Map(supplies.map((s) => [s.id, s]));
  const available = supplies.filter((s) => s.active && !items?.some((i) => i.supplyId === s.id));

  async function save() {
    if (!items) return;
    const bad = items.find((i) => !Number.isInteger(i.qty) || i.qty <= 0);
    if (bad) return setError(`Cantidad inválida para ${byId.get(bad.supplyId)?.name}. Usa enteros mayores a 0.`);
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/api/products/${product.id}/recipe`, { method: "PUT", json: { items } });
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo guardar la receta");
    } finally {
      setSaving(false);
    }
  }

  if (!items) return <p className="text-cafe-500">{error ?? "Cargando receta…"}</p>;

  return (
    <div className="space-y-5">
      <p className="text-sm text-cafe-500">Cuánto insumo consume una unidad de {product.name}. Se descuenta del stock en cada venta.</p>
      <ul className="divide-y divide-cafe-100 rounded-xl border border-cafe-100">
        {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-cafe-500">Sin insumos todavía.</li>}
        {items.map((it, idx) => {
          const s = byId.get(it.supplyId);
          return (
            <li key={it.supplyId} className="flex items-center gap-3 px-4 py-3">
              <span className="flex-1 font-medium">{s?.name ?? `Insumo ${it.supplyId}`}</span>
              <input
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                aria-label={`Cantidad de ${s?.name}`}
                value={it.qty}
                onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, qty: Number(e.target.value) } : x)))}
                className="h-10 w-24 rounded-lg border border-cafe-100 px-3 text-right focus:border-rosa-500 focus:outline-none"
              />
              <span className="w-6 text-sm text-cafe-500">{s ? UNIT[s.unit] : ""}</span>
              <button
                type="button"
                aria-label={`Quitar ${s?.name}`}
                onClick={() => setItems(items.filter((_, j) => j !== idx))}
                className="grid size-8 place-items-center rounded-full text-cafe-500 hover:bg-rosa-50 hover:text-rosa-600"
              >
                ✕
              </button>
            </li>
          );
        })}
      </ul>
      {available.length > 0 && (
        <div className="flex gap-3">
          <select
            aria-label="Insumo a agregar"
            value={pick}
            onChange={(e) => setPick(e.target.value ? Number(e.target.value) : "")}
            className="h-10 flex-1 rounded-lg border border-cafe-100 bg-white px-3"
          >
            <option value="">Agregar insumo…</option>
            {available.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({UNIT[s.unit]})
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="secondary"
            disabled={pick === ""}
            onClick={() => {
              if (pick === "") return;
              setItems([...items, { supplyId: pick, qty: 1 }]);
              setPick("");
            }}
          >
            Agregar
          </Button>
        </div>
      )}
      {error && <p className="rounded-xl bg-rosa-50 px-4 py-3 text-sm font-medium text-rosa-700">{error}</p>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="button" onClick={save} disabled={saving}>
          {saving ? "Guardando…" : "Guardar receta"}
        </Button>
      </div>
    </div>
  );
}
