/* Checkout page: pages/checkout.html. Orders are stored in this browser only (key: vw-orders)
 * until a backend and payment gateway (Razorpay / UPI) are connected. */
(function () {
  'use strict';
  const VW = window.VW;
  const { $, $$, esc, formatINR, url } = VW;

  function summary() {
    $('#checkout-summary').innerHTML = VW.bag.items().map(({ saree: s, qty }) => `
      <div class="flex items-center gap-gutter-md">
        <img src="${esc(VW.imgSrc(s))}" alt="${esc(s.name)}" class="img-fallback h-16 w-14 rounded-sm object-cover">
        <div class="flex-1 min-w-0"><p class="font-title text-label-lg text-light-on-surface">${esc(s.name)}</p><p class="font-body text-body-sm text-light-on-surface-variant">Qty ${qty}</p></div>
        <span class="font-mono text-mono-sm tabular-nums">${formatINR(s.price * qty)}</span>
      </div>`).join('');
    const t = VW.totals();
    $('#checkout-total').textContent = formatINR(t.total);
    $('#checkout-shipping').textContent = t.shipping ? formatINR(t.shipping) : 'Free';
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
  // Record contact details as the visitor types so unfinished checkouts show up under Abandoned Carts in the admin.
  let trackTimer;
  const track = () => {
    const name = form.name.value.trim(), email = form.email.value.trim(), phone = form.phone.value.trim();
    if (/^\S+@\S+\.\S+$/.test(email) || /^[6-9][0-9]{9}$/.test(phone)) VW.trackCart({ name, email, phone });
  };
  form.addEventListener('input', e => { const f = e.target.closest('.field'); if (f) f.classList.remove('invalid'); clearTimeout(trackTimer); trackTimer = setTimeout(track, 800); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    let firstBad = null;
    $$('input, textarea', form).forEach(f => {
      if (f.type === 'radio') return;
      f.value = f.value.trim();
      const ok = f.checkValidity();
      f.closest('.field').classList.toggle('invalid', !ok);
      if (!ok && !firstBad) firstBad = f;
    });
    const err = $('#checkout-error');
    if (firstBad) {
      err.textContent = 'Please check the highlighted fields (10-digit mobile number, 6-digit PIN code).';
      err.classList.remove('hidden');
      firstBad.focus();
      return;
    }
    err.classList.add('hidden');
    const data = Object.fromEntries(new FormData(form));
    const t = VW.totals();
    const order = {
      id: 'VW' + Date.now().toString().slice(-8),
      placedAt: new Date().toISOString(),
      status: 'new',
      shiprocket: null,
      couponCode: t.code, discount: t.discount, subtotal: t.subtotal, shipping: t.shipping,
      customer: data,
      items: VW.bag.items().map(i => ({ id: i.id, qty: i.qty, name: i.saree.name, price: i.saree.price })),
      total: t.total,
    };
    const orders = VW.store.get('vw-orders', []);
    orders.push(order);
    VW.store.set('vw-orders', orders);
    VW.store.set('vw-last-order', order.id);
    VW.decrementStock(order.items);
    VW.markCartConverted();
    VW.applyCoupon('');
    VW.clearBag();
    location.href = url('pages/order-confirmation.html');
  });
})();
