import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";

export const GET = api(async () => {
  await requireRole("admin");
  return NextResponse.json(await getContainer().dashboard.summary());
});
