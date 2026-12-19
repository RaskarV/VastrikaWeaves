// POST { items:[{id,qty}], couponCode?, customer:{...} }
// -> { orderId, razorpayOrderId, amount (paise), currency, keyId, total, alreadyPaid? }
// - total includes the delivery charge (see FREE_DELIVERY_ABOVE).
// - Prices/discounts/stock/coupons come from the database, never from the browser.
// - Retrying the same cart REUSES the same Razorpay order (Razorpay lets an order be paid only once).
// - A paid order for the same cart in the last 30 minutes is returned as alreadyPaid instead of charging again.
// - Stock is held for 20 minutes while the customer pays.
import { cors, db, json } from "../_shared/util.ts";
import { keyId, reconcile, rz } from "../_shared/razorpay.ts";

const REUSE_MINUTES = 20;
const PAID_DEDUPE_MINUTES = 30;
// Delivery: free when the bill (after coupon) is above FREE_DELIVERY_ABOVE, otherwise DELIVERY_CHARGE. Keep in step with assets/js/data/site.js.
const FREE_DELIVERY_ABOVE = 2999;
const DELIVERY_CHARGE = 100;

async function sha256Hex(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }

  const c = body.customer ?? {};
  const customer = {
    name: String(c.name ?? "").trim().slice(0, 100),
    phone: String(c.phone ?? "").trim(),
    email: String(c.email ?? "").trim().slice(0, 150),
    address: String(c.address ?? "").trim().slice(0, 400),
    city: String(c.city ?? "").trim().slice(0, 80),
    pin: String(c.pin ?? "").trim(),
    payment: "UPI",
  };
  if (!customer.name || !customer.address || !customer.city ||
      !/^[6-9][0-9]{9}$/.test(customer.phone) || !/^[1-9][0-9]{5}$/.test(customer.pin) ||
      !/^\S+@\S+\.\S+$/.test(customer.email)) return json({ error: "Please check your delivery details." }, 400);

  const qtyById = new Map<string, number>();
  for (const i of Array.isArray(body.items) ? body.items : []) {
    const qty = Number(i?.qty);
    if (typeof i?.id !== "string" || !Number.isInteger(qty) || qty < 1 || qty > 20) return json({ error: "Invalid cart." }, 400);
    qtyById.set(i.id, (qtyById.get(i.id) ?? 0) + qty);
  }
  if (!qtyById.size || qtyById.size > 30) return json({ error: "Your bag is empty." }, 400);

  const sb = db();
  const { data: rows, error: cErr } = await sb.from("catalog").select("*").in("id", [...qtyById.keys()]);
  if (cErr) return json({ error: "Could not load products." }, 500);

  const items: { id: string; qty: number; price: number }[] = [];
  let subtotal = 0;
  for (const [id, qty] of [...qtyById].sort((a, b) => a[0].localeCompare(b[0]))) {
    const p = rows?.find((r) => r.id === id);
    if (!p || !p.active) return json({ error: "An item in your bag is no longer available." }, 409);
    if (!(Number(p.price) > 0)) return json({ error: "One of your sarees is sold on enquiry only. Please contact us for its price." }, 409);
    const price = p.discount ? Math.round(p.price * (1 - p.discount / 100)) : p.price;
    items.push({ id, qty, price });
    subtotal += price * qty;
  }

  let discount = 0, couponCode: string | null = null;
  const code = String(body.couponCode ?? "").trim().toUpperCase();
  if (code) {
    const { data: cp } = await sb.from("coupons").select("*").eq("code", code).eq("active", true).maybeSingle();
    if (!cp || subtotal < cp.min) return json({ error: "That coupon is not valid any more. Please re-apply it in your bag." }, 409);
    discount = Math.min(subtotal, Math.round(cp.type === "percent" ? (subtotal * cp.value) / 100 : cp.value));
    couponCode = cp.code;
  }
  const shipping = subtotal - discount <= FREE_DELIVERY_ABOVE ? DELIVERY_CHARGE : 0;
  const total = subtotal - discount + shipping;
  if (total < 1) return json({ error: "Invalid order total." }, 400);

  // Same cart + same price + same buyer => same fingerprint.
  const fingerprint = await sha256Hex(JSON.stringify({ i: items, c: couponCode, a: total, p: customer.phone, e: customer.email.toLowerCase() }));
  const since = new Date(Date.now() - PAID_DEDUPE_MINUTES * 60_000).toISOString();
  const { data: recent } = await sb.from("orders").select("*").eq("fingerprint", fingerprint).gte("created_at", since).order("created_at", { ascending: false });

  for (const o of recent ?? []) {
    if (o.status === "refunded") continue;
    let status = o.status;
    if (status === "created" && o.razorpay_order_id) status = await reconcile(sb, o); // maybe they already paid
    if (status === "paid") return json({ alreadyPaid: true, orderId: o.id, razorpayOrderId: o.razorpay_order_id, total });
    if (status === "created" && o.razorpay_order_id && Date.now() - new Date(o.created_at).getTime() < REUSE_MINUTES * 60_000) {
      const ro = await rz(`/orders/${o.razorpay_order_id}`);
      if (ro.ok && (ro.data.status === "created" || ro.data.status === "attempted")) {
        await sb.from("orders").update({ customer }).eq("id", o.id).eq("status", "created"); // address may have been corrected
        return json({ orderId: o.id, razorpayOrderId: o.razorpay_order_id, amount: total * 100, currency: "INR", keyId, total });
      }
    }
  }

  // New order: hold stock atomically first, then create the Razorpay order.
  let orderId = "", reserved = false;
  for (let attempt = 0; attempt < 3 && !reserved; attempt++) {
    orderId = "VW" + String(crypto.getRandomValues(new Uint32Array(1))[0] % 100000000).padStart(8, "0");
    const { data: r, error } = await sb.rpc("reserve_order", {
      p_order: { id: orderId, subtotal, discount, coupon_code: couponCode ?? "", amount: total, customer, items, fingerprint },
    });
    if (error) { console.error(error); return json({ error: "Could not save your order." }, 500); }
    if (r === "out_of_stock") return json({ error: "Sorry, one of your sarees was just taken by another customer." }, 409);
    reserved = r === "ok";
  }
  if (!reserved) return json({ error: "Could not create order. Please try again." }, 500);

  const rzo = await rz("/orders", { method: "POST", body: { amount: total * 100, currency: "INR", receipt: orderId, notes: { order_id: orderId, phone: customer.phone } } });
  if (!rzo.ok) {
    await sb.from("orders").delete().eq("id", orderId).eq("status", "created"); // release the hold
    return json({ error: "Payment service is unavailable. Please try again." }, 502);
  }
  await sb.from("orders").update({ razorpay_order_id: rzo.data.id }).eq("id", orderId);

  return json({ orderId, razorpayOrderId: rzo.data.id, amount: total * 100, currency: "INR", keyId, total });
});
