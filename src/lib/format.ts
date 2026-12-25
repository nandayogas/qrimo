export function formatIdr(amount: number | null): string {
  if (amount === null) return "Hubungi sales";
  if (amount === 0) return "Gratis";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}
