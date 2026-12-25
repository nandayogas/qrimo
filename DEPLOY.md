# QRimo: Panduan Deploy

Stack: Next.js 15 (App Router) + React 19 + TypeScript, Prisma 6, PostgreSQL 16, Midtrans Snap untuk pembayaran.

## Status verifikasi

Sudah diuji (runtime, dengan tsx):
- Hashing password scrypt dan verifikasi (termasuk salt unik per hash)
- Generator token acak dan SHA-256
- Validasi URL (menolak `javascript:`, `data:`, `file:`, dan teks biasa)
- Escaping untuk vCard, ICS, dan Wi-Fi
- Format harga IDR
- Encoder QR (HELLO WORLD menghasilkan versi 1, 21 modul; teks panjang menghasilkan simbol lebih besar)

Belum diuji, karena registry npm tidak dapat dijangkau dari lingkungan pembuatan:
- `npm install`, `prisma generate`, `tsc --noEmit`, `next build`
- `docker compose build` dan `up`
- Alur API end-to-end (register, login, buat QR, checkout Midtrans, webhook)

Jalankan langkah verifikasi di bawah sebelum rilis.

## Prasyarat

- Docker dan Docker Compose
- Domain dengan HTTPS (Caddy, Nginx, atau Traefik sebagai reverse proxy)
- Akun Midtrans (sandbox untuk uji, production untuk rilis)

## 1. Siapkan environment

```bash
cp .env.example .env
```

Isi nilai berikut di `.env`:

| Variabel | Keterangan |
|---|---|
| `APP_URL` | URL publik, misalnya `https://qrimo.example.com` (wajib https di production) |
| `POSTGRES_PASSWORD` | Password database yang kuat (wajib, tidak ada default) |
| `ANALYTICS_SALT` | Wajib. Buat dengan `openssl rand -base64 32`. Jangan diganti setelah ada data scan |
| `TRUST_PROXY` | Isi `1` jika aplikasi berada di belakang reverse proxy |
| `MIDTRANS_SERVER_KEY` | Server key dari dashboard Midtrans |
| `MIDTRANS_IS_PRODUCTION` | `false` untuk sandbox, `true` untuk production |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Akun admin awal (password minimal 12 karakter). Hapus `ADMIN_PASSWORD` dari `.env` setelah admin pertama dibuat |
| `CONTACT_EMAIL` | Email kontak yang tampil di halaman bantuan |

## 2. Jalankan

```bash
docker compose up -d --build
```

Saat container start, perintah berikut dijalankan berurutan: `prisma db push`, `prisma db seed` (membuat paket dan admin awal), lalu `next start`. Aplikasi hanya terbuka di `127.0.0.1:3000`. Port database tidak dipublikasikan.

## 3. Reverse proxy dengan HTTPS

Contoh Caddyfile:

```
qrimo.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

Pastikan proxy meneruskan header `X-Forwarded-For`. Caddy melakukannya secara default.

## 4. Konfigurasi Midtrans

Di dashboard Midtrans, atur Payment Notification URL ke:

```
https://qrimo.example.com/api/webhooks/midtrans
```

Webhook memverifikasi signature SHA-512, lalu mengambil ulang status transaksi dari API Midtrans sebelum mengaktifkan paket. Nilai yang dikirim webhook tidak dipercaya begitu saja.

## 5. Migrasi database

Rilis ini memakai `prisma db push`, bukan migrasi. Untuk produksi jangka panjang:

```bash
npx prisma migrate dev --name init   # di mesin lokal, menghasilkan folder prisma/migrations
```

Setelah itu ganti perintah di Dockerfile dari `db push` ke `prisma migrate deploy`.

## Catatan keamanan dan hukum

- Halaman `/legal/privasi` dan `/legal/syarat` adalah template. Tinjau bersama penasihat hukum sebelum dipakai untuk publik.
- Rate limit disimpan di PostgreSQL. Tidak ada Redis.
- Tidak ada kredensial bawaan. Admin hanya dibuat dari environment saat seed.
- Kebijakan retensi data scan (`QrScanEvent`) belum diatur. Tambahkan job pembersihan sesuai kebutuhan.
