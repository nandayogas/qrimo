import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatIdr } from "@/lib/format";
import { PlanEditor } from "./PlanEditor";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") {
    return <div className="notice err">Halaman ini hanya untuk admin.</div>;
  }

  const [plans, users, logs] = await Promise.all([
    db.plan.findMany({ orderBy: { sortOrder: "asc" } }),
    db.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, name: true, email: true, role: true, planId: true, planExpiresAt: true, createdAt: true },
    }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
  ]);

  return (
    <div className="stack">
      <h1>Admin</h1>

      <div className="card">
        <h2>Paket</h2>
        <PlanEditor
          plans={plans.map((p) => ({
            id: p.id,
            name: p.name,
            priceIdr: p.priceIdr,
            dynamicLimit: p.dynamicLimit,
            apiEnabled: p.apiEnabled,
          }))}
        />
        <p className="muted">Harga: {plans.map((p) => `${p.name} ${formatIdr(p.priceIdr)}`).join(" • ")}</p>
      </div>

      <div className="card">
        <h2>Pengguna terbaru ({users.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Nama</th><th>Email</th><th>Peran</th><th>Paket</th><th>Berakhir</th><th>Daftar</th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.role}</td>
                  <td>{u.planId}</td>
                  <td>{u.planExpiresAt ? u.planExpiresAt.toLocaleDateString("id-ID") : "-"}</td>
                  <td>{u.createdAt.toLocaleDateString("id-ID")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Log audit terbaru</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Waktu</th><th>Aksi</th><th>Detail</th><th>Oleh</th></tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{l.createdAt.toLocaleString("id-ID")}</td>
                  <td><code>{l.action}</code></td>
                  <td>{l.detail}</td>
                  <td>{l.actorEmail ?? "sistem"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
