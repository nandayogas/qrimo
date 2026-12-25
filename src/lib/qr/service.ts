import { db } from "@/lib/db";
import { randomShortCode } from "@/lib/crypto";

export class LimitError extends Error {}

export type NewDynamicQr = {
  title: string;
  type: string;
  destination: string;
  campaign: string | null;
  expiresAt: Date | null;
  fgColor: string;
  bgColor: string;
  ecc: string;
};

// Membuat QR dinamis dengan pengecekan kuota di dalam transaksi.
// Advisory lock per pemilik mencegah dua permintaan paralel melewati batas paket.
export async function createDynamicCodes(
  ownerId: string,
  dynamicLimit: number,
  items: NewDynamicQr[],
): Promise<{ id: string; shortCode: string }[]> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ownerId}))`;

    const current = await tx.qrCode.count({
      where: { ownerId, deletedAt: null, status: { not: "ARCHIVED" } },
    });
    if (current + items.length > dynamicLimit) {
      throw new LimitError(`Batas paket tercapai: ${dynamicLimit} QR dinamis (saat ini ${current} aktif).`);
    }

    const created: { id: string; shortCode: string }[] = [];
    for (const item of items) {
      let row: { id: string; shortCode: string } | null = null;
      for (let attempt = 0; attempt < 5 && !row; attempt++) {
        const shortCode = randomShortCode(6);
        const taken = await tx.qrCode.findUnique({ where: { shortCode }, select: { id: true } });
        if (taken) continue;
        row = await tx.qrCode.create({
          data: { ...item, ownerId, shortCode },
          select: { id: true, shortCode: true },
        });
      }
      if (!row) throw new Error("Gagal membuat kode unik, coba lagi.");
      created.push(row);
    }
    return created;
  });
}
