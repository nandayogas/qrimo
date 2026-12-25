import { escapeText, escapeWifi, validateSafeUrl } from "@/lib/safe";

export type QrFields = Record<string, string>;
export type PayloadResult = { payload: string; warning: string | null };

const ok = (payload: string): PayloadResult => ({ payload, warning: null });
const bad = (payload: string, warning: string): PayloadResult => ({ payload, warning });

const digits = (s: string) => s.replace(/\D/g, "");
const phoneChars = (s: string) => s.replace(/[^\d+]/g, "");
const handleOf = (s: string) => s.trim().replace(/^@/, "");

// Ubah "YYYY-MM-DDTHH:MM" menjadi "YYYYMMDDTHHMM00" (format iCalendar).
function icsDate(value: string | undefined): string | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  return m ? `${m[1]}${m[2]}${m[3]}T${m[4]}${m[5]}00` : null;
}

export function buildPayload(type: string, f: QrFields): PayloadResult {
  switch (type) {
    case "url": {
      const c = validateSafeUrl(f.url ?? "");
      return c.ok ? ok(c.url) : bad(f.url ?? "", c.reason);
    }
    case "pdf": {
      const c = validateSafeUrl(f.pdfUrl ?? "");
      return c.ok ? ok(c.url) : bad(f.pdfUrl ?? "", c.reason);
    }
    case "whatsapp": {
      const n = digits(f.waPhone ?? "");
      const msg = (f.waMsg ?? "").trim();
      const payload = `https://wa.me/${n}${msg ? `?text=${encodeURIComponent(msg)}` : ""}`;
      return n.length < 8
        ? bad(payload, "Masukkan nomor WhatsApp lengkap dengan kode negara, contoh 6281234567890.")
        : ok(payload);
    }
    case "wifi": {
      const ssid = (f.wifiSsid ?? "").trim();
      const enc = f.wifiEnc === "WEP" || f.wifiEnc === "nopass" ? f.wifiEnc : "WPA";
      const pass = enc === "nopass" ? "" : (f.wifiPass ?? "");
      const hidden = f.wifiHidden === "true" ? "true" : "false";
      const payload = `WIFI:T:${enc};S:${escapeWifi(ssid)};P:${escapeWifi(pass)};H:${hidden};;`;
      if (!ssid) return bad(payload, "Nama jaringan wajib diisi.");
      if (enc === "WPA" && pass.length < 8) return bad(payload, "Kata sandi WPA minimal 8 karakter.");
      return ok(payload);
    }
    case "text": {
      const t = f.text ?? "";
      return t.trim() ? ok(t) : bad(t, "Isi teks tidak boleh kosong.");
    }
    case "email": {
      const to = (f.emailTo ?? "").trim();
      const q = [
        f.emailSub ? `subject=${encodeURIComponent(f.emailSub)}` : "",
        f.emailBody ? `body=${encodeURIComponent(f.emailBody)}` : "",
      ].filter(Boolean);
      const payload = `mailto:${to}${q.length ? `?${q.join("&")}` : ""}`;
      return to.includes("@") ? ok(payload) : bad(payload, "Masukkan alamat email tujuan yang valid.");
    }
    case "phone": {
      const n = phoneChars(f.phone ?? "");
      return n ? ok(`tel:${n}`) : bad("", "Nomor telepon wajib diisi.");
    }
    case "sms": {
      const n = phoneChars(f.smsPhone ?? "");
      const payload = `smsto:${n}:${f.smsMsg ?? ""}`;
      return n ? ok(payload) : bad(payload, "Nomor telepon wajib diisi.");
    }
    case "vcard": {
      const name = (f.vcName ?? "").trim();
      const payload = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `N:${escapeText(name)};;;;`,
        `FN:${escapeText(name)}`,
        `ORG:${escapeText(f.vcOrg ?? "")}`,
        `TITLE:${escapeText(f.vcTitle ?? "")}`,
        `TEL:${phoneChars(f.vcPhone ?? "")}`,
        `EMAIL:${escapeText((f.vcEmail ?? "").trim())}`,
        `URL:${escapeText((f.vcUrl ?? "").trim())}`,
        "END:VCARD",
      ].join("\r\n");
      return name ? ok(payload) : bad(payload, "Nama lengkap wajib diisi.");
    }
    case "maps": {
      const q = (f.mapsQuery ?? "").trim();
      const payload = `https://maps.google.com/?q=${encodeURIComponent(q)}`;
      return q ? ok(payload) : bad(payload, "Masukkan koordinat atau nama tempat.");
    }
    case "instagram": {
      const h = handleOf(f.igHandle ?? "");
      const payload = `https://instagram.com/${h}`;
      return /^[A-Za-z0-9._]{1,30}$/.test(h)
        ? ok(payload)
        : bad(payload, "Username Instagram hanya boleh huruf, angka, titik, dan garis bawah.");
    }
    case "social": {
      const h = handleOf(f.socialHandle ?? "");
      const bases: Record<string, string> = {
        TikTok: `https://www.tiktok.com/@${h}`,
        X: `https://x.com/${h}`,
        LinkedIn: `https://www.linkedin.com/in/${h}`,
        YouTube: `https://www.youtube.com/@${h}`,
      };
      const payload = bases[f.socialPlat ?? "TikTok"] ?? "";
      return payload && /^[A-Za-z0-9._]{1,50}$/.test(h) ? ok(payload) : bad(payload, "Username tidak valid.");
    }
    case "event": {
      const payload = [
        f.evTitle ?? "",
        `Tanggal: ${f.evDate ?? ""}`,
        `Lokasi: ${f.evVenue ?? ""}`,
        `Link: ${f.evUrl ?? ""}`,
        f.evNotes ?? "",
      ].join("\n");
      return (f.evTitle ?? "").trim() ? ok(payload) : bad(payload, "Nama acara wajib diisi.");
    }
    case "calendar": {
      const start = icsDate(f.calStart);
      const end = icsDate(f.calEnd);
      const payload = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//QRimo//ID",
        "BEGIN:VEVENT",
        `SUMMARY:${escapeText(f.evTitle ?? "")}`,
        `DTSTART:${start ?? ""}`,
        `DTEND:${end ?? ""}`,
        `LOCATION:${escapeText(f.evVenue ?? "")}`,
        `DESCRIPTION:${escapeText(f.evNotes ?? "")}`,
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n");
      if (!start || !end) return bad(payload, "Waktu mulai dan selesai wajib diisi.");
      return ok(payload);
    }
    default:
      return bad("", "Tipe QR tidak dikenal.");
  }
}
