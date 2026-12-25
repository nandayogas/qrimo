import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getEffectivePlan } from "@/lib/plans";
import { randomApiKey, sha256Hex } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { isSameOrigin, jsonError, jsonOk, readJson } from "@/lib/http";

const MAX_ACTIVE_KEYS = 10;
const schema = z.object({ label: z.string().trim().min(1, "Label wajib diisi").max(60) });

// Kunci plaintext hanya dikembalikan sekali. Database hanya menyimpan hash SHA-256.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Masuk terlebih dahulu");

  const plan = await getEffectivePlan(user);
  if (!plan.apiEnabled) return jsonError(403, "Paket Anda belum mendukung API. Lihat halaman Harga.");

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(422, parsed.error.issues[0]?.message ?? "Data tidak valid");

  const active = await db.apiKey.count({ where: { userId: user.id, revokedAt: null } });
  if (active >= MAX_ACTIVE_KEYS) return jsonError(403, `Maksimal ${MAX_ACTIVE_KEYS} API key aktif`);

  const raw = randomApiKey();
  const key = await db.apiKey.create({
    data: {
      userId: user.id,
      label: parsed.data.label,
      prefix: raw.slice(0, 16),
      keyHash: sha256Hex(raw),
    },
    select: { id: true, label: true, prefix: true, createdAt: true },
  });
  await audit("API_KEY_CREATE", "ApiKey", `${key.label} (${key.prefix}...)`, user.email);
  return jsonOk({ key: raw, record: key }, 201);
}
