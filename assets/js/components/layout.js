/* Shared layout: announcement strip, sticky header, footer, mobile menu, bag + wishlist drawers, toast.
 * Pages only need <div id="site-header">, <div id="site-footer"> and <div id="site-overlays">. */
(function () {
  'use strict';
  const VW = window.VW, SITE = window.SITE;
  const { $, $$, esc, url, formatINR } = VW;
  const activeNav = document.body.dataset.nav || '';

  const navLink = (n, cls, extra = '') => `<a href="${url(n.href)}" class="${cls}${activeNav === n.key ? ' text-light-primary font-semibold' : ''}" ${extra}>${n.label}</a>`;

  // ---------- Header ----------
  function headerHTML() {
    const desktopLink = 'rounded-full px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface hover:text-light-primary transition-colors duration-state-change';
    return `
    <div class="bg-brand-maroon text-light-on-surface px-gutter-md lg:px-gutter-xl py-gutter-sm text-center">
      <p class="font-label text-label-sm sm:text-label-md tracking-wide">
        <span class="hidden sm:inline">Free Delivery on Orders Above ₹2,999 · Silk Mark Certified Handlooms · Handpicked with Love</span>
        <span class="sm:hidden">Free Delivery Above ₹2,999 · Silk Mark Certified</span>
      </p>
    </div>
    <header class="vw-header sticky top-0 z-30 px-gutter-sm lg:px-gutter-xl pt-gutter-sm lg:pt-gutter-md">
      <div class="vw-nav mx-auto flex max-w-7xl items-center justify-between gap-gutter-sm lg:gap-gutter-md pl-gutter-sm pr-gutter-sm lg:pl-gutter-lg lg:pr-gutter-sm py-gutter-xs lg:py-gutter-sm">
        <div class="flex items-center gap-gutter-xs">
          <button id="open-menu-btn" type="button" aria-label="Open menu" aria-controls="mobile-menu" class="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-full text-light-on-surface hover:bg-light-surface-container-low">
            <span class="material-symbols-outlined text-headline-md" aria-hidden="true">menu</span>
          </button>
          <a href="${url('index.html')}" class="flex shrink-0 items-center gap-gutter-sm rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold">
            <img src="${url('assets/img/logo-192.png')}" alt="Vastrika Weaves emblem" class="h-10 w-10 lg:h-12 lg:w-12 shrink-0 rounded-full object-cover border border-brand-gold">
            <div class="flex flex-col">
              <span class="font-headline text-title-md lg:text-title-lg font-semibold text-light-primary leading-tight whitespace-nowrap">${SITE.name}</span>
              <span class="hidden sm:block font-label text-label-sm text-light-secondary tracking-wider uppercase whitespace-nowrap">${SITE.tagline}</span>
            </div>
          </a>
        </div>
        <nav aria-label="Primary navigation" class="hidden lg:flex items-center gap-gutter-xs">
          ${SITE.nav.map(n => navLink(n, desktopLink)).join('')}
        </nav>
        <div class="flex shrink-0 items-center gap-gutter-xs sm:gap-gutter-sm">
          <form id="header-search-form" role="search" class="hidden md:flex w-56 items-center rounded-full border border-light-outline-variant bg-ivory-ground px-gutter-md py-gutter-sm focus-within:border-light-primary">
            <input id="desktop-search-input" data-search-input type="search" aria-label="Search sarees by weave, fabric, or occasion" placeholder="Search Banarasi, Organza..." class="w-full border-0 bg-transparent p-0 font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:ring-0">
            <button type="submit" aria-label="Submit search" class="inline-flex items-center justify-center text-light-primary hover:text-light-secondary"><span class="material-symbols-outlined text-title-lg" aria-hidden="true">search</span></button>
          </form>
          <button id="toggle-mobile-search" type="button" aria-label="Search sarees" aria-controls="mobile-search" aria-expanded="false" class="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-light-outline-variant text-light-on-surface hover:border-brand-gold hover:text-light-primary">
            <span class="material-symbols-outlined text-title-lg" aria-hidden="true">search</span>
          </button>
          <button id="wishlist-btn" type="button" aria-label="Saved sarees" class="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change hover:border-brand-gold hover:text-light-primary">
            <span class="material-symbols-outlined text-title-lg" aria-hidden="true">favorite</span>
            <span id="wishlist-count" class="hidden absolute -top-1 -right-1 h-5 w-5 items-center justify-center rounded-full bg-light-secondary text-light-on-secondary font-label text-label-sm">0</span>
          </button>
          <button id="open-bag-btn" type="button" aria-label="Open shopping bag" class="relative inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-primary h-10 w-10 sm:w-auto sm:px-gutter-md text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold">
            <span class="material-symbols-outlined text-title-lg" aria-hidden="true">shopping_bag</span>
            <span class="hidden sm:inline font-label text-label-lg">Bag</span>
            <span id="bag-count" class="absolute -top-1 -right-1 sm:static font-mono text-mono-sm tabular-nums rounded-full bg-brand-gold text-light-on-primary px-1.5 sm:px-gutter-sm py-0.5 leading-none sm:leading-4">0</span>
          </button>
        </div>
      </div>
      <div id="mobile-search" class="vw-nav hidden md:hidden mx-gutter-sm mt-gutter-xs px-gutter-md py-gutter-sm">
        <form id="mobile-search-form" role="search" class="flex items-center rounded-full border border-light-outline-variant bg-ivory-ground px-gutter-md py-gutter-sm focus-within:border-light-primary">
          <span class="material-symbols-outlined text-title-lg text-light-outline mr-gutter-sm" aria-hidden="true">search</span>
          <input id="mobile-search-input" data-search-input type="search" aria-label="Search sarees by weave, fabric, or occasion" placeholder="Search Banarasi, Organza..." class="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:ring-0">
        </form>
      </div>
    </header>`;
  }

  // ---------- Footer ----------
  function socialHTML() {
    const links = Object.entries(SITE.social).filter(([, v]) => v);
    if (!links.length) return '<p class="ph-text font-body text-body-sm">[Add social media links in assets/js/data/site.js]</p>';
    return `<div class="flex flex-wrap gap-gutter-md">${links.map(([k, v]) => `<a href="${esc(v)}" target="_blank" rel="noopener" class="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary capitalize">${k}</a>`).join('')}</div>`;
  }
  function footerHTML() {
    const a = 'font-body text-body-sm text-light-on-surface-variant hover:text-light-primary';
    const care = [['Silk Care Guide', 'pages/silk-care.html'], ['Shipping & Returns', 'pages/shipping-returns.html'], ['Book Video Styling', 'pages/styling.html'], ['FAQs', 'pages/faq.html'], ['Contact Us', 'pages/contact.html']];
    const company = [['Our Story', 'pages/about.html'], ['Our Weavers', 'pages/weavers.html'], ['Privacy Policy', 'pages/privacy.html'], ['Terms of Service', 'pages/terms.html']];
    return `
    <footer class="border-t border-brand-gold bg-brand-charcoal py-gutter-xl">
      <div class="mx-auto max-w-7xl px-gutter-md lg:px-gutter-xl">
        <div class="grid grid-cols-2 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl pb-gutter-xl border-b border-brand-gold/60">
          <div class="col-span-2 lg:col-span-4 flex flex-col gap-gutter-md">
            <div class="flex items-center gap-gutter-sm">
              <img src="${url('assets/img/logo-192.png')}" alt="Vastrika Weaves emblem" class="h-12 w-12 rounded-full object-cover border border-brand-gold">
              <div class="flex flex-col">
                <span class="font-headline text-title-lg text-light-primary">${SITE.name}</span>
                <span class="font-label text-label-sm text-light-secondary">${SITE.motto}</span>
              </div>
            </div>
            <p class="font-body text-body-sm text-light-on-surface-variant max-w-xs">Curated Indian sarees celebrating regional handlooms, heirloom silks, and effortless contemporary drapes.</p>
            ${socialHTML()}
          </div>
          <div class="col-span-1 lg:col-span-2 flex flex-col gap-gutter-sm">
            <h3 class="font-label text-label-lg text-light-on-surface">Shop by Fabric</h3>
            ${SITE.weaves.map(w => `<a href="${url('pages/shop.html?fabric=' + encodeURIComponent(w))}" class="${a}">${w}</a>`).join('')}
            <a href="${url('pages/collections.html')}" class="${a}">All Collections</a>
          </div>
          <div class="col-span-1 lg:col-span-2 flex flex-col gap-gutter-sm">
            <h3 class="font-label text-label-lg text-light-on-surface">Customer Care</h3>
            ${care.map(([l, h]) => `<a href="${url(h)}" class="${a}">${l}</a>`).join('')}
          </div>
          <div class="col-span-2 lg:col-span-4 flex flex-col gap-gutter-sm">
            <h3 class="font-label text-label-lg text-light-on-surface">Join the Loom Journal</h3>
            <p class="font-body text-body-sm text-light-on-surface-variant">Early access to small-batch festive weaves and trunk shows.</p>
            <form id="newsletter-form" class="flex items-center gap-gutter-sm mt-gutter-xs">
              <input type="email" required placeholder="you@domain.com" aria-label="Email address" class="min-w-0 flex-1 rounded-full border border-light-outline-variant bg-ivory-ground px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-0">
              <button type="submit" class="shrink-0 rounded-full bg-light-primary px-gutter-lg py-gutter-sm text-light-on-primary hover:bg-light-primary-container hover:text-light-on-surface"><span class="font-label text-label-md">Subscribe</span></button>
            </form>
            <div class="flex flex-wrap gap-x-gutter-lg gap-y-gutter-xs pt-gutter-sm">
              ${company.map(([l, h]) => `<a href="${url(h)}" class="${a}">${l}</a>`).join('')}
            </div>
          </div>
        </div>
        <div class="pt-gutter-md flex flex-col sm:flex-row items-center justify-between gap-gutter-xs text-center">
          <span class="font-body text-body-sm text-light-outline">© <span id="year">2026</span> ${SITE.name}. All rights reserved.</span>
          <span class="font-body text-body-sm text-light-outline">Crafted in India · Worldwide Shipping</span>
        </div>
      </div>
    </footer>`;
  }

  // ---------- Overlays ----------
  const closeBtn = label => `<button type="button" data-close aria-label="${label}" class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-light-outline-variant text-light-on-surface hover:border-light-primary"><span class="material-symbols-outlined text-title-lg" aria-hidden="true">close</span></button>`;
  function overlaysHTML() {
    return `
    <div id="mobile-menu" class="overlay hidden fixed inset-0 z-50 flex bg-black/60" role="dialog" aria-modal="true" aria-label="Menu">
      <div class="panel-left flex w-[85%] max-w-sm flex-col bg-light-surface-container-lowest p-gutter-lg border-r border-light-outline-variant overflow-y-auto">
        <div class="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
          <div class="flex items-center gap-gutter-sm">
            <img src="${url('assets/img/logo-192.png')}" alt="" class="h-10 w-10 rounded-full object-cover border border-brand-gold">
            <span class="font-headline text-title-lg text-light-primary">${SITE.name}</span>
          </div>
          ${closeBtn('Close menu')}
        </div>
        <nav aria-label="Mobile navigation" class="flex flex-col py-gutter-md">
          ${SITE.nav.map(n => `<a href="${url(n.href)}" class="menu-link">${n.label} <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span></a>`).join('')}
          <a href="${url('pages/silk-care.html')}" class="menu-link">Customer Care <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span></a>
          <a href="${url('pages/contact.html')}" class="menu-link">Contact <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span></a>
        </nav>
        <div class="mt-auto rounded-md bg-ivory-ground border border-light-outline-variant p-gutter-md">
          <p class="font-label text-label-md text-light-secondary uppercase tracking-wider">${SITE.tagline}</p>
          <p class="font-body text-body-sm text-light-on-surface-variant mt-gutter-xs">Free delivery on orders above ₹2,999.</p>
        </div>
      </div>
    </div>

    <div id="bag-drawer" class="overlay hidden fixed inset-0 z-50 flex justify-end bg-black/60" role="dialog" aria-modal="true" aria-labelledby="bag-title">
      <div class="panel-right flex w-full max-w-md flex-col bg-light-surface-container-lowest p-gutter-md sm:p-gutter-lg border-l border-light-outline-variant">
        <div class="flex items-center justify-between border-b border-light-outline-variant pb-gutter-md">
          <h2 id="bag-title" class="font-headline text-headline-md text-light-primary">Your Shopping Bag</h2>
          ${closeBtn('Close shopping bag')}
        </div>
        <div id="bag-items" class="flex-1 overflow-y-auto py-gutter-md flex flex-col gap-gutter-md"></div>
        <div class="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
          <div class="flex items-center justify-between"><span class="font-body text-body-sm text-light-on-surface-variant">Delivery</span><span id="bag-shipping" class="font-body text-body-sm text-light-secondary">Free</span></div>
          <div class="flex items-center justify-between"><span class="font-title text-title-md text-light-on-surface">Subtotal</span><span id="bag-subtotal" class="font-mono text-mono-md text-light-primary tabular-nums">₹0</span></div>
          <a id="checkout-btn" href="${url('pages/checkout.html')}" class="mt-gutter-xs w-full rounded-full bg-light-primary py-gutter-md text-center text-light-on-primary hover:bg-light-primary-container hover:text-light-on-surface"><span class="font-label text-label-lg">Proceed to Checkout</span></a>
          <a href="${url('pages/cart.html')}" class="w-full rounded-full border border-light-primary py-gutter-sm text-center text-light-primary hover:bg-light-surface-container-low"><span class="font-label text-label-md">View Full Bag</span></a>
        </div>
      </div>
    </div>

    <div id="wishlist-drawer" class="overlay hidden fixed inset-0 z-50 flex justify-end bg-black/60" role="dialog" aria-modal="true" aria-labelledby="wishlist-title">
      <div class="panel-right flex w-full max-w-md flex-col bg-light-surface-container-lowest p-gutter-md sm:p-gutter-lg border-l border-light-outline-variant">
        <div class="flex items-center justify-between border-b border-light-outline-variant pb-gutter-md">
          <h2 id="wishlist-title" class="font-headline text-headline-md text-light-primary">Saved Sarees</h2>
          ${closeBtn('Close saved sarees')}
        </div>
        <div id="wishlist-items" class="flex-1 overflow-y-auto py-gutter-md flex flex-col gap-gutter-md"></div>
        <a href="${url('pages/wishlist.html')}" class="rounded-full border border-light-primary py-gutter-sm text-center text-light-primary hover:bg-light-surface-container-low"><span class="font-label text-label-md">Open Wishlist Page</span></a>
      </div>
    </div>

    <div id="toast" class="hidden fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-[70] rounded-full bg-brand-maroon px-gutter-lg py-gutter-sm text-center text-light-on-surface border border-brand-gold" role="status" aria-live="polite">
      <span id="toast-msg" class="font-label text-label-md"></span>
    </div>`;
  }

  // ---------- Mini item rows (drawers) ----------
  const emptyMsg = t => `<p class="font-body text-body-md text-light-on-surface-variant py-gutter-xl text-center">${t}</p>`;
  function bagRows() {
    if (VW.bag.isEmpty()) return emptyMsg('Your bag is currently empty. Explore our handloom weaves to add a saree.');
    return VW.bag.items().map(({ saree: s, qty }) => `
      <div class="flex items-center gap-gutter-md rounded-md border border-light-outline-variant p-gutter-sm">
        <img src="${esc(VW.imgSrc(s))}" alt="${esc(s.name)}" class="img-fallback h-20 w-16 rounded-sm object-cover">
        <div class="flex-1 min-w-0 flex flex-col gap-gutter-xs">
          <a href="${url('pages/product.html?id=' + s.id)}" class="font-title text-title-md text-light-on-surface hover:text-light-primary">${esc(s.name)}</a>
          <span class="font-mono text-mono-sm text-light-primary tabular-nums">${formatINR(s.price)}</span>
          <div class="flex items-center gap-gutter-sm pt-gutter-xs">
            <button type="button" data-qty="${s.id}" data-delta="-1" aria-label="Decrease quantity" class="h-7 w-7 rounded-full border border-light-outline-variant hover:border-light-primary">−</button>
            <span class="font-mono text-mono-sm tabular-nums" aria-label="Quantity">${qty}</span>
            <button type="button" data-qty="${s.id}" data-delta="1" aria-label="Increase quantity" class="h-7 w-7 rounded-full border border-light-outline-variant hover:border-light-primary">+</button>
            <button type="button" data-remove="${s.id}" class="ml-auto font-label text-label-md text-light-on-surface-variant underline hover:text-light-primary">Remove</button>
          </div>
        </div>
      </div>`).join('');
  }
  function wishRows() {
    const list = VW.wishlist.ids().map(VW.byId);
    if (!list.length) return emptyMsg('No saved sarees yet. Tap the heart on any saree to keep it here.');
    return list.map(s => `
      <div class="flex items-center gap-gutter-md rounded-md border border-light-outline-variant p-gutter-sm">
        <img src="${esc(VW.imgSrc(s))}" alt="${esc(s.name)}" class="img-fallback h-20 w-16 rounded-sm object-cover">
        <div class="flex-1 min-w-0 flex flex-col gap-gutter-xs">
          <a href="${url('pages/product.html?id=' + s.id)}" class="font-title text-title-md text-light-on-surface hover:text-light-primary">${esc(s.name)}</a>
          <span class="font-mono text-mono-sm text-light-primary tabular-nums">${VW.priceText(s)}</span>
          <div class="flex items-center gap-gutter-sm pt-gutter-xs">
            ${VW.hasPrice(s) ? `<button type="button" data-add="${s.id}" class="rounded-full bg-light-primary px-gutter-md py-1 text-light-on-primary font-label text-label-md">Add to Bag</button>` : `<a href="${VW.esc(VW.enquiryURL(s))}" target="_blank" rel="noopener" class="rounded-full border border-light-primary px-gutter-md py-1 text-light-primary font-label text-label-md">Enquire</a>`}
            <button type="button" data-wish="${s.id}" class="font-label text-label-md text-light-on-surface-variant underline hover:text-light-primary">Remove</button>
          </div>
        </div>
      </div>`).join('');
  }

  function refresh() {
    const wc = $('#wishlist-count');
    wc.textContent = VW.wishlist.size();
    wc.classList.toggle('hidden', VW.wishlist.size() === 0);
    wc.classList.toggle('inline-flex', VW.wishlist.size() > 0);
    $('#bag-count').textContent = VW.bag.count();
    $('#bag-subtotal').textContent = formatINR(VW.bag.total());
    const bt = VW.totals();
    $('#bag-shipping').textContent = VW.bag.isEmpty() ? '—' : bt.shipping ? `${formatINR(bt.shipping)} (free above ${formatINR(VW.freeDeliveryAbove())})` : 'Free';
    const co = $('#checkout-btn');
    co.classList.toggle('pointer-events-none', VW.bag.isEmpty());
    co.classList.toggle('opacity-40', VW.bag.isEmpty());
    $('#bag-items').innerHTML = bagRows();
    $('#wishlist-items').innerHTML = wishRows();
    VW.fixBrokenImages();
  }

  // ---------- Overlay open/close ----------
  let lastFocus = null;
  function openOverlay(id) {
    $$('.overlay').forEach(o => o.classList.add('hidden'));
    lastFocus = document.activeElement;
    const el = document.getElementById(id);
    el.classList.remove('hidden');
    document.body.classList.add('no-scroll');
    const f = el.querySelector('[data-close]');
    if (f) f.focus();
  }
  function closeOverlay(el) {
    el.classList.add('hidden');
    if (!$$('.overlay').some(o => !o.classList.contains('hidden'))) document.body.classList.remove('no-scroll');
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }
  VW.openOverlay = openOverlay;

  // ---------- Mount ----------
  function mount() {
    $('#site-header').innerHTML = headerHTML();
    $('#site-footer').innerHTML = footerHTML();
    $('#site-overlays').innerHTML = overlaysHTML();
    $('#year').textContent = new Date().getFullYear();

    $('#open-menu-btn').addEventListener('click', () => openOverlay('mobile-menu'));
    $('#open-bag-btn').addEventListener('click', () => openOverlay('bag-drawer'));
    $('#wishlist-btn').addEventListener('click', () => openOverlay('wishlist-drawer'));
    $('#toggle-mobile-search').addEventListener('click', e => {
      const box = $('#mobile-search');
      const open = box.classList.toggle('hidden') === false;
      e.currentTarget.setAttribute('aria-expanded', String(open));
      if (open) $('#mobile-search-input').focus();
    });

    // Search: filter live when the page has a catalog, otherwise jump to the shop page.
    $$('[data-search-input]').forEach(i => i.addEventListener('input', e => {
      $$('[data-search-input]').forEach(o => { if (o !== e.target) o.value = e.target.value; });
      if (VW.onSearch) VW.onSearch(e.target.value);
    }));
    ['#header-search-form', '#mobile-search-form'].forEach(sel => $(sel).addEventListener('submit', e => {
      e.preventDefault();
      const q = e.target.querySelector('input').value.trim();
      if (VW.onSearch) { document.activeElement.blur(); const g = $('#product-grid'); if (g) g.scrollIntoView({ behavior: 'smooth' }); }
      else location.href = url('pages/shop.html' + (q ? '?q=' + encodeURIComponent(q) : ''));
    }));

    document.addEventListener('click', e => {
      const close = e.target.closest('[data-close]');
      if (close) return closeOverlay(close.closest('.overlay'));
      if (e.target.classList.contains('overlay')) return closeOverlay(e.target);
      if (e.target.closest('#mobile-menu a')) closeOverlay($('#mobile-menu'));
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const open = $$('.overlay').filter(o => !o.classList.contains('hidden')).pop();
      if (open) closeOverlay(open);
    });

    $('#newsletter-form').addEventListener('submit', e => {
      e.preventDefault();
      const list = VW.store.get('vw-newsletter', []);
      const email = e.target.querySelector('input').value.trim();
      if (list.some(x => x.email.toLowerCase() === email.toLowerCase())) { VW.toast('You are already subscribed.'); e.target.reset(); return; }
      list.push({ email, status: 'active', at: new Date().toISOString() });
      VW.store.set('vw-newsletter', list);
      e.target.reset();
      VW.toast('Thank you for subscribing to Vastrika Weaves.');
    });

    // Fill [data-site="contact.phone"] etc. from assets/js/data/site.js (bracketed values show as placeholders)
    $$('[data-site]').forEach(el => {
      const v = el.dataset.site.split('.').reduce((o, k) => (o ? o[k] : undefined), SITE);
      if (v == null) return;
      el.textContent = v;
      if (/^\[.*\]$/.test(v)) el.classList.add('ph-text');
    });

    VW.onChange(refresh);
    refresh();
    if (typeof VW.onReady === 'function') VW.onReady();
  }
  mount();
})();
