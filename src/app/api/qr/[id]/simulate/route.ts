import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { randomToken } from "@/lib/crypto";
import { isSameOrigin, jsonError, jsonOk, readJson } from "@/lib/http";
import { allow } from "@/lib/ratelimit";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  device: z.enum(["Mobile", "Desktop", "Tablet"]).default("Mobile"),
  browser: z.enum(["Chrome", "Safari", "Edge", "Firefox"]).default("Chrome"),
  country: z.string().regex(/^[A-Z]{2}$/).default("ID"),
});

// Uji pindai untuk pemilik QR. Dicatat dengan isSimulated = true
// sehingga tidak tercampur dengan scan nyata di statistik.
export async function POST(req: Request, { params }: Ctx) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Masuk terlebih dahulu");
  const { id } = await params;

  if (!(await allow(`simulate:${user.id}`, 30, 60))) return jsonError(429, "Terlalu sering. Tunggu sebentar.");

  const qr = await db.qrCode.findFirst({ where: { id, ownerId: user.id, deletedAt: null } });
  if (!qr) return jsonError(404, "QR tidak ditemukan");
  if (qr.status !== "ACTIVE") return jsonError(423, "QR tidak aktif");

  const parsed = schema.safeParse((await readJson(req)) ?? {});
  if (!parsed.success) return jsonError(422, "Data simulasi tidak valid");

  await db.qrScanEvent.create({
    data: {
      qrCodeId: qr.id,
      visitorHash: randomToken(16),
      device: parsed.data.device,
      browser: parsed.data.browser,
      country: parsed.data.country,
      os: "Simulasi",
      isSimulated: true,
    },
  });
  return jsonOk({ ok: true });
}
