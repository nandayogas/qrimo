import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { isSameOrigin, jsonError, jsonOk, readJson } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  priceIdr: z.number().int().min(0).max(100_000_000).nullish(),
  dynamicLimit: z.number().int().min(0).max(1_000_000).optional(),
  apiEnabled: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: Ctx) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return jsonError(403, "Khusus admin");
  const { id } = await params;

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(422, parsed.error.issues[0]?.message ?? "Data tidak valid");

  const plan = await db.plan.findUnique({ where: { id } });
  if (!plan) return jsonError(404, "Paket tidak ditemukan");

  const updated = await db.plan.update({ where: { id }, data: parsed.data });
  await audit("PLAN_UPDATE", "Plan", `${id}: ${JSON.stringify(parsed.data)}`, user.email);
  return jsonOk({ ok: true, plan: updated });
}
