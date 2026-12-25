import { NextResponse } from "next/server";
import { env } from "./env";

export function jsonOk<T extends object>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function jsonError(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

// Hanya menerima JSON. Form lintas situs tidak bisa mengirim application/json tanpa preflight.
export async function readJson(req: Request): Promise<unknown> {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return undefined;
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

// Perlindungan CSRF tambahan: jika browser mengirim header Origin, harus sama dengan APP_URL.
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return origin === new URL(env.appUrl).origin;
  } catch {
    return false;
  }
}

// Header X-Forwarded-For hanya dipercaya jika TRUST_PROXY=1.
// Diambil entri paling kanan, yaitu yang ditambahkan proxy tepercaya terdekat.
export function clientIp(req: Request): string {
  if (!env.trustProxy) return "unknown";
  const xff = req.headers.get("x-forwarded-for");
  const last = xff?.split(",").map((s) => s.trim()).filter(Boolean).pop();
  return last ?? req.headers.get("x-real-ip")?.trim() ?? "unknown";
}

export function edgeCountry(req: Request): string | null {
  if (!env.trustProxy) return null;
  const code = req.headers.get("x-vercel-ip-country") ?? req.headers.get("cf-ipcountry");
  return code && /^[A-Z]{2}$/.test(code) ? code : null;
}

export function parseUa(ua: string) {
  const device = /tablet|ipad/i.test(ua) ? "Tablet" : /mobile|iphone|android/i.test(ua) ? "Mobile" : "Desktop";
  const browser = /edg\//i.test(ua)
    ? "Edge"
    : /chrome|crios/i.test(ua)
      ? "Chrome"
      : /firefox|fxios/i.test(ua)
        ? "Firefox"
        : /safari/i.test(ua)
          ? "Safari"
          : "Lainnya";
  const os = /android/i.test(ua)
    ? "Android"
    : /iphone|ipad|ios/i.test(ua)
      ? "iOS"
      : /windows/i.test(ua)
        ? "Windows"
        : /mac os|macintosh/i.test(ua)
          ? "macOS"
          : /linux/i.test(ua)
            ? "Linux"
            : "Lainnya";
  return { device, browser, os };
}
