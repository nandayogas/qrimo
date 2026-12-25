"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm({ initialMode }: { initialMode: "login" | "register" }) {
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const url = mode === "register" ? "/api/auth/register" : "/api/auth/login";
    const body = mode === "register" ? { name, email, password } : { email, password };
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Terjadi kesalahan. Coba lagi.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="card" style={{ maxWidth: 420, margin: "32px auto" }}>
      <h1 style={{ fontSize: 22 }}>{mode === "login" ? "Masuk ke QRimo" : "Buat akun QRimo"}</h1>
      <form onSubmit={submit}>
        {mode === "register" ? (
          <label>
            Nama lengkap
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="name" />
          </label>
        ) : null}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Kata sandi {mode === "register" ? "(minimal 10 karakter)" : ""}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === "register" ? 10 : 1}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
          />
        </label>
        {error ? <div className="notice err">{error}</div> : null}
        <button className="btn" style={{ width: "100%" }} disabled={busy}>
          {busy ? "Memproses…" : mode === "login" ? "Masuk" : "Daftar"}
        </button>
      </form>
      <p className="muted" style={{ textAlign: "center", marginTop: 16 }}>
        {mode === "login" ? (
          <button className="btn ghost small" onClick={() => setMode("register")}>Belum punya akun? Daftar gratis</button>
        ) : (
          <button className="btn ghost small" onClick={() => setMode("login")}>Sudah punya akun? Masuk</button>
        )}
      </p>
    </div>
  );
}
