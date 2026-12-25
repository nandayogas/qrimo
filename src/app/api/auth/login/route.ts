import { z } from "zod";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { createSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { isSameOrigin, jsonError, jsonOk, readJson, clientIp } from "@/lib/http";
import { allow } from "@/lib/ratelimit";
import { audit } from "@/lib/audit";

const schema = z.object({
  email: z.string().trim().toLowerCase().max(190),
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  if (!(await allow(`login-ip:${clientIp(req)}`, 30, 900))) {
    return jsonError(429, "Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.");
  }

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(422, "Email dan kata sandi wajib diisi");
  const { email, password } = parsed.data;

  // Batas per akun melindungi dari brute force yang menyebar ke banyak IP.
  if (!(await allow(`login-email:${email}`, 10, 900))) {
    return jsonError(429, "Terlalu banyak percobaan untuk akun ini. Coba lagi dalam 15 menit.");
  }

  const user = await db.user.findUnique({ where: { email } });
  const valid = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !valid) return jsonError(401, "Email atau kata sandi salah");

  const { token, expiresAt } = await createSession(user.id);
  await audit("LOGIN", "User", `Masuk: ${email}`, email);

  const res = jsonOk({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
  return res;
}
