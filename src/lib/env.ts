// Getter dipakai agar build tidak gagal ketika env belum tersedia.
// Variabel wajib dicek saat dipakai, bukan saat modul di-import.

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Environment variable ${name} wajib diisi`);
  return value;
}

export const env = {
  get appUrl(): string {
    return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  },
  get analyticsSalt(): string {
    return required("ANALYTICS_SALT");
  },
  get trustProxy(): boolean {
    return process.env.TRUST_PROXY === "1";
  },
  get midtransServerKey(): string {
    return process.env.MIDTRANS_SERVER_KEY ?? "";
  },
  get midtransProduction(): boolean {
    return process.env.MIDTRANS_IS_PRODUCTION === "true";
  },
  get contactEmail(): string {
    return process.env.CONTACT_EMAIL ?? "hello@example.com";
  },
  get isProd(): boolean {
    return process.env.NODE_ENV === "production";
  },
};
