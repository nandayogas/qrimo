import Link from "next/link";
import { QR_TYPES } from "@/lib/qr/types";

const FAQ: [string, string][] = [
  [
    "Apakah QR code yang dibuat bisa dipindai?",
    "Ya. Encoder ISO/IEC 18004 berjalan di browser dan mendukung koreksi kesalahan Reed-Solomon (L/M/Q/H), mode byte UTF-8, serta pemilihan mask terbaik dari 8 pola.",
  ],
  [
    "Apakah QR statis perlu akun?",
    "Tidak. QR statis dibuat dan diunduh sepenuhnya di browser Anda. Isinya tidak dikirim ke server kami.",
  ],
  [
    "Bagaimana QR dinamis bekerja?",
    "QR dinamis mengarah ke tautan /r/kode milik QRimo, yang meneruskan pengunjung (302) ke tujuan Anda. Tujuan bisa diubah kapan saja tanpa mencetak ulang.",
  ],
  [
    "Dari mana angka statistik berasal?",
    "Hanya dari pemindaian nyata yang dicatat server. Hasil uji dari fitur Uji Pindai ditandai terpisah sebagai simulasi.",
  ],
];

export default function HomePage() {
  return (
    <div className="stack" style={{ marginTop: 24 }}>
      <section className="card stack">
        <span className="pill active" style={{ alignSelf: "flex-start" }}>ISO/IEC 18004 • Statis gratis selamanya</span>
        <h1 style={{ fontSize: 36, lineHeight: 1.15 }}>Buat QR code yang bisa dipindai, lalu kelola tujuannya dari satu tempat.</h1>
        <p className="muted" style={{ fontSize: 16 }}>
          QR statis dibuat langsung di browser tanpa daftar. QR dinamis memberi Anda tautan yang bisa diubah dan dipantau.
        </p>
        <div className="row">
          <Link className="btn" href="/generate">Buka generator QR</Link>
          <Link className="btn ghost" href="/pricing">Lihat harga</Link>
        </div>
      </section>

      <section className="stack">
        <h2>14 jenis QR</h2>
        <div className="grid-auto">
          {QR_TYPES.map((t) => (
            <Link key={t.id} href={`/generate?type=${t.id}`} className="card" style={{ color: "var(--text)" }}>
              <strong>{t.label}</strong>
              <div className="muted" style={{ fontSize: 13 }}>{t.description}</div>
              {t.dynamic ? <span className="pill active" style={{ marginTop: 8, display: "inline-block" }}>Bisa dinamis</span> : null}
            </Link>
          ))}
        </div>
      </section>

      <section className="grid2">
        <div className="card">
          <h2>Statis vs dinamis</h2>
          <ul className="muted">
            <li>Statis: isi QR tertanam langsung. Tidak bisa diubah setelah dicetak.</li>
            <li>Dinamis: QR menuju /r/kode. Tujuan bisa diubah dan scan tercatat.</li>
          </ul>
        </div>
        <div className="card">
          <h2>Catatan transparansi</h2>
          <p className="muted">
            Kami tidak menampilkan testimoni, jumlah pelanggan, atau klaim SLA yang tidak bisa dibuktikan. Semua angka di dashboard berasal dari data Anda sendiri.
          </p>
        </div>
      </section>

      <section className="stack">
        <h2>Pertanyaan umum</h2>
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p className="muted">{a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
