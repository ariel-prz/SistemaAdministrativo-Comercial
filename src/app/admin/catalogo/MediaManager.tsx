"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { ImagePicker } from "@/components/ui/ImagePicker";
import { ApiError, apiFetch, uploadImage, uploadVideo } from "@/lib/api-client";
import type { Product } from "./types";

type Media = { id: number; kind: "imagen" | "video"; url: string; posterUrl: string | null; alt: string };

const message = (e: unknown, fallback: string) => (e instanceof ApiError || e instanceof Error ? e.message : fallback);

/** Fotos y videos de la página pública del producto (/menu/[slug]). Solo admin. */
export function MediaManager({ product, slug }: { product: Product; slug: string | null }) {
  const [media, setMedia] = useState<Media[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [poster, setPoster] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const fileId = useId();
  const isVideo = file?.type.startsWith("video/") ?? false;

  const load = useCallback(async () => {
    try {
      const r = await apiFetch<{ media: Media[] }>(`/api/products/${product.id}/media`);
      setMedia(r.media);
      setError(null);
    } catch (e) {
      setMedia([]);
      setError(message(e, "No se pudieron cargar los medios"));
    }
  }, [product.id]);

  useEffect(() => {
    // Carga inicial al abrir el diálogo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const url = isVideo ? await uploadVideo(file) : await uploadImage(file, "productos");
      const body = isVideo
        ? { kind: "video", url, posterUrl: poster, alt: alt.trim() || undefined }
        : { kind: "imagen", url, alt: alt.trim() || undefined };
      const r = await apiFetch<{ media: Media }>(`/api/products/${product.id}/media`, { method: "POST", json: body });
      setMedia((m) => [...(m ?? []), r.media]);
      setFile(null);
      setAlt("");
      setPoster(null);
      if (input.current) input.current.value = "";
    } catch (err) {
      setError(message(err, "No se pudo agregar"));
    } finally {
      setBusy(false);
    }
  }

  async function remove(m: Media) {
    const before = media;
    setMedia((list) => list?.filter((x) => x.id !== m.id) ?? null);
    try {
      await apiFetch(`/api/products/${product.id}/media/${m.id}`, { method: "DELETE" });
    } catch (err) {
      setMedia(before);
      setError(message(err, "No se pudo quitar"));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-crema px-4 py-3 text-sm text-cafe-700">
        <span>El primer video sale arriba, en grande. Lo demás va a la galería.</span>
        {slug && product.active ? (
          <a href={`/menu/${slug}`} target="_blank" rel="noopener" className="font-semibold text-rosa-600 hover:underline">
            Ver página ↗
          </a>
        ) : (
          <span className="text-cafe-500">Actívalo para publicar su página</span>
        )}
      </div>

      {media === null ? (
        <div className="h-24 animate-pulse rounded-xl bg-crema" />
      ) : media.length === 0 ? (
        <p className="rounded-xl border border-dashed border-cafe-100 p-6 text-center text-sm text-cafe-500">
          Aún no hay fotos ni videos. La página usa la foto del producto y su receta.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {media.map((m, i) => (
            <li key={m.id} className="overflow-hidden rounded-xl bg-white ring-1 ring-cafe-100">
              <div className="relative aspect-square bg-rosa-50">
                {m.kind === "video" ? (
                  <video src={m.url} poster={m.posterUrl ?? undefined} muted playsInline preload="metadata" className="size-full object-cover" />
                ) : (
                  <Image src={m.url} alt={m.alt || product.name} fill sizes="200px" className="object-cover" />
                )}
                <span className="absolute top-2 left-2 rounded-full bg-cafe-900/80 px-2 py-0.5 text-xs font-semibold text-white">
                  {m.kind === "video" ? (i === media.findIndex((x) => x.kind === "video") ? "Video principal" : "Video") : "Foto"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 p-2">
                <p className="truncate text-xs text-cafe-500" title={m.alt}>{m.alt || "Sin descripción"}</p>
                <button type="button" onClick={() => void remove(m)} className="shrink-0 text-xs font-semibold text-rojo-500 hover:underline">
                  Quitar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="space-y-4 border-t border-cafe-100 pt-5">
        <h3 className="font-sans text-base font-semibold text-cafe-900">Agregar foto o video</h3>
        <div className="space-y-1.5">
          <label htmlFor={fileId} className="block text-sm font-semibold text-cafe-700">Archivo</label>
          <input
            id={fileId}
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-cafe-700 file:mr-3 file:rounded-full file:border-0 file:bg-rosa-50 file:px-4 file:py-2 file:font-semibold file:text-rosa-700 hover:file:bg-rosa-100"
          />
          <p className="text-xs text-cafe-500">
            Fotos JPG, PNG o WEBP. Videos MP4 o WEBM de 3 a 8 segundos, sin audio, 720p y de menos de 1 MB (tope 4 MB).
          </p>
        </div>
        <Field label="Descripción breve (para accesibilidad y Google)" value={alt} maxLength={160} onChange={(e) => setAlt(e.target.value)} placeholder="Ej.: Copa Rosinelda armándose capa por capa" />
        {isVideo && (
          <div className="max-w-xs">
            <ImagePicker value={poster} onChange={setPoster} label="Póster del video (opcional)" />
            <p className="mt-1 text-xs text-cafe-500">Imagen fija mientras carga el video. Si no eliges una, se usa la foto del producto.</p>
          </div>
        )}
        {error && <p className="text-sm text-rojo-500" role="alert">{error}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={!file || busy}>{busy ? "Subiendo…" : "Agregar"}</Button>
        </div>
      </form>
    </div>
  );
}
