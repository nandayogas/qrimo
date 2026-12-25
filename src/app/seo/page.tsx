import Link from "next/link";

const USE_CASES = [
  { slug: "qr-code-generator", type: "url", title: "Generator QR code gratis", desc: "Buat QR statis PNG, SVG, dan PDF vektor tanpa daftar." },
  { slug: "qr-code-whatsapp", type: "whatsapp", title: "QR code WhatsApp", desc: "Ubah nomor bisnis dan pesan pembuka menjadi QR wa.me untuk kemasan dan kasir." },
  { slug: "qr-code-wifi", type: "wifi", title: "QR code WiFi kafe & kantor", desc: "Tamu bisa bergabung ke jaringan tanpa mengetik kata sandi panjang." },
  { slug: "qr-code-instagram", type: "instagram", title: "QR code profil Instagram", desc: "Arahkan pengunjung toko dan acara langsung ke profil Instagram Anda." },
  { slug: "qr-code-google-maps", type: "maps", title: "QR code lokasi Google Maps", desc: "Bagikan koordinat atau nama tempat di undangan, brosur, atau toko." },
  { slug: "qr-code-menu-restoran", type: "pdf", title: "QR code menu restoran digital", desc: "Gabungkan QR dinamis dengan menu PDF. Harga berubah tanpa cetak ulang." },
  { slug: "qr-code-pdf", type: "pdf", title: "QR code dokumen PDF", desc: "Tautkan katalog dan brosur ke QR vektor yang siap cetak A4." },
  { slug: "qr-code-contact", type: "phone", title: "QR code kontak & telepon", desc: "Nomor telepon sekali ketuk untuk kartu nama, stiker, dan papan informasi." },
  { slug: "qr-code-vcard", type: "vcard", title: "QR code kartu nama digital", desc: "vCard 3.0 yang dikenali aplikasi kontak iOS dan Android." },
  { slug: "qr-code-event", type: "calendar", title: "QR code acara & kalender (.ics)", desc: "Peserta bisa langsung menambahkan acara ke kalender ponsel mereka." },
];

export default function SeoPage() {
  return (
    <div className="stack">
      <div>
        <h1>Solusi QR untuk bisnis</h1>
        <p className="muted">Pilih skenario, lalu buka generator dengan jenis QR yang sudah dipilih.</p>
      </div>
      <div className="grid-auto">
        {USE_CASES.map((u) => (
          <Link key={u.slug} href={`/generate?type=${u.type}`} className="card" style={{ color: "var(--text)" }}>
            <strong>{u.title}</strong>
            <p className="muted" style={{ fontSize: 13 }}>{u.desc}</p>
            <span style={{ color: "var(--brand)", fontSize: 13 }}>Buka generator →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
