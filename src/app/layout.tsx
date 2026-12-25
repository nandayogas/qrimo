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
    <html lang="id">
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
