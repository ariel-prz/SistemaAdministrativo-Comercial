import { NextResponse } from "next/server";
import { z } from "zod";
import { SALE_STATUSES } from "@/db/schema";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";

const querySchema = z.object({
  status: z.enum(SALE_STATUSES).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export const GET = api(async (req) => {
  await requireRole("admin", "cajero");
  const filter = querySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const rows = await getContainer().invoices.list(filter);
  return NextResponse.json({
    invoices: rows.map((r) => ({ ...r.invoice.toJSON(), customerName: r.customerName, customerIdNumber: r.customerIdNumber })),
  });
});
