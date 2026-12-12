import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";
import { idParam } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string; mediaId: string }> };

/** Quita el medio de la página. El archivo queda en Blob (no se borra nada fuera de la base). */
export const DELETE = api<Ctx>(async (_req, { params }) => {
  await requireRole("admin");
  const p = await params;
  await getContainer().catalog.removeMedia(idParam.parse(p.id), idParam.parse(p.mediaId));
  return new NextResponse(null, { status: 204 });
});
