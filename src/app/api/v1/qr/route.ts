import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sha256Hex } from "@/lib/crypto";
import { jsonError, jsonOk } from "@/lib/http";
import { allow } from "@/lib/ratelimit";
import { getEffectivePlan } from "@/lib/plans";

// GET /api/v1/qr
// Header: Authorization: Bearer qrimo_live_...
export async function GET(req: Request) {
  const match = /^Bearer\s+(qrimo_live_[A-Za-z0-9_-]+)$/.exec(req.headers.get("authorization") ?? "");
  if (!match) return jsonError(401, "API key diperlukan");

  const key = await db.apiKey.findUnique({
    where: { keyHash: sha256Hex(match[1]) },
    include: { user: true },
  });
  if (!key || key.revokedAt) return jsonError(401, "API key tidak valid");

  if (!(await allow(`apikey:${key.id}`, 60, 60))) return jsonError(429, "Batas 60 permintaan per menit");

  const plan = await getEffectivePlan(key.user);
  if (!plan.apiEnabled) return jsonError(403, "Paket Anda tidak mendukung API");

  void db.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => {});

  const rows = await db.qrCode.findMany({
    where: { ownerId: key.userId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { shortCode: true, title: true, type: true, destination: true, status: true, createdAt: true },
  });
  return jsonOk({
    data: rows.map((r) => ({ ...r, redirectUrl: `${env.appUrl}/r/${r.shortCode}` })),
  });
}
