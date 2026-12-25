import { cookies } from "next/headers";
import { db } from "./db";
import { randomToken, sha256Hex } from "./crypto";
import { env } from "./env";

export const SESSION_COOKIE = "qrimo_session";
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

// Token acak dikirim ke browser; di database hanya hash-nya yang disimpan.
export async function createSession(userId: string) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_MS);
  await db.session.create({ data: { tokenHash: sha256Hex(token), userId, expiresAt } });
  return { token, expiresAt };
}

export async function destroySession(token: string): Promise<void> {
  await db.session.deleteMany({ where: { tokenHash: sha256Hex(token) } });
}

export async function getCurrentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: sha256Hex(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt.getTime() < Date.now()) return null;
  return session.user;
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env.isProd && env.appUrl.startsWith("https://"),
    path: "/",
    expires: expiresAt,
  };
}
