"use client";

import { useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ApiError, apiFetch, uploadImage, uploadVideo } from "@/lib/api-client";
import { planBulkVideos, type BulkMatch } from "@/lib/bulk-media";

type Status = "pendiente" | "subiendo" | "listo" | "ya-tenia" | "error";
type Row = BulkMatch<File> & { status: Status; detail?: string };
type Media = { kind: "imagen" | "video" };

const LABEL: Record<Status, string> = {
  pendiente: "Pendiente",
  subiendo: "Subiendo…",
  listo: "Listo",
  "ya-tenia": "Ya tenía video",
  error: "Error",
};
const TONE: Record<Status, string> = {
  pendiente: "text-cafe-500",
  subiendo: "text-rosa-600",
  listo: "text-emerald-700",
  "ya-tenia": "text-cafe-500",
  error: "text-rojo-500",
};

const kb = (n: number) => `${Math.round(n / 1024)} KB`;

/**
 * Sube de una vez los videos de varios productos. Cada archivo se llama como el
 * slug del producto (copa-mix.mp4) y su póster igual (copa-mix.webp).
 * No duplica: si el producto ya tiene un video, lo salta.
 */
export function BulkVideoLoader({ products, onDone }: { products: ReadonlyMap<string, { id: number; name: string }>; onDone: () => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const inputId = useId();

  const pending = useMemo(() => rows.filter((r) => r.status === "pendiente" || r.status === "error").length, [rows]);

  function pick(list: FileList | null) {
    const plan = planBulkVideos(Array.from(list ?? []), products);
    setRows(plan.matches.map((m) => ({ ...m, status: "pendiente" })));
    setUnmatched(plan.unmatched);
  }

  const patch = (slug: string, next: Partial<Row>) => setRows((rs) => rs.map((r) => (r.slug === slug ? { ...r, ...next } : r)));

  async function uploadAll() {
    setBusy(true);
    // Uno por uno: cada subida es una función de Vercel y así no se satura la conexión del celular.
    for (const row of rows) {
      if (row.status !== "pendiente" && row.status !== "error") continue;
      patch(row.slug, { status: "subiendo", detail: undefined });
      try {
        const current = await apiFetch<{ media: Media[] }>(`/api/products/${row.productId}/media`);
        if (current.media.some((m) => m.kind === "video")) {
          patch(row.slug, { status: "ya-tenia" });
          continue;
        }
        const posterUrl = row.poster ? await uploadImage(row.poster, "productos") : null;
        const url = await uploadVideo(row.video);
        await apiFetch(`/api/products/${row.productId}/media`, {
          method: "POST",
          json: { kind: "video", url, posterUrl, alt: `${row.productName} de La Rosinelda` },
        });
        patch(row.slug, { status: "listo" });
      } catch (e) {
        patch(row.slug, { status: "error", detail: e instanceof ApiError || e instanceof Error ? e.message : "No se pudo subir" });
      }
    }
    setBusy(false);
    onDone();
  }

  return (
    <div className="space-y-5">
      <p className="rounded-xl bg-crema px-4 py-3 text-sm text-cafe-700">
        Elige varios archivos a la vez. Cada video se llama como el producto en su URL (<code>copa-mix.mp4</code>) y su póster igual
        (<code>copa-mix.webp</code>). Los productos que ya tienen video se saltan.
      </p>

      <div className="space-y-1.5">
        <label htmlFor={inputId} className="block text-sm font-semibold text-cafe-700">Videos y pósters</label>
        <input
          id={inputId}
          type="file"
          multiple
          disabled={busy}
          accept="video/mp4,video/webm,image/webp,image/jpeg,image/png"
          onChange={(e) => pick(e.target.files)}
          className="block w-full text-sm text-cafe-700 file:mr-3 file:rounded-full file:border-0 file:bg-rosa-50 file:px-4 file:py-2 file:font-semibold file:text-rosa-700 hover:file:bg-rosa-100"
        />
      </div>

      {rows.length > 0 && (
        <ul className="divide-y divide-cafe-100 rounded-xl bg-white ring-1 ring-cafe-100">
          {rows.map((r) => (
            <li key={r.slug} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="truncate font-semibold text-cafe-900">{r.productName}</p>
                <p className="truncate text-xs text-cafe-500">
                  {kb(r.video.size)} · {r.poster ? "con póster" : "sin póster"}
                  {r.detail && <span className="text-rojo-500"> · {r.detail}</span>}
                </p>
              </div>
              <span className={`shrink-0 text-xs font-semibold ${TONE[r.status]}`}>{LABEL[r.status]}</span>
            </li>
          ))}
        </ul>
      )}

      {unmatched.length > 0 && (
        <p className="text-xs text-cafe-500">
          Sin producto activo con ese nombre, no se suben: {unmatched.join(", ")}. Créalo en el catálogo y vuelve a elegir el archivo.
        </p>
      )}

      <div className="flex justify-end">
        <Button onClick={() => void uploadAll()} disabled={busy || pending === 0}>
          {busy ? "Subiendo…" : pending ? `Subir ${pending} ${pending === 1 ? "video" : "videos"}` : "Nada pendiente"}
        </Button>
      </div>
    </div>
  );
}
