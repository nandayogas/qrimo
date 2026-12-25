import { after, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sha256Hex } from "@/lib/crypto";
import { clientIp, edgeCountry, parseUa } from "@/lib/http";
import { isSafeHttpUrl } from "@/lib/safe";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { code } = await params;
  if (!/^[a-z0-9]{4,16}$/.test(code)) return new Response("Kode tidak valid", { status: 400 });

  const qr = await db.qrCode.findFirst({ where: { shortCode: code, deletedAt: null } });
  if (!qr || qr.status === "ARCHIVED") return new Response("QR tidak ditemukan", { status: 404 });
  if (qr.status === "PAUSED") return new Response("QR sedang dijeda", { status: 423 });
  if (qr.expiresAt && qr.expiresAt.getTime() < Date.now()) {
    return new Response("QR sudah kedaluwarsa", { status: 410 });
  }
  if (!isSafeHttpUrl(qr.destination)) return new Response("Tujuan diblokir", { status: 422 });

  // Hash harian: IP mentah dan user-agent tidak pernah disimpan.
  const ua = req.headers.get("user-agent") ?? "";
  const day = new Date().toISOString().slice(0, 10);
  const visitorHash = sha256Hex(`${env.analyticsSalt}:${day}:${clientIp(req)}:${ua}`);
  const { device, browser, os } = parseUa(ua);
  const country = edgeCountry(req);
  const referrer = req.headers.get("referer")?.slice(0, 200) ?? null;

  // Pencatatan dilakukan setelah respons dikirim agar redirect tetap cepat.
  after(async () => {
    await db.qrScanEvent
      .create({
        data: { qrCodeId: qr.id, visitorHash, country, device, browser, os, referrer },
      })
      .catch((err) => console.error("[scan] gagal mencatat", err));
  });

  return NextResponse.redirect(qr.destination, {
    status: 302,
    headers: { "Cache-Control": "no-store" },
  });
}
