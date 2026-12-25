import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getEffectivePlan } from "@/lib/plans";
import { env } from "@/lib/env";
import { formatIdr } from "@/lib/format";
import { CheckoutButton } from "./CheckoutButton";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const [plans, user] = await Promise.all([
    db.plan.findMany({ orderBy: { sortOrder: "asc" } }),
    getCurrentUser(),
  ]);
  const currentId = user ? (await getEffectivePlan(user)).id : null;

  return (
    <div className="stack">
      <div>
        <h1>Harga</h1>
        <p className="muted">
          Harga dan kuota dibaca langsung dari database. Pembayaran diproses Midtrans dan paket aktif selama 30 hari.
        </p>
      </div>
      <div className="grid-auto">
        {plans.map((p) => (
          <div key={p.id} className="card stack" style={p.highlight ? { borderColor: "var(--brand)" } : undefined}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>{p.name}</strong>
              {p.highlight ? <span className="pill active">Populer</span> : null}
            </div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>
              {formatIdr(p.priceIdr)}
              {p.priceIdr && p.priceIdr > 0 ? <span className="muted" style={{ fontSize: 13 }}> / 30 hari</span> : null}
            </div>
            <p className="muted">{p.description}</p>
            <ul>
              <li>{p.dynamicLimit.toLocaleString("id-ID")} QR dinamis</li>
              <li>QR statis tanpa batas</li>
              <li>{p.apiEnabled ? "REST API" : "Tanpa REST API"}</li>
            </ul>
            {p.id === currentId ? (
              <span className="pill active">Paket aktif</span>
            ) : p.priceIdr === null ? (
              <a className="btn ghost" href={`mailto:${env.contactEmail}`}>Hubungi sales</a>
            ) : p.priceIdr === 0 ? (
              <Link className="btn ghost" href="/generate">Mulai gratis</Link>
            ) : (
              <CheckoutButton planId={p.id} signedIn={Boolean(user)} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
