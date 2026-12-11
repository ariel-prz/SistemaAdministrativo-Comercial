import { NextResponse } from "next/server";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";

export const GET = api(async () => {
  return NextResponse.json({ categories: await getContainer().catalog.listCategories() });
});
