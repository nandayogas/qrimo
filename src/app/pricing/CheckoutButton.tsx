"use client";

import { useState } from "react";

export function CheckoutButton({ planId, signedIn }: { planId: string; signedIn: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    if (!signedIn) {
      window.location.href = "/login";
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ planId }),
    });
    const data = (await res.json().catch(() => ({}))) as { redirectUrl?: string; error?: string };
    if (!res.ok || !data.redirectUrl) {
      setBusy(false);
      setError(data.error ?? "Gagal memulai pembayaran");
      return;
    }
    window.location.href = data.redirectUrl;
  }

  return (
    <>
      {error ? <div className="notice err">{error}</div> : null}
      <button className="btn" disabled={busy} onClick={pay}>
        {busy ? "Membuka pembayaran…" : "Pilih paket"}
      </button>
    </>
  );
}
