// POST { orderId, razorpayOrderId } -> { status: 'created'|'paid'|'refunded'|'failed', orderId, amount, paymentId }
// Lets the browser find out what really happened (after a closed tab, app switch, or slow UPI approval).
// For an unpaid order it asks Razorpay directly, so it works even if the webhook is late.
// Both ids are required: the long Razorpay id acts as the secret, so order numbers cannot be guessed.
import { cors, db, json } from "../_shared/util.ts";
import { reconcile } from "../_shared/razorpay.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let b: any;
  try { b = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }
  if (typeof b?.orderId !== "string" || typeof b?.razorpayOrderId !== "string") return json({ error: "Invalid request" }, 400);

  const sb = db();
  const { data: order } = await sb.from("orders").select("*").eq("id", b.orderId).eq("razorpay_order_id", b.razorpayOrderId).maybeSingle();
  if (!order) return json({ error: "Order not found." }, 404);

  let status = order.status, paymentId = order.razorpay_payment_id;
  if (status === "created") {
    status = await reconcile(sb, order);
    const { data: fresh } = await sb.from("orders").select("razorpay_payment_id").eq("id", order.id).maybeSingle();
    paymentId = fresh?.razorpay_payment_id ?? paymentId;
  }
  return json({ status, orderId: order.id, amount: order.amount, paymentId: status === "paid" ? paymentId : null });
});
