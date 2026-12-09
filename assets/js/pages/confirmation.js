/* Order confirmation: pages/order-confirmation.html */
(function () {
  'use strict';
  const VW = window.VW;
  const { $, esc, formatINR, url } = VW;
  const lastId = VW.store.get('vw-last-order', null);
  const order = VW.store.get('vw-orders', []).find(o => o.id === lastId);
  const root = $('#confirmation-root');
  if (!order) {
    // Paid in another tab / app browser and never confirmed here? Ask the server before saying nothing was found.
    const pend = VW.payments && VW.payments.pending.get();
    if (pend) {
      root.innerHTML = '<p class="font-body text-body-md text-light-on-surface-variant text-center">Checking your payment…</p>';
      VW.payments.check(pend).then(res => { if (!VW.payments.complete(pend, res)) location.href = VW.url('pages/checkout.html'); }).catch(() => { location.href = VW.url('pages/checkout.html'); });
      return;
    }
    root.innerHTML = `<p class="font-body text-body-md text-light-on-surface-variant text-center">No recent order found in this browser.</p>
      <a href="${url('pages/shop.html')}" class="rounded-full bg-light-primary px-gutter-xl py-gutter-sm text-light-on-primary"><span class="font-label text-label-lg">Continue Shopping</span></a>`;
    return;
  }
  root.innerHTML = `
    <span class="material-symbols-outlined text-[56px] text-light-secondary" aria-hidden="true">check_circle</span>
    <h1 class="font-headline text-display-md-mobile lg:text-display-md text-light-primary">Thank you, ${esc(order.customer.name.split(' ')[0])}!</h1>
    <p class="font-body text-body-md text-light-on-surface-variant max-w-prose">Your order <span class="font-mono text-light-primary">#${esc(order.id)}</span> has been received. We'll confirm on ${esc(order.customer.phone)} shortly.</p>
    <div class="w-full max-w-md rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg text-left flex flex-col gap-gutter-sm">
      ${order.items.map(i => `<div class="flex justify-between gap-gutter-md"><span class="font-body text-body-sm">${esc(i.name)} × ${i.qty}</span><span class="font-mono text-mono-sm tabular-nums">${formatINR(i.price * i.qty)}</span></div>`).join('')}
      <div class="flex justify-between border-t border-light-outline-variant pt-gutter-sm"><span class="font-title text-title-md">Total · ${esc(order.customer.payment)}</span><span class="font-mono text-mono-md text-light-primary tabular-nums">${formatINR(order.total)}</span></div>
      <p class="font-body text-body-sm text-light-on-surface-variant pt-gutter-xs">Delivering to ${esc(order.customer.address)}, ${esc(order.customer.city)} ${esc(order.customer.pin)}</p>
    </div>
    <p class="font-body text-body-sm text-light-on-surface-variant">${order.paymentStatus === 'paid' ? `Payment received${order.razorpayPaymentId ? ' · Ref ' + esc(order.razorpayPaymentId) : ''}. We will confirm dispatch details on WhatsApp.` : 'Please keep the amount ready for payment on delivery.'}</p>
    <a href="${url('pages/shop.html')}" class="rounded-full bg-light-primary px-gutter-xl py-gutter-sm text-light-on-primary hover:bg-light-primary-container hover:text-light-on-surface"><span class="font-label text-label-lg">Continue Shopping</span></a>`;
})();
