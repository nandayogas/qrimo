import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Header } from "@/components/Header";

export const metadata: Metadata = {
  title: "QRimo — Generator & QR Dinamis",
  description: "Buat QR code statis yang bisa dipindai, atau QR dinamis yang tujuannya bisa diubah kapan saja.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        {/* Pasang tema sebelum halaman digambar supaya tidak berkedip. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `var t;try{t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")`,
          }}
        />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" />
      </head>
      <body>
        <Header />
        <main className="container">{children}</main>
        <footer className="footer">
          <div className="container">
            <p>© 2026 QRimo. Dibuat untuk bisnis di Indonesia.</p>
            <nav>
              <Link href="/legal/tentang">Tentang</Link>
              <Link href="/legal/bantuan">Bantuan</Link>
              <Link href="/legal/privasi">Privasi</Link>
              <Link href="/legal/syarat">Syarat</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
