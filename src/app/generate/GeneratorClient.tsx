"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { QR_TYPES, getQrType, isDynamicType, type FieldSpec } from "@/lib/qr/types";
import { buildPayload } from "@/lib/qr/payload";
import { encodeQrCode, type EccLevel, type QrData } from "@/lib/qr/encoder";
import { contrastInfo } from "@/lib/qr/color";
import { buildPdf, buildSvg, download, paintCanvas, type Look, type Logo } from "@/lib/qr/render";

const MAX_LOGO_BYTES = 512 * 1024;
type Notice = { kind: "ok" | "err"; text: string };

function defaultsFor(fields: FieldSpec[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) if (f.default !== undefined) out[f.key] = f.default;
  return out;
}

export function GeneratorClient({ initialType }: { initialType: string }) {
  const [typeId, setTypeId] = useState(getQrType(initialType) ? initialType : "url");
  const type = getQrType(typeId) ?? QR_TYPES[0];
  const [values, setValues] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<"static" | "dynamic">("static");
  const [title, setTitle] = useState("");
  const [campaign, setCampaign] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [fg, setFg] = useState("#0F172A");
  const [bg, setBg] = useState("#FFFFFF");
  const [transparent, setTransparent] = useState(false);
  const [ecc, setEcc] = useState<EccLevel>("M");
  const [margin, setMargin] = useState(4);
  const [logo, setLogo] = useState<Logo | null>(null);
  const [saved, setSaved] = useState<{ shortCode: string; redirectUrl: string } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  const merged = useMemo(() => ({ ...defaultsFor(type.fields), ...values }), [type, values]);
  const built = useMemo(() => buildPayload(type.id, merged), [type.id, merged]);
  const dynamicAllowed = isDynamicType(type.id);

  // Mode statis: isi QR = payload. Mode dinamis: isi QR = tautan /r/kode setelah disimpan.
  const target = mode === "dynamic" ? (saved?.redirectUrl ?? "") : built.warning ? "" : built.payload;

  const encoded = useMemo((): { data: QrData | null; error: string | null } => {
    if (!target) return { data: null, error: null };
    try {
      return { data: encodeQrCode(target, ecc), error: null };
    } catch (e) {
      return { data: null, error: (e as Error).message };
    }
  }, [target, ecc]);

  const look: Look = { fg, bg, transparent, margin };
  const contrast = contrastInfo(fg, transparent ? "#FFFFFF" : bg);

  useEffect(() => {
    const host = previewRef.current;
    if (!host) return;
    if (!encoded.data) {
      host.replaceChildren();
      return;
    }
    let cancelled = false;
    paintCanvas(encoded.data, look, 560, logo ?? undefined)
      .then((canvas) => {
        if (cancelled) return;
        canvas.style.width = "100%";
        canvas.style.height = "auto";
        host.replaceChildren(canvas);
      })
      .catch((e: Error) => setNotice({ kind: "err", text: e.message }));
    return () => {
      cancelled = true;
    };
    // look dibentuk dari state primitif di bawah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encoded, fg, bg, transparent, margin, logo]);

  function setField(key: string, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setSaved(null);
  }

  function changeType(id: string) {
    setTypeId(id);
    setValues({});
    setSaved(null);
    setNotice(null);
    if (!isDynamicType(id)) setMode("static");
  }

  function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setNotice({ kind: "err", text: "Format logo harus PNG, JPG, atau WebP." });
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setNotice({ kind: "err", text: "Ukuran logo maksimal 512 KB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogo({ src: String(reader.result), scale: 0.18 });
      setEcc("H");
      setNotice({ kind: "ok", text: "Logo ditambahkan. ECC dinaikkan otomatis ke H (30%)." });
    };
    reader.readAsDataURL(file);
  }

  async function saveDynamic() {
    if (built.warning) {
      setNotice({ kind: "err", text: built.warning });
      return;
    }
    setBusy(true);
    setNotice(null);
    const res = await fetch("/api/qr", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: title.trim() || type.label,
        type: type.id,
        fields: merged,
        campaign,
        expiresAt: expiresAt || null,
        fgColor: fg,
        bgColor: bg,
        ecc,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { shortCode?: string; redirectUrl?: string; error?: string };
    setBusy(false);
    if (res.status === 401) {
      setNotice({ kind: "err", text: "Masuk terlebih dahulu untuk menyimpan QR dinamis." });
      return;
    }
    if (!res.ok || !data.shortCode || !data.redirectUrl) {
      setNotice({ kind: "err", text: data.error ?? "Gagal menyimpan QR." });
      return;
    }
    setSaved({ shortCode: data.shortCode, redirectUrl: data.redirectUrl });
    setNotice({ kind: "ok", text: "QR dinamis tersimpan. Cetak QR di pratinjau; tujuannya bisa diubah dari Dashboard." });
  }

  function exportPng() {
    if (!encoded.data) return;
    paintCanvas(encoded.data, look, 1024, logo ?? undefined).then((canvas) =>
      canvas.toBlob((blob) => {
        if (blob) download(blob, `qrimo-${type.id}.png`);
      }, "image/png"),
    );
  }

  function exportSvg() {
    if (!encoded.data) return;
    download(new Blob([buildSvg(encoded.data, look, logo ?? undefined)], { type: "image/svg+xml" }), `qrimo-${type.id}.svg`);
  }

  function exportPdf() {
    if (!encoded.data) return;
    download(buildPdf(encoded.data, look, title || type.label), `qrimo-${type.id}.pdf`);
  }

  const placeholder =
    mode === "dynamic" && !saved
      ? "Simpan dulu untuk membuat tautan /r/ yang akan di-QR-kan."
      : "Isi data untuk melihat pratinjau.";

  return (
    <div className="stack">
      <div>
        <h1>Generator QR</h1>
        <p className="muted">QR statis dibuat di browser Anda dan tidak dikirim ke server. QR dinamis disimpan di akun Anda.</p>
      </div>

      <div className="row">
        {QR_TYPES.map((t) => (
          <button key={t.id} className={`btn small ${t.id === typeId ? "" : "ghost"}`} onClick={() => changeType(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid2">
        <div className="stack">
          <div className="card">
            <h2>1. Isi — {type.label}</h2>
            <div className="row" style={{ marginBottom: 12 }}>
              <button className={`btn small ${mode === "static" ? "" : "ghost"}`} onClick={() => setMode("static")}>
                Statis (gratis)
              </button>
              <button
                className={`btn small ${mode === "dynamic" ? "" : "ghost"}`}
                disabled={!dynamicAllowed}
                onClick={() => setMode("dynamic")}
              >
                Dinamis (bisa diubah)
              </button>
            </div>
            {!dynamicAllowed ? <p className="muted">Tipe ini hanya tersedia sebagai QR statis.</p> : null}

            {mode === "dynamic" ? (
              <div className="grid2">
                <label>
                  Judul
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Menu meja 4" maxLength={120} />
                </label>
                <label>
                  Kampanye (opsional)
                  <input value={campaign} onChange={(e) => setCampaign(e.target.value)} maxLength={80} />
                </label>
                <label>
                  Kedaluwarsa (opsional)
                  <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
                </label>
              </div>
            ) : null}

            {type.fields.map((spec) => (
              <FieldInput key={spec.key} spec={spec} value={merged[spec.key] ?? ""} onChange={(v) => setField(spec.key, v)} />
            ))}

            {built.warning ? <div className="notice warn">{built.warning}</div> : null}

            {mode === "dynamic" ? (
              <button className="btn" style={{ marginTop: 8 }} disabled={busy || !!built.warning} onClick={saveDynamic}>
                {busy ? "Menyimpan…" : "Simpan QR dinamis"}
              </button>
            ) : null}
          </div>

          <div className="card">
            <h2>2. Desain</h2>
            <div className="grid2">
              <label>
                Warna QR
                <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} />
              </label>
              <label>
                Warna latar
                <input type="color" value={bg} disabled={transparent} onChange={(e) => setBg(e.target.value)} />
              </label>
              <label>
                Koreksi kesalahan (ECC)
                <select value={ecc} onChange={(e) => setEcc(e.target.value as EccLevel)}>
                  <option value="L">L — 7%</option>
                  <option value="M">M — 15% (standar)</option>
                  <option value="Q">Q — 25%</option>
                  <option value="H">H — 30% (untuk logo)</option>
                </select>
              </label>
              <label>
                Quiet zone: {margin} modul
                <input type="range" min={1} max={8} value={margin} onChange={(e) => setMargin(Number(e.target.value))} />
              </label>
            </div>
            <div className="row">
              <label className="row" style={{ margin: 0 }}>
                <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} />
                Latar transparan
              </label>
              <label className="btn ghost small" style={{ margin: 0 }}>
                Unggah logo
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onLogo} hidden />
              </label>
              {logo ? (
                <button className="btn ghost small" onClick={() => setLogo(null)}>Hapus logo</button>
              ) : null}
            </div>
            <p className="muted">
              Kontras {contrast.ratio.toFixed(2)}:1{" "}
              {contrast.inverted ? "(terbalik!)" : contrast.ratio >= 4.5 ? "✓ aman" : "⚠ rendah"}
            </p>
            {contrast.ratio < 4.5 || contrast.inverted ? (
              <div className="notice warn">
                {contrast.inverted
                  ? "Warna QR lebih terang dari latar. Banyak pemindai gagal membaca QR terbalik."
                  : "Kontras di bawah 4.5:1. Pilih warna yang lebih gelap agar mudah dipindai."}
              </div>
            ) : null}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <h2>Pratinjau</h2>
            <div className="preview">
              {!encoded.data && !encoded.error ? <span className="muted">{placeholder}</span> : null}
              {/* Wadah canvas: isinya diatur manual oleh useEffect, jangan taruh elemen React di dalamnya. */}
              <div ref={previewRef} style={{ width: "100%" }} hidden={!encoded.data} />
            </div>
            {encoded.error ? <div className="notice err">{encoded.error}</div> : null}
            {encoded.data ? (
              <p className="muted">
                Versi {encoded.data.version} • {encoded.data.size}×{encoded.data.size} modul • ECC-{ecc}
                {logo ? " • logo ditambahkan (PDF tanpa logo)" : ""}
              </p>
            ) : null}
            {target ? <code>{target}</code> : null}
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn small" disabled={!encoded.data} onClick={exportPng}>PNG</button>
              <button className="btn small" disabled={!encoded.data} onClick={exportSvg}>SVG</button>
              <button className="btn small" disabled={!encoded.data} onClick={exportPdf}>PDF</button>
            </div>
            {saved ? (
              <p className="muted">
                Tautan dinamis: <a href={saved.redirectUrl}>{saved.redirectUrl}</a>
              </p>
            ) : null}
            {notice ? <div className={`notice ${notice.kind}`}>{notice.text}</div> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldInput({ spec, value, onChange }: { spec: FieldSpec; value: string; onChange: (v: string) => void }) {
  if (spec.kind === "textarea") {
    return (
      <label>
        {spec.label}
        <textarea value={value} placeholder={spec.placeholder} onChange={(e) => onChange(e.target.value)} />
      </label>
    );
  }
  if (spec.kind === "select") {
    return (
      <label>
        {spec.label}
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {spec.options?.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <label>
      {spec.label}
      <input type={spec.kind ?? "text"} value={value} placeholder={spec.placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
