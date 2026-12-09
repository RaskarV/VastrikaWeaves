// POST { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
// 1) checks Razorpay's signature, 2) asks Razorpay to confirm the payment is captured for this order/amount,
// 3) marks the order paid once (refunds automatically if the piece sold out meanwhile).
import { cors, db, hmacHex, json, safeEqual } from "../_shared/util.ts";
import { settlePayment } from "../_shared/razorpay.ts";

const KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let b: any;
  try { b = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }
  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = b ?? {};
  if (![orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature].every((v) => typeof v === "string" && v)) {
    return json({ error: "Invalid request" }, 400);
  }

  const expected = await hmacHex(KEY_SECRET, `${razorpay_order_id}|${razorpay_payment_id}`);
  if (!safeEqual(expected, razorpay_signature)) return json({ verified: false, error: "Payment signature mismatch." }, 400);

  const sb = db();
  const { data: order } = await sb.from("orders").select("*").eq("id", orderId).eq("razorpay_order_id", razorpay_order_id).maybeSingle();
  if (!order) return json({ verified: false, error: "Order not found." }, 404);

  const status = await settlePayment(sb, order, razorpay_payment_id);
  if (status === "paid" || status === "refunded") return json({ verified: true, status, orderId });
  // Not final yet (e.g. bank still settling). The browser will poll order-status; the webhook also finishes it.
  return json({ verified: false, status, error: "Payment is not confirmed yet." }, 409);
});
