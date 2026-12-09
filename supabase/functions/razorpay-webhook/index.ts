// Razorpay -> server. Finishes orders when the customer paid but the browser never confirmed.
// Dashboard: Settings -> Webhooks -> add URL, secret = RAZORPAY_WEBHOOK_SECRET, events: payment.captured, order.paid
// (If your account is on manual capture, also tick payment.authorized; the function captures it.)
import { db } from "../_shared/util.ts";
import { hmacHex, settlePayment } from "../_shared/razorpay.ts";
import { safeEqual } from "../_shared/util.ts";

const WEBHOOK_SECRET = Deno.env.get("RAZORPAY_WEBHOOK_SECRET")!;
const HANDLED = new Set(["payment.captured", "payment.authorized", "order.paid"]);

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const raw = await req.text(); // the signature covers the exact raw body
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  if (!safeEqual(await hmacHex(WEBHOOK_SECRET, raw), sig)) return new Response("Bad signature", { status: 400 });

  const event = JSON.parse(raw);
  const payment = event?.payload?.payment?.entity;
  if (!HANDLED.has(event.event) || !payment?.id || !payment?.order_id) return new Response("ok");

  const sb = db();
  const { data: order } = await sb.from("orders").select("*").eq("razorpay_order_id", payment.order_id).maybeSingle();
  if (!order) return new Response("ok");

  await settlePayment(sb, order, payment.id);
  return new Response("ok"); // 200 so Razorpay does not keep retrying events we handled
});
