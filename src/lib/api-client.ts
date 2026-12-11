"use client";

/** fetch para la API propia: JSON de ida y vuelta, errores como ApiError con mensaje en español. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

type ErrorBody = { error?: { code?: string; message?: string; details?: { path: (string | number)[]; message: string }[] } };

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
    for (const d of data.error?.details ?? []) fields[d.path.join(".")] = d.message;
    if (res.status === 401 && typeof window !== "undefined") {
      // Fuera de un componente no hay router: recarga completa hacia el login.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    }
    throw new ApiError(res.status, data.error?.message ?? "Algo salió mal", data.error?.code ?? "error", fields);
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
