// Definisi tipe QR dan field formulirnya. Dipakai server (validasi) dan client (form).

export type FieldSpec = {
  key: string;
  label: string;
  placeholder?: string;
  kind?: "text" | "textarea" | "select" | "email" | "tel" | "password" | "date" | "datetime-local";
  options?: { value: string; label: string }[];
  default?: string;
};

export type QrTypeDef = {
  id: string;
  label: string;
  description: string;
  dynamic: boolean;
  fields: FieldSpec[];
};

const YES_NO = [
  { value: "false", label: "Tidak" },
  { value: "true", label: "Ya" },
];

export const QR_TYPES: QrTypeDef[] = [
  {
    id: "url", label: "URL", dynamic: true, description: "Tautan situs",
    fields: [{ key: "url", label: "Alamat website", placeholder: "https://contoh.com" }],
  },
  {
    id: "whatsapp", label: "WhatsApp", dynamic: true, description: "Chat wa.me otomatis",
    fields: [
      { key: "waPhone", label: "Nomor WhatsApp (dengan kode negara)", placeholder: "6281234567890", kind: "tel" },
      { key: "waMsg", label: "Pesan awal (opsional)", kind: "textarea", placeholder: "Halo, saya tertarik..." },
    ],
  },
  {
    id: "wifi", label: "WiFi", dynamic: false, description: "Koneksi WPA/WEP cepat",
    fields: [
      { key: "wifiSsid", label: "Nama jaringan (SSID)" },
      {
        key: "wifiEnc", label: "Enkripsi", kind: "select", default: "WPA",
        options: [
          { value: "WPA", label: "WPA/WPA2/WPA3" },
          { value: "WEP", label: "WEP" },
          { value: "nopass", label: "Tanpa sandi" },
        ],
      },
      { key: "wifiPass", label: "Kata sandi", kind: "password" },
      { key: "wifiHidden", label: "Jaringan tersembunyi", kind: "select", default: "false", options: YES_NO },
    ],
  },
  {
    id: "text", label: "Teks", dynamic: false, description: "Catatan atau kode serial",
    fields: [{ key: "text", label: "Isi teks (UTF-8)", kind: "textarea" }],
  },
  {
    id: "email", label: "Email", dynamic: false, description: "Email dengan subjek dan isi",
    fields: [
      { key: "emailTo", label: "Alamat email tujuan", kind: "email" },
      { key: "emailSub", label: "Subjek" },
      { key: "emailBody", label: "Isi", kind: "textarea" },
    ],
  },
  {
    id: "phone", label: "Telepon", dynamic: false, description: "Panggilan sekali pindai",
    fields: [{ key: "phone", label: "Nomor telepon", kind: "tel", placeholder: "+6281234567890" }],
  },
  {
    id: "sms", label: "SMS", dynamic: false, description: "Pesan dengan isi awal",
    fields: [
      { key: "smsPhone", label: "Nomor telepon", kind: "tel", placeholder: "+6281234567890" },
      { key: "smsMsg", label: "Isi pesan", kind: "textarea" },
    ],
  },
  {
    id: "vcard", label: "vCard", dynamic: false, description: "Kartu kontak digital v3.0",
    fields: [
      { key: "vcName", label: "Nama lengkap" },
      { key: "vcOrg", label: "Organisasi" },
      { key: "vcTitle", label: "Jabatan" },
      { key: "vcPhone", label: "Telepon", kind: "tel" },
      { key: "vcEmail", label: "Email", kind: "email" },
      { key: "vcUrl", label: "Website" },
    ],
  },
  {
    id: "maps", label: "Google Maps", dynamic: true, description: "Koordinat atau nama tempat",
    fields: [{ key: "mapsQuery", label: "Koordinat (-6.2, 106.8) atau nama tempat" }],
  },
  {
    id: "instagram", label: "Instagram", dynamic: true, description: "Tautan profil IG",
    fields: [{ key: "igHandle", label: "Username Instagram", placeholder: "nama_akun" }],
  },
  {
    id: "social", label: "Media Sosial", dynamic: true, description: "TikTok, X, LinkedIn, YouTube",
    fields: [
      {
        key: "socialPlat", label: "Platform", kind: "select", default: "TikTok",
        options: [
          { value: "TikTok", label: "TikTok" },
          { value: "X", label: "X" },
          { value: "LinkedIn", label: "LinkedIn" },
          { value: "YouTube", label: "YouTube" },
        ],
      },
      { key: "socialHandle", label: "Username" },
    ],
  },
  {
    id: "pdf", label: "PDF / Dokumen", dynamic: true, description: "Menu, katalog, brosur",
    fields: [{ key: "pdfUrl", label: "Tautan PDF (https)", placeholder: "https://contoh.com/menu.pdf" }],
  },
  {
    id: "event", label: "Info Acara", dynamic: false, description: "Ringkasan acara",
    fields: [
      { key: "evTitle", label: "Nama acara" },
      { key: "evDate", label: "Tanggal", kind: "date" },
      { key: "evVenue", label: "Lokasi" },
      { key: "evUrl", label: "Tautan pendaftaran" },
      { key: "evNotes", label: "Catatan", kind: "textarea" },
    ],
  },
  {
    id: "calendar", label: "Kalender (.ics)", dynamic: false, description: "Simpan ke kalender",
    fields: [
      { key: "evTitle", label: "Nama acara" },
      { key: "calStart", label: "Mulai", kind: "datetime-local" },
      { key: "calEnd", label: "Selesai", kind: "datetime-local" },
      { key: "evVenue", label: "Lokasi" },
      { key: "evNotes", label: "Catatan", kind: "textarea" },
    ],
  },
];

export function getQrType(id: string): QrTypeDef | undefined {
  return QR_TYPES.find((t) => t.id === id);
}

export function isDynamicType(id: string): boolean {
  return getQrType(id)?.dynamic === true;
}
