import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { isSameOrigin, jsonError, jsonOk, readJson } from "@/lib/http";
import { validateSafeUrl } from "@/lib/safe";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    destination: z.string().max(2048).optional(),
    status: z.enum(["ACTIVE", "PAUSED"]).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Tidak ada perubahan");

export async function PATCH(req: Request, { params }: Ctx) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Masuk terlebih dahulu");
  const { id } = await params;

  const qr = await db.qrCode.findFirst({ where: { id, ownerId: user.id, deletedAt: null } });
  if (!qr) return jsonError(404, "QR tidak ditemukan");

  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(422, parsed.error.issues[0]?.message ?? "Data tidak valid");

  const data: { title?: string; destination?: string; status?: "ACTIVE" | "PAUSED" } = {};
  if (parsed.data.destination !== undefined) {
    const url = validateSafeUrl(parsed.data.destination);
    if (!url.ok) return jsonError(422, url.reason);
    data.destination = url.url;
  }
  if (parsed.data.title !== undefined) data.title = parsed.data.title;
  if (parsed.data.status !== undefined) data.status = parsed.data.status;

  const updated = await db.qrCode.update({ where: { id }, data });
  await audit("QR_UPDATE", "QrCode", `/r/${qr.shortCode}: ${Object.keys(data).join(", ")}`, user.email);
  return jsonOk({ ok: true, status: updated.status, destination: updated.destination });
}

export async function DELETE(req: Request, { params }: Ctx) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Masuk terlebih dahulu");
  const { id } = await params;

  const qr = await db.qrCode.findFirst({ where: { id, ownerId: user.id, deletedAt: null } });
  if (!qr) return jsonError(404, "QR tidak ditemukan");

  // Soft delete: riwayat scan tetap ada untuk audit.
  await db.qrCode.update({ where: { id }, data: { deletedAt: new Date() } });
  await audit("QR_DELETE", "QrCode", `/r/${qr.shortCode}`, user.email);
  return jsonOk({ ok: true });
}
