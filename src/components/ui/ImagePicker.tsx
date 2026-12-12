"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ApiError, uploadImage } from "@/lib/api-client";
import { cn } from "./cn";

export function ImagePicker({
  value,
  onChange,
  folder = "productos",
  label = "Foto",
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  folder?: "productos" | "promociones";
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function handle(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await uploadImage(file, folder));
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : "No se pudo subir la imagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <span className="block text-sm font-semibold text-cafe-700">{label}</span>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handle(e.dataTransfer.files[0]);
        }}
        className={cn(
          "relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border-2 border-dashed bg-crema transition",
          dragging ? "border-rosa-500 bg-rosa-50" : "border-cafe-100",
        )}
      >
        {value ? (
          <Image src={value} alt="Vista previa" fill sizes="320px" className="object-cover" />
        ) : (
          <p className="px-6 text-center text-sm text-cafe-500">Arrastra una foto aquí o elígela</p>
        )}
        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-white/70 text-sm font-semibold text-cafe-700">
            Subiendo…
          </div>
        )}
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="text-sm font-semibold text-rosa-600 hover:underline disabled:opacity-50"
        >
          {value ? "Cambiar foto" : "Elegir foto"}
        </button>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="text-sm text-cafe-500 hover:underline">
            Quitar
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => void handle(e.target.files?.[0])}
      />
      {error && <p className="text-sm text-rojo-500">{error}</p>}
    </div>
  );
}
