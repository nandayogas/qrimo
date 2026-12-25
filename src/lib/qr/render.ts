// Render di browser: canvas (pratinjau/PNG), SVG, dan PDF vektor.
import type { QrData } from "./encoder";
import { hexToRgb } from "./color";

export type Look = { fg: string; bg: string; transparent: boolean; margin: number };
export type Logo = { src: string; scale: number };

export function buildSvg(data: QrData, look: Look, logo?: Logo): string {
  const total = data.size + look.margin * 2;
  let d = "";
  data.modules.forEach((row, r) => {
    row.forEach((on, c) => {
      if (on) d += `M${c + look.margin},${r + look.margin}h1v1h-1z`;
    });
  });
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="1024" height="1024" shape-rendering="crispEdges">`,
  ];
  if (!look.transparent) parts.push(`<rect width="${total}" height="${total}" fill="${look.bg}"/>`);
  parts.push(`<path d="${d}" fill="${look.fg}"/>`);
  if (logo) {
    const px = Math.max(2, data.size * Math.min(0.24, logo.scale));
    const pad = px * 0.14;
    const pos = (total - px) / 2;
    const plate = look.transparent ? "#FFFFFF" : look.bg;
    parts.push(
      `<rect x="${pos - pad}" y="${pos - pad}" width="${px + pad * 2}" height="${px + pad * 2}" rx="${pad * 1.5}" fill="${plate}"/>`,
    );
    parts.push(
      `<image href="${logo.src}" x="${pos}" y="${pos}" width="${px}" height="${px}" preserveAspectRatio="xMidYMid meet"/>`,
    );
  }
  parts.push("</svg>");
  return parts.join("\n");
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Logo gagal dimuat."));
    img.src = src;
  });
}

export async function paintCanvas(data: QrData, look: Look, pixels: number, logo?: Logo): Promise<HTMLCanvasElement> {
  const total = data.size + look.margin * 2;
  const scale = Math.max(1, Math.floor(pixels / total));
  const canvas = document.createElement("canvas");
  canvas.width = total * scale;
  canvas.height = total * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung di browser ini.");

  if (!look.transparent) {
    ctx.fillStyle = look.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.fillStyle = look.fg;
  data.modules.forEach((row, r) => {
    row.forEach((on, c) => {
      if (on) ctx.fillRect((c + look.margin) * scale, (r + look.margin) * scale, scale, scale);
    });
  });

  if (logo) {
    const img = await loadImage(logo.src);
    const px = Math.floor(data.size * scale * Math.min(0.24, logo.scale));
    const pad = Math.floor(px * 0.14);
    const pos = (canvas.width - px) / 2;
    ctx.fillStyle = look.transparent ? "#FFFFFF" : look.bg;
    ctx.fillRect(pos - pad, pos - pad, px + pad * 2, px + pad * 2);
    ctx.drawImage(img, pos, pos, px, px);
  }
  return canvas;
}

// PDF 1.4 vektor, A4 portrait. Teks dibatasi ASCII agar offset xref akurat.
export function buildPdf(data: QrData, look: Look, label: string): Blob {
  const pageW = 595.28;
  const pageH = 841.89;
  const box = 360;
  const total = data.size + look.margin * 2;
  const mod = box / total;
  const startX = (pageW - box) / 2;
  const startY = (pageH - box) / 2 + 20;
  const f = (n: number) => n.toFixed(2);
  const rgb = (hex: string) => hexToRgb(hex).map((v) => (v / 255).toFixed(3)).join(" ");

  const ops: string[] = [];
  if (!look.transparent) ops.push(`${rgb(look.bg)} rg`, `${f(startX)} ${f(startY)} ${f(box)} ${f(box)} re f`);
  ops.push(`${rgb(look.fg)} rg`);
  data.modules.forEach((row, r) => {
    row.forEach((on, c) => {
      if (!on) return;
      const x = startX + (c + look.margin) * mod;
      const y = startY + (total - 1 - (r + look.margin)) * mod;
      ops.push(`${f(x)} ${f(y)} ${f(mod + 0.08)} ${f(mod + 0.08)} re f`);
    });
  });
  const text = label.replace(/[^\x20-\x7E]/g, "").replace(/[()\\]/g, "\\$&").slice(0, 60) || "QRimo";
  ops.push("0.06 0.09 0.16 rg", `BT /F1 16 Tf ${f(startX)} ${f(startY - 28)} Td (${text}) Tj ET`);
  ops.push(
    "0.45 0.50 0.58 rg",
    `BT /F1 9 Tf ${f(startX)} ${f(startY - 48)} Td (Dibuat dengan QRimo - ISO/IEC 18004 V${data.version} ECC-${data.ecLevel}) Tj ET`,
  );

  const stream = ops.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) pdf += `${String(o).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

export function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
