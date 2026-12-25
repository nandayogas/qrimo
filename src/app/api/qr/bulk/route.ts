import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getEffectivePlan } from "@/lib/plans";
import { audit } from "@/lib/audit";
import { isSameOrigin, jsonError, jsonOk, readJson } from "@/lib/http";
import { validateSafeUrl } from "@/lib/safe";
import { createDynamicCodes, LimitError } from "@/lib/qr/service";

const MAX_ROWS = 100;

const schema = z.object({ csv: z.string().min(1, "Isi batch kosong").max(20000) });

// Format per baris: "Judul,https://tujuan". Judul tidak boleh mengandung koma.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, "Permintaan ditolak");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Masuk terlebih dahulu");

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(422, parsed.error.issues[0]?.message ?? "Data tidak valid");

  const lines = parsed.data.csv
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length === 0) return jsonError(422, "Tidak ada baris untuk diproses");
  if (lines.length > MAX_ROWS) return jsonError(422, `Maksimal ${MAX_ROWS} baris per batch`);

  const errors: string[] = [];
  const items: Parameters<typeof createDynamicCodes>[2] = [];
  lines.forEach((line, i) => {
    const idx = line.indexOf(",");
    if (idx < 1) {
      errors.push(`Baris ${i + 1}: format harus "Judul,https://tujuan"`);
      return;
    }
    const title = line.slice(0, idx).trim().slice(0, 120);
    const url = validateSafeUrl(line.slice(idx + 1));
    if (!title) {
      errors.push(`Baris ${i + 1}: judul kosong`);
      return;
    }
    if (!url.ok) {
      errors.push(`Baris ${i + 1}: ${url.reason}`);
      return;
    }
    items.push({
      title,
      type: "url",
      destination: url.url,
      campaign: null,
      expiresAt: null,
      fgColor: "#0F172A",
      bgColor: "#FFFFFF",
      ecc: "M",
    });
  });
  // Semua baris harus valid. Tidak ada pembuatan parsial.
  if (errors.length > 0) return jsonError(422, errors.slice(0, 5).join(" | "));

  const plan = await getEffectivePlan(user);
  try {
    const created = await createDynamicCodes(user.id, plan.dynamicLimit, items);
    await audit("QR_BULK", "QrCode", `${created.length} QR dibuat dari batch`, user.email);
    return jsonOk({ created: created.length }, 201);
  } catch (err) {
    if (err instanceof LimitError) return jsonError(403, err.message);
    throw err;
  }
}
