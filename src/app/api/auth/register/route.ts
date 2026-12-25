import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/crypto";
import { createSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { isSameOrigin, jsonError, jsonOk, readJson, clientIp } from "@/lib/http";
import { allow } from "@/lib/ratelimit";
import { audit } from "@/lib/audit";

const schema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(80),
  email: z.string().trim().toLowerCase().email("Format email tidak valid").max(190),
  password: z.string().min(10, "Kata sandi minimal 10 karakter").max(200),
});

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  if (!(await allow(`register:${clientIp(req)}`, 10, 3600))) {
    return jsonError(429, "Terlalu banyak percobaan. Coba lagi nanti.");
  }

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(422, parsed.error.issues[0]?.message ?? "Data tidak valid");
  const { name, email, password } = parsed.data;

  const exists = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) return jsonError(409, "Email sudah terdaftar");

  const user = await db.user.create({
    data: { name, email, passwordHash: await hashPassword(password) },
  });
  const { token, expiresAt } = await createSession(user.id);
  await audit("REGISTER", "User", `Akun baru ${email}`, email);

  const res = jsonOk({ ok: true }, 201);
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
  return res;
}
