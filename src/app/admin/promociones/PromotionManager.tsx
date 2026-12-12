"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { ConeIcon } from "@/components/icons/ConeIcon";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Field } from "@/components/ui/Field";
import { ImagePicker } from "@/components/ui/ImagePicker";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { endOfDayIso, startOfDayIso, toDayInput } from "./dates";

type Status = "vigente" | "programada" | "vencida" | "pausada";
export type PromotionRow = {
  id: number;
  title: string;
  description: string;
  imageUrl: string | null;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  status: Status;
};

const STATUS_BADGE: Record<Status, { tone: "ok" | "warn" | "neutral" | "danger"; label: string }> = {
  vigente: { tone: "ok", label: "Se ve en el sitio" },
  programada: { tone: "warn", label: "Programada" },
  vencida: { tone: "neutral", label: "Vencida" },
  pausada: { tone: "neutral", label: "Pausada" },
};

function windowText(p: PromotionRow) {
  if (p.startsAt && p.endsAt) return `Del ${formatDate(p.startsAt)} al ${formatDate(p.endsAt)}`;
  if (p.startsAt) return `Desde el ${formatDate(p.startsAt)}, sin fecha de fin`;
  if (p.endsAt) return `Hasta el ${formatDate(p.endsAt)}`;
  return "Sin fechas: se muestra mientras esté activa";
}

export function PromotionManager() {
  const [rows, setRows] = useState<PromotionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<PromotionRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<PromotionRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { promotions } = await apiFetch<{ promotions: PromotionRow[] }>("/api/promotions?all=1");
      setRows(promotions);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudieron cargar las promociones");
      setRows([]);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  async function toggle(p: PromotionRow, active: boolean) {
    setRows((r) => r && r.map((x) => (x.id === p.id ? { ...x, active } : x)));
    try {
      const { promotion } = await apiFetch<{ promotion: PromotionRow }>(`/api/promotions/${p.id}`, { method: "PATCH", json: { active } });
      setRows((r) => r && r.map((x) => (x.id === p.id ? promotion : x)));
      setToast(active ? "Promoción activada" : "Promoción pausada");
    } catch (e) {
      setRows((r) => r && r.map((x) => (x.id === p.id ? p : x)));
      setToast(e instanceof ApiError ? e.message : "No se pudo cambiar");
    }
  }

  async function remove(p: PromotionRow) {
    try {
      await apiFetch(`/api/promotions/${p.id}`, { method: "DELETE" });
      setRows((r) => r && r.filter((x) => x.id !== p.id));
      setToast("Promoción eliminada");
    } catch (e) {
      setToast(e instanceof ApiError ? e.message : "No se pudo eliminar");
    } finally {
      setDeleting(null);
    }
  }

  const live = rows?.filter((r) => r.status === "vigente").length ?? 0;

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Promociones</h1>
          <p className="mt-1 text-cafe-500">
            {rows === null ? "Cargando…" : live === 0 ? "Ninguna se ve hoy en el sitio público." : `${live === 1 ? "1 se ve" : `${live} se ven`} hoy en el sitio público.`}
          </p>
        </div>
        <Button onClick={() => setEditing("new")}>Nueva promoción</Button>
      </header>

      {error && <p className="mt-6 rounded-xl bg-rosa-50 px-4 py-3 text-sm font-medium text-rosa-700">{error}</p>}

      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {rows === null && Array.from({ length: 3 }, (_, i) => <li key={i} className="h-80 animate-pulse rounded-[var(--radius-card)] bg-white" />)}
        {rows?.length === 0 && !error && (
          <li className="col-span-full rounded-[var(--radius-card)] border border-dashed border-cafe-100 bg-white p-10 text-center text-cafe-500">
            Aún no hay promociones. Crea la primera y aparecerá en la portada.
          </li>
        )}
        {rows?.map((p) => {
          const badge = STATUS_BADGE[p.status];
          return (
            <li key={p.id} className={cn("flex flex-col overflow-hidden rounded-[var(--radius-card)] bg-white shadow-suave", p.status !== "vigente" && "opacity-80")}>
              <div className="relative aspect-[16/9] bg-rosa-50">
                {p.imageUrl ? (
                  <Image src={p.imageUrl} alt="" fill sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-rosa-500">
                    <ConeIcon className="size-14" />
                  </div>
                )}
                <Badge tone={badge.tone} className="absolute top-3 left-3">{badge.label}</Badge>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h2 className="font-sans text-lg font-semibold text-cafe-900">{p.title}</h2>
                {p.description && <p className="mt-1 line-clamp-3 text-sm text-cafe-700">{p.description}</p>}
                <p className="mt-3 text-xs text-cafe-500">{windowText(p)}</p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                  <label className="flex items-center gap-2 text-sm font-semibold text-cafe-700">
                    <Switch checked={p.active} onChange={(v) => toggle(p, v)} label={`Activa: ${p.title}`} /> Activa
                  </label>
                  <div className="flex gap-1">
                    <Button variant="ghost" className="px-3" onClick={() => setEditing(p)}>Editar</Button>
                    <Button variant="ghost" className="px-3" onClick={() => setDeleting(p)} aria-label={`Eliminar ${p.title}`}>Eliminar</Button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing && editing !== "new" ? `Editar ${editing.title}` : "Nueva promoción"}>
        {editing !== null && (
          <PromotionForm
            key={editing === "new" ? "new" : editing.id}
            promotion={editing === "new" ? null : editing}
            onCancel={() => setEditing(null)}
            onSaved={(saved) => {
              setRows((r) => (r ? (r.some((x) => x.id === saved.id) ? r.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...r]) : [saved]));
              setToast(editing === "new" ? "Promoción creada" : "Cambios guardados");
              setEditing(null);
            }}
          />
        )}
      </Modal>

      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Eliminar promoción">
        {deleting && (
          <div>
            <p className="text-cafe-700">
              ¿Eliminar <b>{deleting.title}</b>? Desaparece del sitio y no se puede deshacer. Si solo quieres ocultarla, mejor apágala.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setDeleting(null)}>Cancelar</Button>
              <Button className="bg-rosa-700 hover:bg-rosa-700/90" onClick={() => remove(deleting)}>Eliminar</Button>
            </div>
          </div>
        )}
      </Modal>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center">
        {toast && <p className="animate-[pop_160ms_ease-out] rounded-full bg-cafe-900 px-5 py-3 text-sm font-semibold text-white shadow-xl">{toast}</p>}
      </div>
    </div>
  );
}

function PromotionForm({ promotion, onSaved, onCancel }: { promotion: PromotionRow | null; onSaved: (p: PromotionRow) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(promotion?.title ?? "");
  const [description, setDescription] = useState(promotion?.description ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(promotion?.imageUrl ?? null);
  const [startDay, setStartDay] = useState(toDayInput(promotion?.startsAt ?? null));
  const [endDay, setEndDay] = useState(toDayInput(promotion?.endsAt ?? null));
  const [active, setActive] = useState(promotion?.active ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (title.trim().length < 3) local.title = "Escribe un título de al menos 3 letras";
    if (startDay && endDay && endDay < startDay) local.endsAt = "Debe ser igual o posterior al inicio";
    setErrors(local);
    if (Object.keys(local).length) return;

    const body = {
      title: title.trim(),
      description: description.trim(),
      imageUrl,
      active,
      startsAt: startOfDayIso(startDay),
      endsAt: endOfDayIso(endDay),
    };
    setSaving(true);
    setFormError(null);
    try {
      const { promotion: saved } = promotion
        ? await apiFetch<{ promotion: PromotionRow }>(`/api/promotions/${promotion.id}`, { method: "PATCH", json: body })
        : await apiFetch<{ promotion: PromotionRow }>("/api/promotions", { method: "POST", json: body });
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
        <Field label="Título" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={80} placeholder="Martes de conos 2x1" required />
        <Textarea label="Descripción" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} error={errors.description} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Empieza" type="date" value={startDay} onChange={(e) => setStartDay(e.target.value)} error={errors.startsAt} />
          <Field label="Termina" type="date" value={endDay} min={startDay || undefined} onChange={(e) => setEndDay(e.target.value)} error={errors.endsAt} />
        </div>
        <p className="-mt-2 text-sm text-cafe-500">Deja una fecha vacía si no tiene límite por ese lado.</p>
        <label className="flex items-center gap-3 text-sm font-semibold text-cafe-700">
          <Switch checked={active} onChange={setActive} label="Activa" /> Activa
        </label>
      </div>
      <div>
        <ImagePicker value={imageUrl} onChange={setImageUrl} folder="promociones" />
      </div>
      <div className="sm:col-span-2">
        {formError && <p className="mb-3 rounded-xl bg-rosa-50 px-4 py-3 text-sm font-medium text-rosa-700">{formError}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? "Guardando…" : promotion ? "Guardar cambios" : "Crear promoción"}</Button>
        </div>
      </div>
    </form>
  );
}
