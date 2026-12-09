// Razorpay API helpers + the single place where a payment is turned into a paid order.
import { hmacHex } from "./util.ts";
export { hmacHex };

const KEY_ID = Deno.env.get("RAZORPAY_KEY_ID")!;
const KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET")!;
export const keyId = KEY_ID;

export async function rz(path: string, init: { method?: string; body?: unknown } = {}) {
  const res = await fetch("https://api.razorpay.com/v1" + path, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json", Authorization: "Basic " + btoa(`${KEY_ID}:${KEY_SECRET}`) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await res.text();
  let data: any = {};
  try { data = JSON.parse(text); } catch { /* non-JSON error body */ }
  if (!res.ok) console.error("Razorpay", path, res.status, text);
  return { ok: res.ok, status: res.status, data };
}

// Never trust "the browser said it paid": ask Razorpay. Also captures payments left "authorized"
// (accounts with manual capture) and checks the payment really belongs to this order and amount.
export async function ensureCaptured(paymentId: string, razorpayOrderId: string, amountPaise: number) {
  const p = await rz(`/payments/${paymentId}`);
  if (!p.ok) return { ok: false, reason: "lookup_failed" };
  let pay = p.data;
  if (pay.order_id !== razorpayOrderId || pay.amount !== amountPaise || pay.currency !== "INR") return { ok: false, reason: "mismatch" };
  if (pay.status === "authorized") {
    const c = await rz(`/payments/${paymentId}/capture`, { method: "POST", body: { amount: pay.amount, currency: "INR" } });
    if (!c.ok) return { ok: false, reason: "capture_failed" };
    pay = c.data;
  }
  if (pay.status !== "captured") return { ok: false, reason: "not_captured:" + pay.status };
  return { ok: true, reason: "" };
}

async function issue(sb: any, order_id: string, payment_id: string, kind: string, detail = "") {
  await sb.from("payment_issues").insert({ order_id, payment_id, kind, detail: detail.slice(0, 500) });
}

async function refundPayment(sb: any, order: any, paymentId: string, kind: string) {
  const r = await rz(`/payments/${paymentId}/refund`, { method: "POST", body: { speed: "normal", notes: { order_id: order.id, reason: kind } } });
  // A payment that is already refunded errors out harmlessly; anything else needs a person.
  if (!r.ok && !/refund/i.test(JSON.stringify(r.data))) await issue(sb, order.id, paymentId, kind + "_refund_failed", JSON.stringify(r.data));
  else await issue(sb, order.id, paymentId, kind, r.ok ? "auto-refunded" : "refund already exists");
  return r.ok;
}

/** Turns a Razorpay payment into a paid order exactly once. Returns the order's resulting status:
 *  'paid' | 'refunded' (sold out after payment, refunded) | 'created' (could not finish, see payment_issues) | error code */
export async function settlePayment(sb: any, order: any, paymentId: string): Promise<string> {
  const chk = await ensureCaptured(paymentId, order.razorpay_order_id, order.amount * 100);
  if (!chk.ok) {
    if (chk.reason === "mismatch") await issue(sb, order.id, paymentId, "mismatch", "payment does not match order/amount");
    return chk.reason;
  }
  const { data: r } = await sb.rpc("mark_order_paid", { p_order_id: order.id, p_payment_id: paymentId });
  if (r === "paid") return "paid";

  if (r === "oos") {
    // Paid, but the piece sold out in the meantime (hold expired). Refund automatically.
    const ok = await refundPayment(sb, order, paymentId, "sold_out");
    if (ok) { await sb.from("orders").update({ status: "refunded" }).eq("id", order.id); return "refunded"; }
    return "created";
  }

  // 'already' | 'refunded' | 'missing': if a DIFFERENT payment id is on the order, this one is a duplicate -> refund it.
  const { data: cur } = await sb.from("orders").select("status, razorpay_payment_id").eq("id", order.id).maybeSingle();
  if (cur?.razorpay_payment_id && cur.razorpay_payment_id !== paymentId) await refundPayment(sb, order, paymentId, "duplicate_payment");
  return cur?.status ?? "missing";
}

/** Asks Razorpay what actually happened to an unpaid order and settles any captured/authorized payment. */
export async function reconcile(sb: any, order: any): Promise<string> {
  if (order.status !== "created" || !order.razorpay_order_id) return order.status;
  const r = await rz(`/orders/${order.razorpay_order_id}/payments`);
  if (r.ok) {
    const live = (r.data.items ?? []).filter((p: any) => p.status === "captured" || p.status === "authorized");
    for (const p of live) await settlePayment(sb, order, p.id);
  }
  const { data: fresh } = await sb.from("orders").select("status").eq("id", order.id).maybeSingle();
  return fresh?.status ?? order.status;
}
