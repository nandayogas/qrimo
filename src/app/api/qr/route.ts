import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getEffectivePlan } from "@/lib/plans";
import { audit } from "@/lib/audit";
import { env } from "@/lib/env";
import { isSameOrigin, jsonError, jsonOk, readJson } from "@/lib/http";
import { isSafeHttpUrl } from "@/lib/safe";
import { buildPayload } from "@/lib/qr/payload";
import { isDynamicType } from "@/lib/qr/types";
import { createDynamicCodes, LimitError } from "@/lib/qr/service";

const HEX = /^#[0-9a-fA-F]{6}$/;

const schema = z.object({
  title: z.string().trim().min(1, "Judul wajib diisi").max(120),
  type: z.string().max(30),
  fields: z.record(z.string().max(60), z.string().max(2000)),
  campaign: z.string().trim().max(80).nullish(),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid").nullish(),
  fgColor: z.string().regex(HEX),
  bgColor: z.string().regex(HEX),
  ecc: z.enum(["L", "M", "Q", "H"]),
});

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Masuk terlebih dahulu untuk menyimpan QR dinamis");

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(422, parsed.error.issues[0]?.message ?? "Data tidak valid");
  const input = parsed.data;

  if (!isDynamicType(input.type)) return jsonError(422, "Tipe ini tidak mendukung QR dinamis");

  // Tujuan dibangun ulang di server. Nilai dari browser tidak dipercaya begitu saja.
  const built = buildPayload(input.type, input.fields);
  if (built.warning) return jsonError(422, built.warning);
  if (!isSafeHttpUrl(built.payload)) return jsonError(422, "Tujuan harus berupa http:// atau https://");

  let expiresAt: Date | null = null;
  if (input.expiresAt) {
    // Akhir hari dalam zona waktu Jakarta (WIB).
    expiresAt = new Date(`${input.expiresAt}T23:59:59+07:00`);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
      return jsonError(422, "Tanggal kedaluwarsa harus di masa depan");
    }
  }

  const plan = await getEffectivePlan(user);
  try {
    const [row] = await createDynamicCodes(user.id, plan.dynamicLimit, [
      {
        title: input.title,
        type: input.type,
        destination: built.payload,
        campaign: input.campaign || null,
        expiresAt,
        fgColor: input.fgColor,
        bgColor: input.bgColor,
        ecc: input.ecc,
      },
    ]);
    await audit("QR_CREATE", "QrCode", `/r/${row.shortCode} (${input.title})`, user.email);
    return jsonOk(
      { id: row.id, shortCode: row.shortCode, redirectUrl: `${env.appUrl}/r/${row.shortCode}` },
      201,
    );
  } catch (err) {
    if (err instanceof LimitError) return jsonError(403, err.message);
    throw err;
  }
}
