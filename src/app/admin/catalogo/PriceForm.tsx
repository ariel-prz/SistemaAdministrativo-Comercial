"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatUSD, MoneyError, parseToCents } from "@/server/money";
import type { Product } from "./types";

/** Cambio rápido de precio: lo usan admin y cajero. Llama a /api/products/:id/price. */
export function PriceForm({ product, onSaved, onCancel }: { product: Product; onSaved: (p: Product) => void; onCancel: () => void }) {
  const [price, setPrice] = useState((product.priceCents / 100).toFixed(2));
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  let priceCents: number | null = null;
  try {
    priceCents = price.trim() ? parseToCents(price) : null;
  } catch (e) {
    if (!(e instanceof MoneyError)) throw e;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (priceCents === null) return setError("Precio inválido. Ejemplo: 2,50");
    setSaving(true);
    try {
      const { product: saved } = await apiFetch<{ product: Product }>(`/api/products/${product.id}/price`, {
        method: "PATCH",
        json: { priceCents },
      });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo guardar el precio");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-cafe-500">Precio actual: {formatUSD(product.priceCents)} (IVA incluido)</p>
      <div>
        <Field
          label="Nuevo precio con IVA (USD)"
          value={price}
          onChange={(e) => {
            setPrice(e.target.value);
            setError(undefined);
          }}
          inputMode="decimal"
          placeholder="2,50"
          autoFocus
          error={error}
        />
        {priceCents !== null && !error && <p className="mt-1 text-sm text-cafe-500">Se mostrará como {formatUSD(priceCents)}</p>}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving || priceCents === null}>
          {saving ? "Guardando…" : "Guardar precio"}
        </Button>
      </div>
    </form>
  );
}
