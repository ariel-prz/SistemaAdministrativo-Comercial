import { NextResponse } from "next/server";
import { z } from "zod";
import { HOME_BY_ROLE } from "@/lib/access";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { SESSION_COOKIE, sessionCookieOptions } from "@/server/session";

const LoginInput = z.object({
  email: z.email("Correo inválido").max(200),
  password: z.string().min(1, "Escribe tu contraseña").max(200),
});

export const POST = api(async (req) => {
  const { email, password } = LoginInput.parse(await readJson(req));
  const { user, token } = await getContainer().auth.login(email, password);
  const res = NextResponse.json({ user, home: HOME_BY_ROLE[user.role] });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
});
