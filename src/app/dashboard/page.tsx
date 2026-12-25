import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getEffectivePlan } from "@/lib/plans";
import { syncPendingPayments } from "@/lib/settle";
import { Bars } from "@/components/Bars";
import { DashboardClient, type KeyRow, type QrRow } from "./DashboardClient";

export const dynamic = "force-dynamic";

const DAYS = 14;

export default async function DashboardPage() {
  let user = await getCurrentUser();
  if (!user) redirect("/login");
  await syncPendingPayments(user.id);
  // Ambil ulang karena paket bisa saja baru diaktifkan.
  user = await db.user.findUniqueOrThrow({ where: { id: user.id } });

  const plan = await getEffectivePlan(user);
  const qrs = await db.qrCode.findMany({
    where: { ownerId: user.id, deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const ids = qrs.map((q) => q.id);

  const groups = ids.length
    ? await db.qrScanEvent.groupBy({
        by: ["qrCodeId", "isSimulated"],
        where: { qrCodeId: { in: ids } },
        _count: { _all: true },
      })
    : [];

  const since = new Date(Date.now() - (DAYS - 1) * 86400000);
  since.setUTCHours(0, 0, 0, 0);
  const recent = ids.length
    ? await db.qrScanEvent.findMany({
        where: { qrCodeId: { in: ids }, isSimulated: false, scannedAt: { gte: since } },
        select: { scannedAt: true, device: true },
        take: 50000,
      })
    : [];

  const realByQr = new Map<string, number>();
  const simByQr = new Map<string, number>();
  for (const g of groups) (g.isSimulated ? simByQr : realByQr).set(g.qrCodeId, g._count._all);
  const totalReal = [...realByQr.values()].reduce((a, b) => a + b, 0);
  const totalSim = [...simByQr.values()].reduce((a, b) => a + b, 0);

  const days = Array.from({ length: DAYS }, (_, i) => {
    const d = new Date(since.getTime() + i * 86400000);
    return { key: d.toISOString().slice(0, 10), label: d.toISOString().slice(5, 10), value: 0 };
  });
  const deviceCount: Record<string, number> = {};
  for (const s of recent) {
    const day = days.find((x) => x.key === s.scannedAt.toISOString().slice(0, 10));
    if (day) day.value++;
    deviceCount[s.device] = (deviceCount[s.device] ?? 0) + 1;
  }

  const keys = await db.apiKey.findMany({
    where: { userId: user.id, revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true, label: true, prefix: true, createdAt: true, lastUsedAt: true },
  });

  const qrRows: QrRow[] = qrs.map((q) => ({
    id: q.id,
    shortCode: q.shortCode,
    title: q.title,
    destination: q.destination,
    status: q.status,
    expiresAt: q.expiresAt?.toISOString() ?? null,
    real: realByQr.get(q.id) ?? 0,
    simulated: simByQr.get(q.id) ?? 0,
  }));
  const keyRows: KeyRow[] = keys.map((k) => ({
    id: k.id,
    label: k.label,
    prefix: k.prefix,
    createdAt: k.createdAt.toISOString(),
    lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
  }));
  const activeCount = qrs.filter((q) => q.status === "ACTIVE").length;
  const devices = Object.entries(deviceCount).map(([k, v]) => `${k} ${v}`).join(" • ");

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h1>Dashboard</h1>
          <p className="muted">
            Paket <strong>{plan.name}</strong> • {qrs.length}/{plan.dynamicLimit} QR dinamis • {user.email}
          </p>
        </div>
        <Link className="btn" href="/generate">+ QR baru</Link>
      </div>

      <div className="kpis">
        <div className="card kpi"><span className="muted">QR dinamis aktif</span><strong>{activeCount}</strong></div>
        <div className="card kpi"><span className="muted">Scan nyata</span><strong>{totalReal}</strong></div>
        <div className="card kpi"><span className="muted">Uji pindai (simulasi)</span><strong>{totalSim}</strong></div>
        <div className="card kpi"><span className="muted">API key aktif</span><strong>{keyRows.length}</strong></div>
      </div>

      <div className="card">
        <h2>Scan nyata {DAYS} hari terakhir</h2>
        <Bars data={days} label="Jumlah scan nyata per hari" />
        <p className="muted">Perangkat: {devices || "belum ada scan"}</p>
      </div>

      <DashboardClient qrs={qrRows} keys={keyRows} dynamicLimit={plan.dynamicLimit} apiEnabled={plan.apiEnabled} />
    </div>
  );
}
