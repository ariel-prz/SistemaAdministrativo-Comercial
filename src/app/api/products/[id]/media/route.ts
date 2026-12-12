import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam, productMediaSchema } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Fotos y videos de la página pública del producto, en orden. */
export const GET = api<Ctx>(async (_req, { params }) => {
  await requireRole("admin");
  const id = idParam.parse((await params).id);
  return NextResponse.json({ media: await getContainer().catalog.listMedia(id) });
});

/** Agrega al final: { kind: "imagen", url, alt? } o { kind: "video", url, posterUrl?, alt? }. */
export const POST = api<Ctx>(async (req, { params }) => {
  await requireRole("admin");
  const id = idParam.parse((await params).id);
  const input = productMediaSchema.parse(await readJson(req));
  const media = await getContainer().catalog.addMedia(id, {
    kind: input.kind,
    url: input.url,
    posterUrl: input.kind === "video" ? (input.posterUrl ?? null) : null,
    alt: input.alt,
  });
  return NextResponse.json({ media }, { status: 201 });
});
