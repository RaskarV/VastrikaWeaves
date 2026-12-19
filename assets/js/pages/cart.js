/* Full bag page: pages/cart.html */
(function () {
  'use strict';
  const VW = window.VW;
  const { $, esc, formatINR, url } = VW;

  function render() {
    const wrap = $('#cart-root');
    if (VW.bag.isEmpty()) {
      wrap.innerHTML = `<div class="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
        <span class="material-symbols-outlined text-[48px] text-light-secondary" aria-hidden="true">shopping_bag</span>
        <p class="font-title text-title-md text-light-on-surface">Your bag is currently empty.</p>
        <a href="${url('pages/shop.html')}" class="rounded-full bg-light-primary px-gutter-xl py-gutter-sm text-light-on-primary"><span class="font-label text-label-lg">Explore Sarees</span></a></div>`;
      return;
    }
    const t = VW.totals();
    wrap.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
      <div class="lg:col-span-8 flex flex-col gap-gutter-md">
        ${VW.bag.items().map(({ saree: s, qty }) => `
        <div class="flex items-center gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
          <a href="${url('pages/product.html?id=' + s.id)}"><img src="${esc(VW.imgSrc(s))}" alt="${esc(s.name)}" class="img-fallback h-28 w-24 rounded-sm object-cover"></a>
          <div class="flex-1 min-w-0 flex flex-col gap-gutter-xs">
            <a href="${url('pages/product.html?id=' + s.id)}" class="font-title text-title-md text-light-on-surface hover:text-light-primary">${esc(s.name)}</a>
            <span class="font-body text-body-sm text-light-on-surface-variant">${esc(s.subtitle)}</span>
            <span class="font-mono text-mono-md text-light-primary tabular-nums">${formatINR(s.price)}</span>
            <div class="flex items-center gap-gutter-sm pt-gutter-xs">
              <button type="button" data-qty="${s.id}" data-delta="-1" aria-label="Decrease quantity" class="h-8 w-8 rounded-full border border-light-outline-variant hover:border-light-primary">−</button>
              <span class="font-mono text-mono-md tabular-nums w-6 text-center">${qty}</span>
              <button type="button" data-qty="${s.id}" data-delta="1" aria-label="Increase quantity" class="h-8 w-8 rounded-full border border-light-outline-variant hover:border-light-primary">+</button>
              <button type="button" data-remove="${s.id}" class="ml-auto font-label text-label-md text-light-on-surface-variant underline hover:text-light-primary">Remove</button>
            </div>
          </div>
          <span class="hidden sm:block font-mono text-mono-md text-light-on-surface tabular-nums">${formatINR(s.price * qty)}</span>
        </div>`).join('')}
      </div>
      <aside class="lg:col-span-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-sm lg:sticky lg:top-28">
        <h2 class="font-headline text-headline-md text-light-primary">Order Summary</h2>
        <div class="flex justify-between"><span class="font-body text-body-sm text-light-on-surface-variant">Items</span><span class="font-mono text-mono-sm">${VW.bag.count()}</span></div>
        <form id="coupon-form" class="flex gap-gutter-sm">
          <input name="code" value="${esc(t.code)}" placeholder="Coupon code" class="min-w-0 flex-1 rounded-full border border-light-outline-variant bg-ivory-ground px-gutter-md py-gutter-sm font-mono text-mono-sm uppercase focus:border-light-primary focus:ring-0">
          <button type="submit" class="rounded-full border border-light-primary px-gutter-md text-light-primary"><span class="font-label text-label-md">${t.code ? 'Update' : 'Apply'}</span></button>
        </form>
        <p id="coupon-msg" class="font-body text-body-sm ${t.code ? 'text-light-secondary' : 'text-light-on-surface-variant'}" role="status">${t.code ? `${esc(t.code)} applied` : ''}</p>
        ${t.discount ? `<div class="flex justify-between"><span class="font-body text-body-sm text-light-on-surface-variant">Discount</span><span class="font-mono text-mono-sm text-light-secondary">− ${formatINR(t.discount)}</span></div>` : ''}
        <div class="flex justify-between"><span class="font-body text-body-sm text-light-on-surface-variant">Delivery</span><span class="font-body text-body-sm ${t.shipping ? 'font-mono text-mono-sm' : 'text-light-secondary'}">${t.shipping ? formatINR(t.shipping) : 'Free'}</span></div>
        ${t.shipping ? `<p class="font-body text-body-sm text-light-on-surface-variant">Free delivery on orders above ${formatINR(VW.freeDeliveryAbove())}</p>` : ''}
        <div class="flex justify-between border-t border-light-outline-variant pt-gutter-sm"><span class="font-title text-title-md">Total</span><span class="font-mono text-mono-md text-light-primary tabular-nums">${formatINR(t.total)}</span></div>
        <a href="${url('pages/checkout.html')}" class="mt-gutter-sm w-full rounded-full bg-light-primary py-gutter-md text-center text-light-on-primary hover:bg-light-primary-container hover:text-light-on-surface"><span class="font-label text-label-lg">Proceed to Checkout</span></a>
        <a href="${url('pages/shop.html')}" class="text-center font-label text-label-md text-light-secondary underline">Continue shopping</a>
      </aside>
    </div>`;
    VW.fixBrokenImages(wrap);
    $('#coupon-form').addEventListener('submit', e => {
      e.preventDefault();
      const code = e.target.code.value.trim();
      if (!code) { VW.applyCoupon(''); return; }
      const r = VW.coupons.validate(code, VW.bag.total());
      VW.applyCoupon(r.ok ? r.coupon.code : '');
      VW.toast(r.message);
      if (!r.ok) { const m = $('#coupon-msg'); m.textContent = r.message; m.className = 'font-body text-body-sm text-light-error'; }
    });
  }
  render();
  VW.onChange(render);
})();
