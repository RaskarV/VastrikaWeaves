/* Payment helpers shared by checkout and the confirmation page.
 * Keeps a "pending payment" record in this browser so a paid order is never lost or paid twice
 * if the tab closes, the UPI app switches the browser, or the bank approves late. */
(function () {
  'use strict';
  const VW = window.VW;
  const PAY = window.VW_PAY || {};
  const P = (VW.payments = {});
  const KEY = 'vw-pending';
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  P.configured = () => !!(PAY.functionsUrl && PAY.keyId && !/X{6,}/.test(PAY.keyId));

  P.post = async (fn, payload) => {
    let res;
    try { res = await fetch(`${PAY.functionsUrl}/${fn}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); }
    catch { const e = new Error('Network problem. Please check your connection.'); e.network = true; throw e; }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data.error || 'Something went wrong. Please try again.'); e.status = res.status; e.data = data; throw e; }
    return data;
  };

  P.pending = {
    get() {
      const p = VW.store.get(KEY, null);
      if (!p) return null;
      if (Date.now() - p.at > 24 * 3600e3) { P.pending.clear(); return null; }
      return p;
    },
    set: p => VW.store.set(KEY, p),
    clear() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } },
  };

  // Asks the server (which asks Razorpay) what really happened. -> { status, paymentId }
  P.check = pending => P.post('order-status', { orderId: pending.orderId, razorpayOrderId: pending.razorpayOrderId });

  // Polls until the order is no longer 'created' (paid / refunded) or we run out of tries.
  P.wait = async (pending, { tries = 12, every = 3000, onTick } = {}) => {
    let last = { status: 'created' };
    for (let i = 0; i < tries; i++) {
      try { last = await P.check(pending); if (last.status !== 'created') return last; }
      catch (e) { if (e.status === 404) return { status: 'missing' }; }
      if (onTick) onTick(i);
      await sleep(every);
    }
    return last;
  };

  // Saves the order for the confirmation page / admin once, clears the bag and the pending record, then leaves.
  P.finish = order => {
    const orders = VW.store.get('vw-orders', []);
    if (!orders.some(o => o.id === order.id)) {
      orders.push(order);
      VW.store.set('vw-orders', orders);
      VW.decrementStock(order.items);
    }
    VW.store.set('vw-last-order', order.id);
    P.pending.clear();
    VW.markCartConverted();
    VW.applyCoupon('');
    VW.clearBag();
    location.href = VW.url('pages/order-confirmation.html');
  };

  // If the server says this pending payment is paid, finish the order. Returns true when it did.
  P.complete = (pending, res) => {
    if (!res || res.status !== 'paid') return false;
    const o = pending.order;
    Object.assign(o, { paymentStatus: 'paid', razorpayOrderId: pending.razorpayOrderId, razorpayPaymentId: res.paymentId || o.razorpayPaymentId });
    P.finish(o);
    return true;
  };
})();
