"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type PlanRow = {
  id: string;
  name: string;
  priceIdr: number | null;
  dynamicLimit: number;
  apiEnabled: boolean;
};

export function PlanEditor({ plans }: { plans: PlanRow[] }) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, Partial<PlanRow>>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const current = (p: PlanRow): PlanRow => ({ ...p, ...edits[p.id] });

  function patch(id: string, change: Partial<PlanRow>) {
    setEdits((e) => ({ ...e, [id]: { ...e[id], ...change } }));
  }

  async function save(p: PlanRow) {
    const value = current(p);
    setBusy(p.id);
    setMsg(null);
    const res = await fetch(`/api/admin/plans/${p.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        priceIdr: value.priceIdr,
        dynamicLimit: value.dynamicLimit,
        apiEnabled: value.apiEnabled,
      }),
    });
    setBusy(null);
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setMsg(data.error ?? "Gagal menyimpan");
      return;
    }
    setEdits((e) => ({ ...e, [p.id]: {} }));
    setMsg(`${p.name} tersimpan.`);
    router.refresh();
  }

  return (
    <div>
      {msg ? <div className="notice ok">{msg}</div> : null}
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Paket</th><th>Harga (IDR)</th><th>Batas QR dinamis</th><th>API</th><th></th></tr>
          </thead>
          <tbody>
            {plans.map((p) => {
              const v = current(p);
              return (
                <tr key={p.id}>
                  <td><strong>{p.name}</strong></td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      style={{ width: 140 }}
                      value={v.priceIdr ?? ""}
                      placeholder="kosong = sales"
                      onChange={(e) => patch(p.id, { priceIdr: e.target.value === "" ? null : Number(e.target.value) })}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      style={{ width: 120 }}
                      value={v.dynamicLimit}
                      onChange={(e) => patch(p.id, { dynamicLimit: Number(e.target.value) })}
                    />
                  </td>
                  <td>
                    <input type="checkbox" checked={v.apiEnabled} onChange={(e) => patch(p.id, { apiEnabled: e.target.checked })} />
                  </td>
                  <td>
                    <button className="btn small" disabled={busy === p.id} onClick={() => save(p)}>Simpan</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
