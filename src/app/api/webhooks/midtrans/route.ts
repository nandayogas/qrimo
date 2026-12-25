import { createHash, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { jsonError, jsonOk, readJson } from "@/lib/http";
import { settlePayment } from "@/lib/settle";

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

  try {
    const status = await settlePayment(payment);
    if (status === "MISMATCH") return jsonError(422, "Nominal tidak cocok");
    return jsonOk({ ok: true, status });
  } catch (err) {
    // 502 agar Midtrans mengirim ulang notifikasi.
    console.error("[webhook] gagal memproses", err);
    return jsonError(502, "Gagal memverifikasi ke Midtrans");
  }
}
