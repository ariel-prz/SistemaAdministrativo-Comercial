"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { ApiError, apiFetch } from "@/lib/api-client";
import { isSuspiciousPriceChange, priceChangeLabel } from "@/lib/price-check";
import { formatUSD, MoneyError, parseToCents } from "@/server/money";
import type { Product } from "./types";

/** Cambio rápido de precio: lo usan admin y cajero. Llama a /api/products/:id/price. */
export function PriceForm({ product, onSaved, onCancel }: { product: Product; onSaved: (p: Product) => void; onCancel: () => void }) {
  const [price, setPrice] = useState((product.priceCents / 100).toFixed(2));
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  // Precio que el usuario ya confirmó a pesar del salto grande.
  const [confirmed, setConfirmed] = useState<number | null>(null);

  let priceCents: number | null = null;
  let parseError: string | undefined;
  try {
    priceCents = price.trim() ? parseToCents(price) : null;
  } catch (e) {
    if (!(e instanceof MoneyError)) throw e;
    parseError = e.message.startsWith("Usa máximo 2 decimales") ? "Usa máximo 2 decimales. Ejemplo: 3,75" : "Precio inválido. Ejemplo: 2,50";
  }
  const suspicious = priceCents !== null && isSuspiciousPriceChange(product.priceCents, priceCents) && confirmed !== priceCents;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (priceCents === null) return setError(parseError ?? "Precio inválido. Ejemplo: 2,50");
    if (suspicious) return setConfirmed(priceCents);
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
          error={error ?? (price.trim() ? parseError : undefined)}
        />
        {priceCents !== null && !error && <p className="mt-1 text-sm text-cafe-500">Se mostrará como {formatUSD(priceCents)}</p>}
      </div>
      {priceCents !== null && isSuspiciousPriceChange(product.priceCents, priceCents) && (
        <p className="rounded-xl bg-amarillo-100 px-4 py-3 text-sm text-cafe-900" role="alert">
          El precio pasa de {formatUSD(product.priceCents)} a <strong>{formatUSD(priceCents)}</strong> ({priceChangeLabel(product.priceCents, priceCents)}). ¿Hay un dígito de más o de menos?
          {confirmed === priceCents && " Si está bien, confírmalo con el botón."}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving || priceCents === null}>
          {saving ? "Guardando…" : priceCents !== null && confirmed === priceCents ? `Sí, cambiar a ${formatUSD(priceCents)}` : "Guardar precio"}
        </Button>
      </div>
    </form>
  );
}
