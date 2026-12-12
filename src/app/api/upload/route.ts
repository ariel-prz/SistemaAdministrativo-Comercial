import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { api, HttpError } from "@/server/http";

// Vercel limita el cuerpo de una función a 4.5 MB; el navegador comprime antes de subir.
const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED = new Map([
  ["image/webp", "webp"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
]);
const FOLDERS = new Set(["productos", "promociones"]);

/** POST multipart: file (imagen) y folder ("productos" | "promociones"). Devuelve { url }. */
export const POST = api(async (req) => {
  await requireRole("admin");
  // El SDK acepta el token clásico o, en Vercel, OIDC con BLOB_STORE_ID.
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
    throw new HttpError(503, "Falta conectar un Blob store público de Vercel", "blob_not_configured");
  }

  const form = await req.formData().catch(() => {
    throw new HttpError(400, "Envía la imagen como multipart/form-data", "bad_form");
  });
  const file = form.get("file");
  const folder = String(form.get("folder") ?? "productos");
  if (!(file instanceof File)) throw new HttpError(400, "Falta el archivo", "no_file");
  if (!FOLDERS.has(folder)) throw new HttpError(400, "Carpeta inválida", "bad_folder");
  const ext = ALLOWED.get(file.type);
  if (!ext) throw new HttpError(415, "Solo se aceptan imágenes WEBP, JPG o PNG", "bad_type");
  if (file.size === 0 || file.size > MAX_BYTES) throw new HttpError(413, "La imagen debe pesar menos de 4 MB", "too_large");

  const blob = await put(`${folder}/imagen.${ext}`, file, {
    access: "public",
    addRandomSuffix: true,
    contentType: file.type,
    cacheControlMaxAge: 60 * 60 * 24 * 365,
  });
  return NextResponse.json({ url: blob.url }, { status: 201 });
});
