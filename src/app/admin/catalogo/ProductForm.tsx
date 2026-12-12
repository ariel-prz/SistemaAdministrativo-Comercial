"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { ImagePicker } from "@/components/ui/ImagePicker";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { ApiError, apiFetch } from "@/lib/api-client";
import { isSuspiciousPriceChange, priceChangeLabel } from "@/lib/price-check";
import { formatUSD, MoneyError, parseToCents } from "@/server/money";
import type { Category, Product, ProductInput } from "./types";

export function ProductForm({
  product,
  categories,
  onSaved,
  onCancel,
}: {
  product: Product | null;
  categories: Category[];
  onSaved: (p: Product) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? categories[0]?.id ?? 0);
  const [price, setPrice] = useState(product ? (product.priceCents / 100).toFixed(2) : "");
  const [imageUrl, setImageUrl] = useState<string | null>(product?.imageUrl ?? null);
  const [layerColor, setLayerColor] = useState(product?.layerColor ?? "#e81f76");
  const [featured, setFeatured] = useState(product?.featured ?? false);
  const [active, setActive] = useState(product?.active ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const kind = categories.find((c) => c.id === categoryId)?.kind;
  const [confirmedPrice, setConfirmedPrice] = useState<number | null>(null);
  let priceCents: number | null = null;
  let priceParseError = "Precio inválido. Ejemplo: 2,50";
  try {
    priceCents = price.trim() ? parseToCents(price) : null;
  } catch (e) {
    if (!(e instanceof MoneyError)) throw e;
    if (e.message.startsWith("Usa máximo 2 decimales")) priceParseError = "Usa máximo 2 decimales. Ejemplo: 3,75";
  }
  const bigJump = !!product && priceCents !== null && isSuspiciousPriceChange(product.priceCents, priceCents);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!name.trim()) local.name = "Escribe el nombre";
    if (priceCents === null) local.priceCents = priceParseError;
    else if (bigJump && confirmedPrice !== priceCents) {
      local.priceCents = `Pasa de ${formatUSD(product!.priceCents)} a ${formatUSD(priceCents)} (${priceChangeLabel(product!.priceCents, priceCents)}). Si está bien, toca Guardar otra vez.`;
      setConfirmedPrice(priceCents);
    }
    setErrors(local);
    if (Object.keys(local).length) return;

    const body: ProductInput = {
      categoryId,
      name: name.trim(),
      description: description.trim(),
      priceCents: priceCents!,
      imageUrl,
      layerColor: kind === "sabor" || kind === "topping" ? layerColor : null,
      featured,
      active,
    };
    setSaving(true);
    setFormError(null);
    try {
      const { product: saved } = product
        ? await apiFetch<{ product: Product }>(`/api/products/${product.id}`, { method: "PATCH", json: body })
        : await apiFetch<{ product: Product }>("/api/products", { method: "POST", json: body });
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields);
        if (!Object.keys(err.fields).length) setFormError(err.message);
      } else setFormError("No se pudo guardar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5 sm:grid-cols-[1fr_15rem]" noValidate>
      <div className="space-y-4">
        <Field label="Nombre" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} maxLength={80} required />
        <Select label="Categoría" value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))} error={errors.categoryId}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <div>
          <Field
            label="Precio con IVA (USD)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            inputMode="decimal"
            placeholder="2,50"
            error={errors.priceCents}
          />
          {priceCents !== null && !errors.priceCents && (
            <p className="mt-1 text-sm text-cafe-500">Se mostrará como {formatUSD(priceCents)}</p>
          )}
        </div>
        <Textarea label="Descripción" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={280} error={errors.description} />
        {(kind === "sabor" || kind === "topping") && (
          <label className="flex items-center gap-3 text-sm font-semibold text-cafe-700">
            <input type="color" value={layerColor} onChange={(e) => setLayerColor(e.target.value)} className="size-10 cursor-pointer rounded-lg border border-cafe-100" />
            Color de la capa en &quot;Arma tu helado&quot;
          </label>
        )}
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-3 text-sm font-semibold text-cafe-700">
            <Switch checked={active} onChange={setActive} label="Activo" /> Activo
          </label>
          <label className="flex items-center gap-3 text-sm font-semibold text-cafe-700">
            <Switch checked={featured} onChange={setFeatured} label="Destacado" /> Destacado en el sitio
          </label>
        </div>
      </div>
      <div>
        <ImagePicker value={imageUrl} onChange={setImageUrl} />
      </div>
      <div className="sm:col-span-2">
        {formError && <p className="mb-3 rounded-xl bg-rosa-50 px-4 py-3 text-sm font-medium text-rosa-700">{formError}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Guardando…" : product ? "Guardar cambios" : "Crear producto"}
          </Button>
        </div>
      </div>
    </form>
  );
}
