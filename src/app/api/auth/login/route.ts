import { NextResponse } from "next/server";
import { z } from "zod";
import { HOME_BY_ROLE } from "@/lib/access";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { clientIp, loginGuard } from "@/server/rate-limit";
import { SESSION_COOKIE, sessionCookieOptions } from "@/server/session";

const LoginInput = z.object({
  email: z.email("Correo inválido").max(200),
  password: z.string().min(1, "Escribe tu contraseña").max(200),
});

export const POST = api(async (req) => {
  const { email, password } = LoginInput.parse(await readJson(req));
  const ip = clientIp(req);
  loginGuard.assertAllowed(ip, email);
  const result = await getContainer()
    .auth.login(email, password)
    .catch((err) => {
      loginGuard.failed(ip, email);
      throw err;
    });
  loginGuard.succeeded(ip, email);
  const res = NextResponse.json({ user: result.user, home: HOME_BY_ROLE[result.user.role] });
  res.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions());
  return res;
});
