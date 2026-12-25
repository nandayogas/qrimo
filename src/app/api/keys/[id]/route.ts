import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { isSameOrigin, jsonError, jsonOk } from "@/lib/http";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Masuk terlebih dahulu");
  const { id } = await params;

  // updateMany dengan userId memastikan pengguna hanya bisa mencabut kuncinya sendiri.
  const result = await db.apiKey.updateMany({
    where: { id, userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (result.count === 0) return jsonError(404, "API key tidak ditemukan");
  await audit("API_KEY_REVOKE", "ApiKey", id, user.email);
  return jsonOk({ ok: true });
}
