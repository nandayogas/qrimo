import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { createSnapTransaction } from "@/lib/midtrans";
import { isSameOrigin, jsonError, jsonOk, readJson } from "@/lib/http";

const schema = z.object({ planId: z.string().min(1).max(30) });

// Paket berbayar hanya bisa diaktifkan lewat pembayaran yang dikonfirmasi webhook.
// Pengguna tidak bisa berpindah paket secara langsung.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Masuk terlebih dahulu");

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(422, "Paket tidak valid");

  const plan = await db.plan.findUnique({ where: { id: parsed.data.planId } });
  if (!plan || !plan.priceIdr || plan.priceIdr <= 0) {
    return jsonError(400, "Paket ini tidak bisa dibeli langsung");
  }

  const orderId = `QRIMO-${randomBytes(10).toString("hex").toUpperCase()}`;
  const payment = await db.payment.create({
    data: { userId: user.id, planId: plan.id, amountIdr: plan.priceIdr, externalId: orderId },
  });

  try {
    const snap = await createSnapTransaction({
      orderId,
      amount: plan.priceIdr,
      itemName: `QRimo ${plan.name} 30 hari`,
      customerName: user.name,
      customerEmail: user.email,
    });
    return jsonOk({ redirectUrl: snap.redirect_url, orderId });
  } catch (err) {
    console.error("[checkout] gagal membuat transaksi Snap", err);
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
    return jsonError(502, "Gagal membuat transaksi pembayaran. Coba lagi.");
  }
}
