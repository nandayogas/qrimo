"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type QrRow = {
  id: string;
  shortCode: string;
  title: string;
  destination: string;
  status: string;
  expiresAt: string | null;
  real: number;
  simulated: number;
};

export type KeyRow = {
  id: string;
  label: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};

type ApiResult = { ok: boolean; status: number; data: Record<string, unknown>; error?: string };

async function call(url: string, method: string, body?: unknown): Promise<ApiResult> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return {
    ok: res.ok,
    status: res.status,
    data,
    error: typeof data.error === "string" ? data.error : undefined,
  };
}

export function DashboardClient({
  qrs,
  keys,
  dynamicLimit,
  apiEnabled,
}: {
  qrs: QrRow[];
  keys: KeyRow[];
  dynamicLimit: number;
  apiEnabled: boolean;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [bulk, setBulk] = useState("Promo Musim Hujan,https://contoh.com/promo");
  const [label, setLabel] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function act(url: string, method: string, body: unknown, success: string): Promise<ApiResult | null> {
    setBusy(true);
    setMsg(null);
    const r = await call(url, method, body);
    setBusy(false);
    if (!r.ok) {
      setMsg({ ok: false, text: r.error ?? "Terjadi kesalahan" });
      return null;
    }
    setMsg({ ok: true, text: success });
    router.refresh();
    return r;
  }

  async function toggle(q: QrRow) {
    const next = q.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    await act(`/api/qr/${q.id}`, "PATCH", { status: next }, `/r/${q.shortCode} sekarang ${next === "ACTIVE" ? "aktif" : "dijeda"}.`);
  }

  async function saveEdit(q: QrRow) {
    const r = await act(`/api/qr/${q.id}`, "PATCH", { destination: editUrl }, "Tujuan diperbarui. Cetakan QR tetap valid.");
    if (r) setEditId(null);
  }

  async function remove(q: QrRow) {
    if (!confirm(`Hapus /r/${q.shortCode}? QR yang sudah dicetak akan berhenti berfungsi.`)) return;
    await act(`/api/qr/${q.id}`, "DELETE", undefined, "QR dihapus.");
  }

  async function simulate(q: QrRow) {
    await act(`/api/qr/${q.id}/simulate`, "POST", { device: "Mobile", browser: "Chrome", country: "ID" }, "Uji pindai tercatat sebagai simulasi.");
  }

  async function createBulk() {
    await act("/api/qr/bulk", "POST", { csv: bulk }, "Batch berhasil dibuat.");
  }

  async function createKey() {
    const r = await act("/api/keys", "POST", { label }, "API key dibuat.");
    if (r) {
      setNewKey(String(r.data.key ?? ""));
      setLabel("");
    }
  }

  async function revokeKey(id: string) {
    if (!confirm("Cabut API key ini? Aplikasi yang memakainya akan berhenti bekerja.")) return;
    await act(`/api/keys/${id}`, "DELETE", undefined, "API key dicabut.");
  }

  return (
    <div className="stack">
      {msg ? <div className={`notice ${msg.ok ? "ok" : "err"}`}>{msg.text}</div> : null}

      <div className="card">
        <h2>QR dinamis</h2>
        {qrs.length === 0 ? (
          <p className="muted">Belum ada QR dinamis. Buka Generator, pilih mode Dinamis, lalu simpan.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Judul & kode</th>
                  <th>Tujuan</th>
                  <th>Status</th>
                  <th>Scan nyata</th>
                  <th>Simulasi</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {qrs.map((q) => (
                  <>
                    <tr key={q.id}>
                      <td>
                        <strong>{q.title}</strong>
                        <div><code>/r/{q.shortCode}</code></div>
                      </td>
                      <td><code>{q.destination}</code></td>
                      <td>
                        <span className={`pill ${q.status === "ACTIVE" ? "active" : "paused"}`}>{q.status}</span>
                      </td>
                      <td>{q.real}</td>
                      <td>{q.simulated}</td>
                      <td>
                        <div className="row">
                          <button className="btn ghost small" disabled={busy || q.status !== "ACTIVE"} onClick={() => simulate(q)}>Uji pindai</button>
                          <button className="btn ghost small" disabled={busy} onClick={() => toggle(q)}>
                            {q.status === "ACTIVE" ? "Jeda" : "Aktifkan"}
                          </button>
                          <button
                            className="btn ghost small"
                            disabled={busy}
                            onClick={() => {
                              setEditId(q.id);
                              setEditUrl(q.destination);
                            }}
                          >
                            Ubah tujuan
                          </button>
                          <button className="btn danger small" disabled={busy} onClick={() => remove(q)}>Hapus</button>
                        </div>
                      </td>
                    </tr>
                    {editId === q.id ? (
                      <tr key={`${q.id}-edit`}>
                        <td colSpan={6}>
                          <div className="row">
                            <input value={editUrl} onChange={(e) => setEditUrl(e.target.value)} style={{ flex: 1, minWidth: 240 }} />
                            <button className="btn small" disabled={busy} onClick={() => saveEdit(q)}>Simpan</button>
                            <button className="btn ghost small" onClick={() => setEditId(null)}>Batal</button>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted">Kuota: {qrs.length}/{dynamicLimit} QR dinamis. Uji pindai tidak menghitung sebagai scan nyata.</p>
      </div>

      <div className="card">
        <h2>Batch dari teks</h2>
        <p className="muted">Satu baris per QR dengan format <code>Judul,https://tujuan</code>. Maksimal 100 baris. Jika ada baris yang salah, tidak ada yang dibuat.</p>
        <textarea rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} />
        <button className="btn" style={{ marginTop: 8 }} disabled={busy} onClick={createBulk}>Buat batch</button>
      </div>

      <div className="card">
        <h2>REST API</h2>
        {!apiEnabled ? (
          <div className="notice warn">Paket Anda belum mendukung API. Lihat halaman Harga untuk paket Business.</div>
        ) : (
          <>
            <div className="row">
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label, contoh: Integrasi POS" style={{ flex: 1, minWidth: 220 }} />
              <button className="btn" disabled={busy || !label.trim()} onClick={createKey}>Buat API key</button>
            </div>
            {newKey ? (
              <div className="notice ok">
                Salin sekarang, kunci ini tidak akan ditampilkan lagi:<br />
                <code>{newKey}</code>
              </div>
            ) : null}
            <p className="muted">Contoh pemakaian: <code>curl -H &quot;Authorization: Bearer KUNCI_ANDA&quot; https://domain-anda/api/v1/qr</code></p>
          </>
        )}
        {keys.length > 0 ? (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table>
              <thead>
                <tr><th>Label</th><th>Prefiks</th><th>Dibuat</th><th>Terakhir dipakai</th><th></th></tr>
              </thead>
              <tbody>
                {keys.map((k) => (
                  <tr key={k.id}>
                    <td>{k.label}</td>
                    <td><code>{k.prefix}…</code></td>
                    <td>{new Date(k.createdAt).toLocaleDateString("id-ID")}</td>
                    <td>{k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString("id-ID") : "belum pernah"}</td>
                    <td><button className="btn danger small" disabled={busy} onClick={() => revokeKey(k.id)}>Cabut</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
}
