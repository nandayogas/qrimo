import type { Payment } from "@prisma/client";
import { db } from "./db";
import { audit } from "./audit";
import { fetchTransactionStatus, mapMidtransStatus } from "./midtrans";

const PLAN_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// Ambil status dari API Midtrans (sumber kebenaran), lalu aktifkan paket bila lunas.
// Dipakai oleh webhook dan oleh pengecekan saat Dashboard dibuka.
export async function settlePayment(payment: Payment) {
  const remote = await fetchTransactionStatus(payment.externalId);
  // Order yang belum pernah dipilih metode bayarnya belum punya status.
  if (!remote.transaction_status) return "PENDING" as const;

  if (Math.round(Number(remote.gross_amount)) !== payment.amountIdr) {
    await db.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED" } });
    await audit("PAYMENT_AMOUNT_MISMATCH", "Payment", `${payment.externalId}: ${remote.gross_amount} != ${payment.amountIdr}`);
    return "MISMATCH" as const;
  }

  const next = mapMidtransStatus(remote.transaction_status, remote.fraud_status);
  if (next === "PENDING") return next;

  await db.$transaction(async (tx) => {
    // Syarat status pada updateMany membuat aktivasi hanya terjadi sekali.
    const result = await tx.payment.updateMany({
      where: { id: payment.id, status: next === "SUCCESS" ? { not: "SUCCESS" } : "PENDING" },
      data: { status: next, providerTxId: remote.transaction_id, paidAt: next === "SUCCESS" ? new Date() : null },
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
      data: { action: "PLAN_ACTIVATED", entity: "User", detail: `${user.email} -> ${payment.planId} (${payment.externalId})` },
    });
  });
  return next;
}

// Cadangan bila notifikasi Midtrans terlambat atau tidak sampai.
export async function syncPendingPayments(userId: string) {
  const pending = await db.payment.findMany({
    where: { userId, status: "PENDING", createdAt: { gte: new Date(Date.now() - 2 * DAY_MS) } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  // Diproses dari yang terlama supaya paket terbaru yang berlaku.
  for (const payment of pending.reverse()) {
    try {
      await settlePayment(payment);
    } catch (err) {
      console.error("[sync] gagal memeriksa pembayaran", payment.externalId, err);
    }
  }
}
