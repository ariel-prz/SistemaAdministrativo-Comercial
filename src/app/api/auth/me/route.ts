import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { api } from "@/server/http";

export const GET = api(async () => {
  const user = await requireRole();
  return NextResponse.json({ user });
});
