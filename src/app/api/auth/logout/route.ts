import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { SESSION_COOKIE, sessionCookieOptions } from "@/server/session";

export const POST = api(async () => {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  return res;
});
