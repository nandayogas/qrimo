import { createHash, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { jsonError, jsonOk, readJson } from "@/lib/http";
import { audit } from "@/lib/audit";
import { fetchTransactionStatus, mapMidtransStatus } from "@/lib/midtrans";

const PLAN_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// Alur keamanan:
// 1. Verifikasi signature SHA-512 (timing-safe).
// 2. Status dan nominal diambil ulang dari API Midtrans (sumber kebenaran).
// 3. Nominal harus sama dengan tagihan.
// 4. SUCCESS tidak pernah berubah lagi; aktivasi paket hanya sekali.
//    FAILED/EXPIRED/CANCELLED masih boleh menjadi SUCCESS, karena pembeli bisa
//    mencoba lagi dengan order yang sama setelah percobaan pertama ditolak.
export async function POST(req: Request) {
  const body = await readJson(req);
  if (!body || typeof body !== "object") return jsonError(400, "Body tidak valid");
  const b = body as Record<string, unknown>;

  const orderId = String(b.order_id ?? "");
  const statusCode = String(b.status_code ?? "");
  const grossAmount = String(b.gross_amount ?? "");
  const signature = String(b.signature_key ?? "");

  if (!env.midtransServerKey) return jsonError(503, "Gateway belum dikonfigurasi");
  if (!orderId) return jsonError(400, "order_id kosong");

  const expected = createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${env.midtransServerKey}`)
    .digest("hex");
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return jsonError(401, "Signature tidak valid");
  }

  const payment = await db.payment.findUnique({ where: { externalId: orderId } });
  if (!payment) return jsonError(404, "Order tidak ditemukan");
  if (payment.status === "SUCCESS") return jsonOk({ ok: true, idempotent: true, status: payment.status });

  let remote;
  try {
    remote = await fetchTransactionStatus(orderId);
  } catch (err) {
    // 502 agar Midtrans mengirim ulang notifikasi.
    console.error("[webhook] gagal mengambil status", err);
    return jsonError(502, "Gagal memverifikasi ke Midtrans");
  }

  if (Math.round(Number(remote.gross_amount)) !== payment.amountIdr) {
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
    await audit("PAYMENT_AMOUNT_MISMATCH", "Payment", `${orderId}: ${remote.gross_amount} != ${payment.amountIdr}`);
    return jsonError(422, "Nominal tidak cocok");
  }

  const next = mapMidtransStatus(remote.transaction_status, remote.fraud_status);
  if (next === "PENDING") return jsonOk({ ok: true, status: next });

  await db.$transaction(async (tx) => {
    // updateMany dengan syarat status membuat aktivasi hanya terjadi sekali,
    // meskipun notifikasi datang dua kali bersamaan.
    const result = await tx.payment.updateMany({
      where: { id: payment.id, status: next === "SUCCESS" ? { not: "SUCCESS" } : "PENDING" },
      data: {
        status: next,
        providerTxId: remote.transaction_id,
        paidAt: next === "SUCCESS" ? new Date() : null,
      },
    });
    if (result.count !== 1 || next !== "SUCCESS") return;

    const user = await tx.user.findUniqueOrThrow({ where: { id: payment.userId } });
    const now = Date.now();
    const base = user.planExpiresAt && user.planExpiresAt.getTime() > now ? user.planExpiresAt.getTime() : now;
    await tx.user.update({
      where: { id: user.id },
      data: { planId: payment.planId, planExpiresAt: new Date(base + PLAN_DAYS * DAY_MS) },
    });
    await tx.auditLog.create({
      data: { action: "PLAN_ACTIVATED", entity: "User", detail: `${user.email} -> ${payment.planId} (${orderId})` },
    });
  });

  return jsonOk({ ok: true, status: next });
}
