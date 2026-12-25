import { notFound } from "next/navigation";

const PAGES: Record<string, { title: string; body: string[] }> = {
  tentang: {
    title: "Tentang QRimo",
    body: [
      "QRimo adalah layanan pembuat QR code untuk bisnis, restoran, penjual online, agensi, dan developer.",
      "Kami mengutamakan QR yang benar-benar bisa dipindai, harga yang jelas, dan statistik yang berasal dari data nyata.",
    ],
  },
  bantuan: {
    title: "Pusat bantuan",
    body: [
      "QR statis: cocok untuk WiFi, kartu nama, atau catatan pribadi. Isinya tertanam langsung dan tidak bisa diubah setelah dicetak.",
      "QR dinamis: cocok untuk menu, kampanye, atau tautan yang mungkin berubah. QR mengarah ke tautan QRimo yang meneruskan ke tujuan Anda.",
      "Tips agar mudah dipindai: jaga kontras minimal 4.5:1, pastikan warna QR lebih gelap dari latar, sisakan quiet zone (margin), dan gunakan ECC H jika menambahkan logo.",
    ],
  },
  privasi: {
    title: "Kebijakan privasi",
    body: [
      "Catatan: ini teks template. Tinjau dengan penasihat hukum sebelum dipublikasikan.",
      "QR statis dibuat sepenuhnya di browser dan tidak dikirim ke server.",
      "Untuk QR dinamis, kami mencatat waktu pindai, jenis perangkat, browser, sistem operasi, referrer (dipotong 200 karakter), dan negara bila disediakan CDN tepercaya.",
      "Alamat IP dan user-agent tidak disimpan mentah. Kami menyimpan hash harian yang dibentuk dengan garam rahasia.",
      "Data akun mencakup nama, email, dan hash kata sandi (scrypt). Kata sandi tidak pernah disimpan dalam bentuk asli.",
    ],
  },
  syarat: {
    title: "Syarat layanan",
    body: [
      "Dilarang menggunakan QRimo untuk phishing, distribusi malware, atau tujuan ilegal lainnya.",
      "Kami dapat menjeda atau menghapus QR yang melanggar ketentuan ini.",
      "Catatan: ini teks template. Tinjau dengan penasihat hukum sebelum dipublikasikan.",
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(PAGES).map((slug) => ({ slug }));
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = PAGES[slug];
  if (!page) notFound();
  return (
    <article className="card stack" style={{ maxWidth: 760, margin: "24px auto" }}>
      <h1>{page.title}</h1>
      {page.body.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </article>
  );
}
