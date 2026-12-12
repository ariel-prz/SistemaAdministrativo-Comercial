"use client";

/** fetch para la API propia: JSON de ida y vuelta, errores como ApiError con mensaje en español. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
    public fields: Record<string, string> = {},
    /** details de errores de dominio (ej. shortages de stock, attemptId de pago rechazado). */
    public details: unknown = undefined,
  ) {
    super(message);
  }
}

type FieldIssue = { path: (string | number)[]; message: string };
type ErrorBody = { error?: { code?: string; message?: string; details?: FieldIssue[] | Record<string, unknown> } };

export async function apiFetch<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(path, {
      ...rest,
      headers: json !== undefined ? { "Content-Type": "application/json", ...headers } : headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(0, "Sin conexión. Revisa tu internet e intenta de nuevo.", "network");
  }
  const data = (await res.json().catch(() => ({}))) as T & ErrorBody;
  if (!res.ok) {
    const fields: Record<string, string> = {};
    const details = data.error?.details;
    // Zod trae un arreglo de campos; los errores de dominio traen un objeto.
    if (Array.isArray(details)) for (const d of details) fields[d.path.join(".")] = d.message;
    if (res.status === 401 && typeof window !== "undefined") {
      // Fuera de un componente no hay router: recarga completa hacia el login.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    }
    throw new ApiError(res.status, data.error?.message ?? "Algo salió mal", data.error?.code ?? "error", fields, details);
  }
  return data;
}

export async function uploadImage(file: File, folder: "productos" | "promociones"): Promise<string> {
  const { resizeImage } = await import("./image-resize");
  const small = await resizeImage(file);
  const form = new FormData();
  form.set("file", small);
  form.set("folder", folder);
  const { url } = await apiFetch<{ url: string }>("/api/upload", { method: "POST", body: form });
  return url;
}
