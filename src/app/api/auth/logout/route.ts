import { cookies } from "next/headers";
import { destroySession, SESSION_COOKIE } from "@/lib/auth";
import { isSameOrigin, jsonError, jsonOk } from "@/lib/http";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await destroySession(token);

  const res = jsonOk({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
