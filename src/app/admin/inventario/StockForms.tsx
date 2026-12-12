"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatQty, UNIT_LABEL } from "@/lib/format";
import type { SupplyRow } from "./types";

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await fn();
    } catch (e) {
      if (e instanceof ApiError) {
        setFields(e.fields);
        if (!Object.keys(e.fields).length) setError(e.message);
      } else setError("No se pudo guardar");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, fields, setError, run };
}

function parseIntStrict(v: string): number | null {
  const s = v.trim().replace(/\./g, "");
  return /^\d+$/.test(s) ? Number(s) : null;
}

function Actions({ busy, label, onCancel, error }: { busy: boolean; label: string; onCancel: () => void; error: string | null }) {
  return (
    <>
      {error && <p className="rounded-xl bg-rosa-50 px-4 py-3 text-sm font-medium text-rosa-700">{error}</p>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Guardando…" : label}
        </Button>
      </div>
    </>
  );
}

/** Ingreso de mercadería: suma stock. */
export function EntryForm({ supply, onDone, onCancel }: { supply: SupplyRow; onDone: (s: SupplyRow) => void; onCancel: () => void }) {
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const { busy, error, fields, setError, run } = useSubmit();
  const n = parseIntStrict(qty);
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!n) return setError(`Escribe una cantidad entera en ${UNIT_LABEL[supply.unit]}`);
        void run(async () => {
          const r = await apiFetch<{ supply: SupplyRow }>(`/api/supplies/${supply.id}/entries`, {
            method: "POST",
            json: { qty: n, ...(note.trim() ? { note: note.trim() } : {}) },
          });
          onDone(r.supply);
        });
      }}
    >
      <p className="text-sm text-cafe-500">Stock actual: {formatQty(supply.stockQty, supply.unit)}</p>
      <Field label={`Cantidad recibida (${UNIT_LABEL[supply.unit]})`} value={qty} onChange={(e) => setQty(e.target.value)} inputMode="numeric" autoFocus error={fields.qty} />
      {n !== null && n > 0 && <p className="text-sm text-cafe-700">Quedará en {formatQty(supply.stockQty + n, supply.unit)}</p>}
      <Field label="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Proveedor, factura de compra…" maxLength={200} />
      <Actions busy={busy} label="Registrar ingreso" onCancel={onCancel} error={error} />
    </form>
  );
}

/** Ajuste manual con motivo: merma, conteo físico, etc. */
export function AdjustForm({ supply, onDone, onCancel }: { supply: SupplyRow; onDone: (s: SupplyRow) => void; onCancel: () => void }) {
  const [dir, setDir] = useState<"menos" | "mas">("menos");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const { busy, error, fields, setError, run } = useSubmit();
  const n = parseIntStrict(qty);
  const delta = n ? (dir === "menos" ? -n : n) : 0;
  const result = supply.stockQty + delta;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!n) return setError("Escribe una cantidad entera mayor a 0");
        if (result < 0) return setError("El stock no puede quedar negativo");
        if (note.trim().length < 3) return setError("Escribe el motivo del ajuste");
        void run(async () => {
          const r = await apiFetch<{ supply: SupplyRow }>(`/api/supplies/${supply.id}/adjust`, { method: "POST", json: { delta, note: note.trim() } });
          onDone(r.supply);
        });
      }}
    >
      <p className="text-sm text-cafe-500">Stock actual: {formatQty(supply.stockQty, supply.unit)}</p>
      <Segmented
        label="Tipo de ajuste"
        value={dir}
        onChange={setDir}
        options={[
          { id: "menos", label: "Restar (merma)" },
          { id: "mas", label: "Sumar (conteo)" },
        ]}
      />
      <Field label={`Cantidad (${UNIT_LABEL[supply.unit]})`} value={qty} onChange={(e) => setQty(e.target.value)} inputMode="numeric" autoFocus error={fields.delta} />
      {n !== null && n > 0 && (
        <p className={result < 0 ? "text-sm text-rojo-500" : "text-sm text-cafe-700"}>Quedará en {formatQty(Math.max(result, 0), supply.unit)}</p>
      )}
      <Field label="Motivo" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. helado derretido" maxLength={200} error={fields.note} />
      <Actions busy={busy} label="Guardar ajuste" onCancel={onCancel} error={error} />
    </form>
  );
}

/** Insumo nuevo. */
export function SupplyForm({ onDone, onCancel }: { onDone: (s: SupplyRow) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState<SupplyRow["unit"]>("g");
  const [stock, setStock] = useState("0");
  const [min, setMin] = useState("0");
  const { busy, error, fields, setError, run } = useSubmit();
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const s = parseIntStrict(stock);
        const m = parseIntStrict(min);
        if (!name.trim()) return setError("Escribe el nombre del insumo");
        if (s === null || m === null) return setError("Stock y mínimo deben ser enteros");
        void run(async () => {
          const r = await apiFetch<{ supply: SupplyRow }>("/api/supplies", { method: "POST", json: { name: name.trim(), unit, stockQty: s, minQty: m } });
          onDone(r.supply);
        });
      }}
    >
      <Field label="Nombre" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus error={fields.name} />
      <Select label="Unidad" value={unit} onChange={(e) => setUnit(e.target.value as SupplyRow["unit"])}>
        <option value="g">Gramos (g)</option>
        <option value="ml">Mililitros (ml)</option>
        <option value="unidad">Unidades</option>
      </Select>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Stock inicial" value={stock} onChange={(e) => setStock(e.target.value)} inputMode="numeric" error={fields.stockQty} />
        <Field label="Mínimo para alerta" value={min} onChange={(e) => setMin(e.target.value)} inputMode="numeric" error={fields.minQty} />
      </div>
      <Actions busy={busy} label="Crear insumo" onCancel={onCancel} error={error} />
    </form>
  );
}
