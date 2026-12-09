/* Checkout page: pages/checkout.html.
 * Online payment: the server prices the order and creates ONE Razorpay order per cart (retries reuse it, and
 * Razorpay accepts only one payment per order), Razorpay Checkout collects payment, the server verifies it with
 * Razorpay. A pending-payment record lets us recover if the tab closes or the bank approves late.
 * Cash on Delivery: order is saved in this browser only (see README). */
(function () {
  'use strict';
  const VW = window.VW;
  const P = VW.payments;
  const { $, $$, esc, formatINR, url } = VW;
  const PAY = window.VW_PAY || {};

  // ---------- status line (progress messages) ----------
  const notice = msg => {
    let n = $('#checkout-notice');
    if (!n) {
      n = document.createElement('p');
      n.id = 'checkout-notice';
      n.setAttribute('role', 'status');
      n.className = 'mb-gutter-md rounded-md border border-brand-gold/60 bg-light-surface-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface';
      $('#checkout-root').before(n);
    }
    n.textContent = msg || '';
    n.classList.toggle('hidden', !msg);
  };

  // ---------- recover a payment started earlier (closed tab, app switch, late UPI approval) ----------
  async function recover(pend) {
    notice('Checking your last payment…');
    try {
      const res = await P.check(pend);
      if (P.complete(pend, res)) return 'done';    // paid -> leaving for the confirmation page
      if (res.status === 'refunded') {
        P.pending.clear();
        notice('Your earlier payment was refunded because that saree sold out just before it was confirmed. The refund reaches you in 5–7 working days.');
        return;
      }
      if (res.status === 'failed') P.pending.clear();
    } catch (e) {
      if (e.status === 404) P.pending.clear();       // unknown order: nothing to recover
    }
    notice('');
  }
  const pend = P.pending.get();
  const recovery = pend ? recover(pend) : Promise.resolve();

  function summary() {
    $('#checkout-summary').innerHTML = VW.bag.items().map(({ saree: s, qty }) => `
      <div class="flex items-center gap-gutter-md">
        <img src="${esc(VW.imgSrc(s))}" alt="${esc(s.name)}" class="img-fallback h-16 w-14 rounded-sm object-cover">
        <div class="flex-1 min-w-0"><p class="font-title text-label-lg text-light-on-surface">${esc(s.name)}</p><p class="font-body text-body-sm text-light-on-surface-variant">Qty ${qty}</p></div>
        <span class="font-mono text-mono-sm tabular-nums">${formatINR(s.price * qty)}</span>
      </div>`).join('');
    const t = VW.totals();
    $('#checkout-total').textContent = formatINR(t.total);
    let d = $('#checkout-discount');
    if (!d) { d = document.createElement('div'); d.id = 'checkout-discount'; d.className = 'flex justify-between'; $('#checkout-summary').after(d); }
    d.innerHTML = t.discount ? `<span class="font-body text-body-sm text-light-on-surface-variant">Coupon ${esc(t.code)}</span><span class="font-mono text-mono-sm text-light-secondary">− ${formatINR(t.discount)}</span>` : '';
    VW.fixBrokenImages($('#checkout-summary'));
  }

  if (VW.bag.isEmpty()) {
    $('#checkout-root').classList.add('hidden');
    $('#checkout-empty').classList.remove('hidden');
    return;
  }
  summary();
  VW.onChange(() => { if (!VW.bag.isEmpty()) summary(); });

  const form = $('#checkout-form');
  const err = $('#checkout-error');
  const submitBtn = $('button[type="submit"]', form);
  const submitLabel = $('span', submitBtn);
  const selectedPayment = () => (form.querySelector('input[name="payment"]:checked') || {}).value || 'UPI';
  const showError = msg => { notice(''); err.textContent = msg; err.classList.remove('hidden'); };
  const setBusy = (busy, label) => {
    submitBtn.disabled = busy;
    submitBtn.classList.toggle('opacity-60', busy);
    submitLabel.textContent = label || (selectedPayment() === 'COD' ? 'Place Order' : 'Pay Now');
  };

  // Record contact details as the visitor types so unfinished checkouts show up under Abandoned Carts in the admin.
  let trackTimer;
  const track = () => {
    const name = form.name.value.trim(), email = form.email.value.trim(), phone = form.phone.value.trim();
    if (/^\S+@\S+\.\S+$/.test(email) || /^[6-9][0-9]{9}$/.test(phone)) VW.trackCart({ name, email, phone });
  };
  form.addEventListener('input', e => { const f = e.target.closest('.field'); if (f) f.classList.remove('invalid'); clearTimeout(trackTimer); trackTimer = setTimeout(track, 800); });
  form.addEventListener('change', e => { if (e.target.name === 'payment' && !submitBtn.dataset.locked) setBusy(false); });
  setBusy(false);

  let sdk;
  const loadSdk = () => sdk || (sdk = new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => { sdk = null; reject(new Error('Could not load the payment window. Check your connection and try again.')); };
    document.head.appendChild(s);
  }));

  const baseOrder = (id, data, t) => ({
    id, placedAt: new Date().toISOString(), status: 'new', shiprocket: null,
    couponCode: t.code, discount: t.discount, subtotal: t.subtotal,
    customer: data,
    items: VW.bag.items().map(i => ({ id: i.id, qty: i.qty, name: i.saree.name, price: i.saree.price })),
    total: t.total,
  });

  // Opens Razorpay and resolves only when the order is finished (page is leaving) or rejects with a message to show.
  function openModal(created, pending, data) {
    return new Promise((resolve, reject) => {
      let paying = false;
      const conclude = async (res, context) => {
        if (P.complete(pending, res)) return resolve();
        if (res.status === 'refunded') {
          P.pending.clear();
          return reject(new Error('Sorry — that saree sold out just as your payment went through. Your payment has been refunded automatically (5–7 working days). Please review your bag.'));
        }
        const id = pending.orderId;
        reject(new Error(context === 'dismiss'
          ? 'Payment not completed. Your bag is saved. If you approved a UPI request just now, wait a minute and press Pay Now again — we will recognise it and you will not be charged twice.'
          : `We have not received confirmation from the bank yet. If money was deducted, do NOT pay again: it will be matched to order #${id} automatically, or WhatsApp us this order number.`));
      };

      const rzp = new window.Razorpay({
        key: created.keyId,
        order_id: created.razorpayOrderId,
        amount: created.amount,
        currency: created.currency,
        name: (PAY.brand || {}).name,
        description: `Order #${created.orderId}`,
        image: PAY.brand && PAY.brand.logo ? new URL(url(PAY.brand.logo), location.href).href : undefined,
        prefill: { name: data.name, email: data.email, contact: '+91' + data.phone },
        notes: { order_id: created.orderId },
        theme: { color: (PAY.brand || {}).color || '#C9A262' },
        modal: {
          confirm_close: true,
          // Closing the window does NOT mean "not paid": a UPI approval can still land. Ask the server before saying anything.
          ondismiss: async () => {
            if (paying) return;
            setBusy(true, 'Checking payment…');
            const res = await P.wait(pending, { tries: 12, every: 3000, onTick: () => notice('Checking whether your payment went through…') });
            conclude(res, 'dismiss');
          },
        },
        handler: async resp => {
          paying = true;
          setBusy(true, 'Confirming payment…');
          notice('Payment received — confirming with the bank. Please do not close this page or pay again.');
          try {
            const v = await P.post('verify-razorpay-payment', {
              orderId: created.orderId,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            });
            conclude({ status: v.status, paymentId: resp.razorpay_payment_id }, 'verify');
          } catch {
            // Verification call failed or was inconclusive. The server can still settle it from Razorpay: keep asking (Pay Now stays disabled).
            const res = await P.wait(pending, { tries: 20, every: 3000 });
            conclude(res, 'verify');
          }
        },
      });
      rzp.open();
    });
  }

  async function payOnline(data, t) {
    if (!P.configured()) throw new Error('Online payment is not configured yet. Please choose Cash on Delivery or contact us.');
    setBusy(true, 'Starting payment…');
    const [created] = await Promise.all([
      P.post('create-razorpay-order', {
        items: VW.bag.items().map(i => ({ id: i.id, qty: i.qty })),
        couponCode: t.code,
        customer: { name: data.name, phone: data.phone, email: data.email, address: data.address, city: data.city, pin: data.pin },
      }),
      loadSdk(),
    ]);

    const order = baseOrder(created.orderId, data, t);
    order.razorpayOrderId = created.razorpayOrderId;

    // Same cart was already paid a moment ago (other tab / lost page): do not charge again.
    if (created.alreadyPaid) { order.paymentStatus = 'paid'; return P.finish(order); }

    // The server prices from its own catalog. If that differs from what the shopper sees, stop rather than overcharge.
    if (created.total !== t.total) throw new Error('Prices have changed since you added these items. Please refresh your bag and try again.');

    order.paymentStatus = 'pending';
    const pending = { orderId: created.orderId, razorpayOrderId: created.razorpayOrderId, order, at: Date.now() };
    P.pending.set(pending);   // survives a closed tab / app switch; checked again next time checkout opens
    await openModal(created, pending, data);
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (submitBtn.disabled) return;
    let firstBad = null;
    $$('input, textarea', form).forEach(f => {
      if (f.type === 'radio') return;
      f.value = f.value.trim();
      const ok = f.checkValidity();
      f.closest('.field').classList.toggle('invalid', !ok);
      if (!ok && !firstBad) firstBad = f;
    });
    if (firstBad) {
      showError('Please check the highlighted fields (10-digit mobile number, 6-digit PIN code).');
      firstBad.focus();
      return;
    }
    err.classList.add('hidden');
    const data = Object.fromEntries(new FormData(form));
    const t = VW.totals();

    if (data.payment === 'COD') {
      const order = baseOrder('VW' + Date.now().toString().slice(-8), data, t);
      order.paymentStatus = 'cod';
      return P.finish(order);
    }

    setBusy(true, 'Please wait…');
    submitBtn.dataset.locked = '1';
    if (await recovery === 'done') return;   // last payment turned out paid: we are leaving, never start another one
    try {
      await payOnline(data, t);
    } catch (ex) {
      showError(ex.message);
      delete submitBtn.dataset.locked;
      setBusy(false);
    }
  });
})();
