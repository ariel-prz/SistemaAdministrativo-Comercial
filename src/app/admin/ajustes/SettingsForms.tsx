"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Field } from "@/components/ui/Field";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatIvaPercent, formatUSD, splitIva } from "@/server/money";
import { bpsToPercentText, percentToBps } from "./iva-input";

type Business = { name: string; tagline: string; address: string; ruc: string };

const PRESETS = [0, 1200, 1500];
const EXAMPLE_CENTS = 450; // Copa Rosinelda

export function SettingsForms({ initialIvaBps, initialBusiness }: { initialIvaBps: number; initialBusiness: Business }) {
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-semibold">Ajustes</h1>
      <p className="mt-1 text-cafe-500">Lo que cambies aquí se aplica a las ventas nuevas. Las facturas ya emitidas no cambian.</p>
      <div className="mt-6 space-y-6">
        <IvaCard initialBps={initialIvaBps} onSaved={setToast} />
        <BusinessCard initial={initialBusiness} onSaved={setToast} />
      </div>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center">
        {toast && <p className="animate-[pop_160ms_ease-out] rounded-full bg-cafe-900 px-5 py-3 text-sm font-semibold text-white shadow-xl">{toast}</p>}
      </div>
    </div>
  );
}

function IvaCard({ initialBps, onSaved }: { initialBps: number; onSaved: (msg: string) => void }) {
  const [saved, setSaved] = useState(initialBps);
  const [text, setText] = useState(bpsToPercentText(initialBps));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const bps = percentToBps(text);
  const dirty = bps !== null && bps !== saved;
  const preview = bps === null ? null : splitIva(EXAMPLE_CENTS, bps);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (bps === null) return setError("Escribe un porcentaje entre 0 y 100. Ejemplo: 15");
    setSaving(true);
    setError(null);
    try {
      const r = await apiFetch<{ ivaBps: number; ivaLabel: string }>("/api/settings", { method: "PUT", json: { ivaBps: bps } });
      setSaved(r.ivaBps);
      onSaved(`IVA actualizado a ${r.ivaLabel}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-[var(--radius-card)] bg-white p-5 shadow-suave sm:p-6">
      <h2 className="font-sans text-lg font-semibold text-cafe-900">IVA</h2>
      <p className="text-sm text-cafe-500">Los precios del catálogo ya incluyen el IVA. Aquí defines cuánto de ese precio es impuesto en la factura.</p>
      <div className="mt-5 grid gap-5 sm:grid-cols-[1fr_1fr]">
        <div>
          <Field
            label="Tarifa de IVA (%)"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            inputMode="decimal"
            error={error ?? (text && bps === null ? "Porcentaje inválido" : undefined)}
          />
          <div role="group" aria-label="Tarifas comunes" className="mt-3 flex gap-2">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setText(bpsToPercentText(p))}
                className={cn(
                  "h-11 rounded-full px-4 text-sm font-semibold ring-1 ring-cafe-100 transition hover:bg-cafe-50",
                  bps === p && "bg-rosa-50 text-rosa-700 ring-rosa-600",
                )}
              >
                {formatIvaPercent(p)}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl bg-crema p-4 text-sm" aria-live="polite">
          <p className="font-semibold text-cafe-700">Así se verá en la factura</p>
          <p className="text-cafe-500">Producto de {formatUSD(EXAMPLE_CENTS)}</p>
          {preview ? (
            <dl className="mt-3 space-y-1 tabular-nums">
              <div className="flex justify-between"><dt className="text-cafe-500">Subtotal sin IVA</dt><dd>{formatUSD(preview.subtotalCents)}</dd></div>
              <div className="flex justify-between"><dt className="text-cafe-500">IVA {formatIvaPercent(bps!)}</dt><dd>{formatUSD(preview.ivaCents)}</dd></div>
              <div className="flex justify-between border-t border-cafe-100 pt-1 font-semibold text-cafe-900"><dt>Total</dt><dd>{formatUSD(EXAMPLE_CENTS)}</dd></div>
            </dl>
          ) : (
            <p className="mt-3 text-cafe-500">Escribe una tarifa válida para ver el desglose.</p>
          )}
        </div>
      </div>
      <div className="mt-5 flex items-center justify-end gap-3">
        {!dirty && <p className="text-sm text-cafe-500">Vigente: {formatIvaPercent(saved)}</p>}
        <Button type="submit" disabled={!dirty || saving}>{saving ? "Guardando…" : "Guardar IVA"}</Button>
      </div>
    </form>
  );
}

function BusinessCard({ initial, onSaved }: { initial: Business; onSaved: (msg: string) => void }) {
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = (Object.keys(form) as (keyof Business)[]).some((k) => form[k] !== saved[k]);
  const set = (k: keyof Business) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (form.name.trim().length < 2) local.name = "Escribe el nombre del local";
    if (form.address.trim().length < 5) local.address = "Escribe la dirección completa";
    if (!/^\d{10}001$/.test(form.ruc.trim())) local.ruc = "El RUC tiene 13 dígitos y termina en 001";
    setErrors(local);
    if (Object.keys(local).length) return;
    setSaving(true);
    setFormError(null);
    try {
      const { business } = await apiFetch<{ business: Business }>("/api/settings/business", { method: "PUT", json: form });
      setSaved(business);
      setForm(business);
      onSaved("Datos del local guardados");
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
    <form onSubmit={submit} noValidate className="rounded-[var(--radius-card)] bg-white p-5 shadow-suave sm:p-6">
      <h2 className="font-sans text-lg font-semibold text-cafe-900">Datos del local</h2>
      <p className="text-sm text-cafe-500">Salen en el encabezado de cada factura.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Nombre comercial" value={form.name} onChange={set("name")} error={errors.name} maxLength={80} />
        <Field label="RUC" value={form.ruc} onChange={set("ruc")} error={errors.ruc} inputMode="numeric" maxLength={13} />
        <div className="sm:col-span-2">
          <Field label="Lema" value={form.tagline} onChange={set("tagline")} error={errors.tagline} maxLength={120} />
        </div>
        <div className="sm:col-span-2">
          <Field label="Dirección" value={form.address} onChange={set("address")} error={errors.address} maxLength={160} />
        </div>
      </div>
      {formError && <p className="mt-4 rounded-xl bg-rosa-50 px-4 py-3 text-sm font-medium text-rosa-700">{formError}</p>}
      <div className="mt-5 flex justify-end">
        <Button type="submit" disabled={!dirty || saving}>{saving ? "Guardando…" : "Guardar datos"}</Button>
      </div>
    </form>
  );
}
