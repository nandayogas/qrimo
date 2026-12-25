import { env } from "./env";

const snapBase = () =>
  env.midtransProduction ? "https://app.midtrans.com/snap/v1" : "https://app.sandbox.midtrans.com/snap/v1";
const apiBase = () =>
  env.midtransProduction ? "https://api.midtrans.com/v2" : "https://api.sandbox.midtrans.com/v2";

function authHeader(): string {
  if (!env.midtransServerKey) throw new Error("MIDTRANS_SERVER_KEY belum diisi");
  return `Basic ${Buffer.from(`${env.midtransServerKey}:`).toString("base64")}`;
}

export type SnapInput = {
  orderId: string;
  amount: number;
  itemName: string;
  customerName: string;
  customerEmail: string;
};

export async function createSnapTransaction(input: SnapInput): Promise<{ token: string; redirect_url: string }> {
  const res = await fetch(`${snapBase()}/transactions`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", authorization: authHeader() },
    body: JSON.stringify({
      transaction_details: { order_id: input.orderId, gross_amount: input.amount },
      item_details: [{ id: input.orderId, price: input.amount, quantity: 1, name: input.itemName.slice(0, 50) }],
      customer_details: { first_name: input.customerName.slice(0, 80), email: input.customerEmail },
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Midtrans Snap merespons ${res.status}`);
  return (await res.json()) as { token: string; redirect_url: string };
}

export type TxStatus = {
  transaction_id: string;
  transaction_status: string;
  fraud_status?: string;
  gross_amount: string;
  status_code: string;
};

export async function fetchTransactionStatus(orderId: string): Promise<TxStatus> {
  const res = await fetch(`${apiBase()}/${encodeURIComponent(orderId)}/status`, {
    headers: { accept: "application/json", authorization: authHeader() },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Midtrans status merespons ${res.status}`);
  return (await res.json()) as TxStatus;
}

export type PaymentState = "SUCCESS" | "PENDING" | "FAILED" | "EXPIRED" | "CANCELLED";

export function mapMidtransStatus(txStatus: string, fraud?: string): PaymentState {
  switch (txStatus) {
    case "settlement":
      return "SUCCESS";
    case "capture":
      // Kartu kredit: hanya sukses jika fraud_status = accept.
      if (fraud === "accept") return "SUCCESS";
      if (fraud === "challenge" || !fraud) return "PENDING";
      return "FAILED";
    case "pending":
      return "PENDING";
    case "deny":
    case "failure":
      return "FAILED";
    case "expire":
      return "EXPIRED";
    case "cancel":
      return "CANCELLED";
    default:
      return "PENDING";
  }
}
