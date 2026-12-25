// Helper murni (tanpa modul Node) agar bisa dipakai di server maupun browser.

export type UrlCheck = { ok: true; url: string } | { ok: false; reason: string };

const SCHEME = /^([a-z][a-z0-9+.-]*):/i;

export function validateSafeUrl(raw: string): UrlCheck {
  const input = raw.trim();
  if (!input) return { ok: false, reason: "Alamat URL tidak boleh kosong." };
  if (input.length > 2048) return { ok: false, reason: "URL terlalu panjang (maksimal 2048 karakter)." };

  const scheme = SCHEME.exec(input);
  if (scheme && !/^https?$/i.test(scheme[1])) {
    return { ok: false, reason: "Hanya http:// dan https:// yang diizinkan." };
  }

  const candidate = scheme ? input : `https://${input}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, reason: "Format URL tidak valid." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, reason: "Hanya http:// dan https:// yang diizinkan." };
  }
  if (!url.hostname.includes(".")) {
    return { ok: false, reason: "Masukkan nama domain yang valid, contoh: contoh.com." };
  }
  return { ok: true, url: url.toString() };
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

// Escape untuk vCard dan iCalendar (RFC 5545 / RFC 6350).
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

// Escape untuk payload WIFI:T:...;S:...;P:...;;
export function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}
