/* Core helpers shared by every page: DOM utils, storage, wishlist, bag, toast, image placeholders. */
(function () {
  'use strict';
  const VW = (window.VW = window.VW || {});

  // `data-root` on <body> is "" on index.html and "../" on pages/*.html
  VW.root = document.body.dataset.root || '';
  VW.url = path => VW.root + path;

  VW.$ = (sel, root = document) => root.querySelector(sel);
  VW.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  // Catalog: the Supabase "catalog" table is the source of truth (loaded by data/catalog-db.js into window.SAREES).
  // Only when the database could not be reached do the old local admin edits (localStorage 'vw-products')
  // override the built-in list in data/products.js.
  // Each saree may carry: discount (%), active (false hides it), stock (number|null), images (extra photo URLs).
  VW.RAW_SAREES = () => {
    if (window.VW_CATALOG_SOURCE && window.VW_CATALOG_SOURCE !== 'static') return window.SAREES || [];
    try { const v = JSON.parse(localStorage.getItem('vw-products')); if (Array.isArray(v)) return v; } catch { /* ignore */ }
    return window.SAREES || [];
  };
  VW.SAREES = VW.RAW_SAREES().filter(s => s.active !== false).map(s => {
    const d = Math.min(90, Math.max(0, Number(s.discount) || 0));
    return { ...s, mrp: s.price, price: d ? Math.round(s.price * (1 - d / 100)) : s.price };
  });
  // Sample (placeholder) cards, one per category — see SITE.sampleCards. Never sellable and never on a product page.
  VW.SAMPLES = (window.SAMPLE_CARDS || []).slice();
  VW.inStock = s => s && (s.stock === null || s.stock === undefined || Number(s.stock) > 0);
  VW.byId = id => VW.SAREES.find(s => s.id === id);
  // Sarees without a price in the sheet are shown as "Price on request" and sold by enquiry, never added to the bag.
  VW.hasPrice = s => !!s && s.price !== null && s.price !== undefined && Number(s.price) > 0;
  VW.priceText = s => (VW.hasPrice(s) ? VW.formatINR(s.price) : 'Price on request');
  VW.enquiryURL = s => {
    const num = String(((window.SITE || {}).contact || {}).whatsapp || '').replace(/\D/g, '');
    const msg = `Hi Vastrika Weaves, I'd like to know the price and availability of ${s.name} (SKU ${s.sku || s.id}).`;
    return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
  };
  VW.formatINR = n => '₹' + Number(n).toLocaleString('en-IN');
  VW.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Storage ----------
  VW.store = {
    get(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } },
  };

  // ---------- Tiny event bus ----------
  const listeners = [];
  VW.onChange = fn => listeners.push(fn);
  const emit = () => listeners.forEach(fn => fn());

  // ---------- Wishlist + bag (bag keeps { id, qty } only so catalog edits always apply) ----------
  let wishlist = new Set(VW.store.get('vw-wishlist', []).filter(VW.byId));
  let bag = VW.store.get('vw-bag', []).filter(i => VW.byId(i.id) && VW.hasPrice(VW.byId(i.id)) && i.qty > 0);

  VW.wishlist = { has: id => wishlist.has(id), ids: () => [...wishlist], size: () => wishlist.size };
  VW.bag = {
    items: () => bag.map(i => ({ ...i, saree: VW.byId(i.id) })),
    count: () => bag.reduce((n, i) => n + i.qty, 0),
    total: () => bag.reduce((n, i) => n + VW.byId(i.id).price * i.qty, 0),
    isEmpty: () => bag.length === 0,
  };

  // ---------- Coupons (created in the admin panel, stored in 'vw-coupons') ----------
  VW.coupons = {
    all: () => VW.store.get('vw-coupons', []),
    // Returns { ok, discount, message, coupon }
    validate(code, total) {
      const c = VW.coupons.all().find(x => x.code.toUpperCase() === String(code || '').trim().toUpperCase());
      if (!c) return { ok: false, discount: 0, message: 'Invalid coupon code' };
      if (!c.active) return { ok: false, discount: 0, message: 'This coupon is disabled' };
      if (total < (Number(c.min) || 0)) return { ok: false, discount: 0, message: `Minimum order ${VW.formatINR(c.min)} required` };
      const raw = c.type === 'percent' ? total * Number(c.value) / 100 : Number(c.value);
      const discount = Math.min(total, Math.round(raw));
      return { ok: true, discount, coupon: c, message: `${c.code} applied — you save ${VW.formatINR(discount)}` };
    },
  };
  VW.applyCoupon = code => { VW.store.set('vw-coupon', code || ''); emit(); };
  // Bag totals including any applied coupon (silently dropped if it stopped being valid).
  VW.totals = () => {
    const subtotal = VW.bag.total();
    const code = VW.store.get('vw-coupon', '');
    const r = code ? VW.coupons.validate(code, subtotal) : { ok: false, discount: 0 };
    const discount = r.ok ? r.discount : 0;
    const shipping = VW.shippingFor(subtotal - discount);
    return { subtotal, discount, shipping, code: r.ok ? r.coupon.code : '', total: subtotal - discount + shipping };
  };
  // Delivery is free when the bill (after any coupon) is above SITE.shipping.freeAbove; otherwise a flat charge applies.
  const shipCfg = () => ((window.SITE || {}).shipping || {});
  VW.freeDeliveryAbove = () => Number(shipCfg().freeAbove ?? 2999);
  VW.shippingFor = amount => (amount > 0 && amount <= VW.freeDeliveryAbove() ? Number(shipCfg().charge ?? 100) : 0);

  // Reduce tracked stock after an order (only sarees that have a numeric stock).
  VW.decrementStock = items => {
    const raw = VW.RAW_SAREES().map(x => ({ ...x }));
    let changed = false;
    items.forEach(i => { const r = raw.find(x => x.id === i.id); if (r && typeof r.stock === 'number') { r.stock = Math.max(0, r.stock - i.qty); changed = true; } });
    if (changed) VW.store.set('vw-products', raw);
  };

  // ---------- Abandoned-cart tracking (read by the admin panel, key 'vw-carts') ----------
  VW.trackCart = (contact = {}) => {
    if (VW.bag.isEmpty() || !(contact.email || contact.phone)) return;
    let sid = VW.store.get('vw-sid', '');
    if (!sid) { sid = Math.random().toString(16).slice(2, 10); VW.store.set('vw-sid', sid); }
    const carts = VW.store.get('vw-carts', []);
    let rec = carts.find(c => c.sid === sid && c.status !== 'converted');
    if (!rec) { rec = { sid, status: 'active' }; carts.push(rec); }
    Object.assign(rec, contact, {
      items: VW.bag.items().map(i => ({ id: i.id, name: i.saree.name, qty: i.qty, price: i.saree.price, image: i.saree.image })),
      total: VW.totals().total, lastActive: new Date().toISOString(),
    });
    VW.store.set('vw-carts', carts);
  };
  VW.markCartConverted = () => {
    const sid = VW.store.get('vw-sid', '');
    const carts = VW.store.get('vw-carts', []);
    carts.forEach(c => { if (c.sid === sid && c.status !== 'converted') c.status = 'converted'; });
    VW.store.set('vw-carts', carts);
  };

  VW.toggleWishlist = id => {
    if (!VW.byId(id)) return;
    if (wishlist.has(id)) { wishlist.delete(id); VW.toast('Removed from saved sarees'); }
    else { wishlist.add(id); VW.toast('Saved to your wishlist'); }
    VW.store.set('vw-wishlist', [...wishlist]);
    emit();
  };
  VW.addToBag = (id, qty = 1) => {
    const s = VW.byId(id);
    if (!s) return;
    if (!VW.inStock(s)) { VW.toast(`${s.name} is out of stock`); return; }
    if (!VW.hasPrice(s)) { VW.toast('Price on request — please message us on WhatsApp'); return; }
    const found = bag.find(i => i.id === id);
    if (found) found.qty += qty; else bag.push({ id, qty });
    VW.store.set('vw-bag', bag);
    VW.toast(`Added ${s.name} to Bag`);
    emit();
  };
  VW.updateQty = (id, delta) => {
    const item = bag.find(i => i.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) bag = bag.filter(i => i.id !== id);
    VW.store.set('vw-bag', bag);
    emit();
  };
  VW.clearBag = () => { bag = []; VW.store.set('vw-bag', bag); emit(); };

  // ---------- Toast ----------
  let toastTimer;
  VW.toast = msg => {
    const toast = VW.$('#toast');
    if (!toast) return;
    VW.$('#toast-msg').textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 2600);
  };

  // ---------- Image placeholders ----------
  // Any <img class="img-fallback"> whose file is missing swaps to a branded placeholder.
  const PALETTES = [['#420810', '#C9A262'], ['#6B1426', '#C9A262'], ['#0C0607', '#F4EBDD'], ['#140A0C', '#C9A262']];
  VW.placeholder = label => {
    const [bg, fg] = PALETTES[[...label].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTES.length];
    const text = VW.esc(label.length > 34 ? label.slice(0, 32) + '…' : label);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice">
      <defs><pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M20 4 L36 20 L20 36 L4 20 Z" fill="none" stroke="${fg}" stroke-opacity=".22" stroke-width="1.2"/>
        <circle cx="20" cy="20" r="2.2" fill="${fg}" fill-opacity=".35"/></pattern></defs>
      <rect width="400" height="500" fill="${bg}"/><rect width="400" height="500" fill="url(#p)"/>
      <rect x="0" y="430" width="400" height="10" fill="${fg}" fill-opacity=".55"/>
      <rect x="0" y="446" width="400" height="3" fill="${fg}" fill-opacity=".55"/>
      <text x="200" y="228" text-anchor="middle" font-family="Georgia,serif" font-size="22" fill="${fg}">Vastrika Weaves</text>
      <text x="200" y="260" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" fill="${fg}" fill-opacity=".9">${text}</text>
      <text x="200" y="290" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" letter-spacing="2" fill="${fg}" fill-opacity=".6">PHOTO PLACEHOLDER</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  document.addEventListener('error', e => {
    const img = e.target;
    if (img.tagName !== 'IMG' || !img.classList.contains('img-fallback') || img.dataset.fallback) return;
    img.dataset.fallback = '1';
    img.src = VW.placeholder((img.alt || 'Saree').split(' with ')[0]);
  }, true);
  VW.fixBrokenImages = (root = document) => VW.$$('img.img-fallback', root).forEach(img => {
    if (img.complete && img.naturalWidth === 0 && img.src && !img.dataset.fallback) img.dispatchEvent(new Event('error'));
  });
  VW.imgSrc = s => { const i = (s.images && s.images[0]) || s.image; return /^(https?:|data:)/.test(i) ? i : VW.url(i); };

  // ---------- Product card (used by home, shop, wishlist, related items) ----------
  VW.sampleCardHTML = s => {
    const { esc } = VW;
    const num = String(((window.SITE || {}).contact || {}).whatsapp || '').replace(/\D/g, '');
    const msg = `Hi Vastrika Weaves, I'm interested in ${s.leaf} sarees (${s.kind}). Please let me know what is available.`;
    const bg = s.colourHex ? `radial-gradient(circle at 30% 22%, ${s.colourHex}, #140A0C 78%)` : 'radial-gradient(circle at 30% 22%, #6B1426, #140A0C 75%)';
    return `
      <article class="vw-sample group flex h-full flex-col justify-between overflow-hidden rounded-md p-gutter-sm sm:p-gutter-md gap-gutter-sm sm:gap-gutter-md" data-sample="${esc(s.id)}">
        <div class="flex flex-col gap-gutter-sm">
          <div class="vw-sample-art relative flex h-56 sm:h-72 w-full flex-col items-center justify-center gap-gutter-xs overflow-hidden rounded-sm text-center" style="background:${bg}" role="img" aria-label="Category card for ${esc(s.leaf)} sarees">
            <span class="material-symbols-outlined text-light-primary" style="font-size:44px" aria-hidden="true">checkroom</span>
            <span class="px-gutter-md font-display text-title-lg text-light-on-surface">${esc(s.leaf)}</span>
            <span class="font-label text-label-sm text-light-on-surface-variant">${esc(s.kind)}</span>
          </div>
          <header class="flex flex-col gap-gutter-xs pt-gutter-xs">
            <h3 class="font-title text-label-lg sm:text-title-md text-light-on-surface">${esc(s.name)}</h3>
            <p class="font-body text-body-sm text-light-on-surface-variant">${esc(s.subtitle)}</p>
          </header>
        </div>
        <a href="https://wa.me/${num}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" class="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full border border-light-primary px-gutter-sm sm:px-gutter-md py-gutter-sm text-light-primary transition-colors duration-state-change hover:bg-light-primary hover:text-light-on-primary">
          <span class="material-symbols-outlined text-title-md" aria-hidden="true">notifications</span><span class="font-label text-label-md sm:text-label-lg">Ask about this</span>
        </a>
      </article>`;
  };
  VW.cardHTML = s => {
    if (s && s.sample) return VW.sampleCardHTML(s);
    const { esc, formatINR } = VW;
    const wished = VW.wishlist.has(s.id);
    const href = VW.url('pages/product.html?id=' + s.id);
    return `
      <article class="group flex h-full flex-col justify-between overflow-hidden rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-sm sm:p-gutter-md gap-gutter-sm sm:gap-gutter-md transition-colors duration-state-change hover:border-brand-gold">
        <div class="flex flex-col gap-gutter-sm">
          <div class="relative overflow-hidden rounded-sm bg-light-surface-container">
            <a href="${href}" class="block w-full" aria-label="View details of ${esc(s.name)}">
              <img src="${esc(VW.imgSrc(s))}" alt="${esc(s.name)}" loading="lazy" class="img-fallback h-56 sm:h-72 w-full object-cover object-top transition-transform duration-surface-enter group-hover:scale-105">
            </a>
            ${s.badge ? `<span class="absolute top-2 left-2 rounded-full bg-light-surface-container-lowest/95 px-gutter-sm py-0.5 font-label text-label-sm text-light-primary border border-light-outline-variant">${esc(s.badge)}</span>` : ''}
            <button type="button" data-wish="${s.id}" aria-pressed="${wished}" aria-label="${wished ? 'Remove' : 'Save'} ${esc(s.name)} ${wished ? 'from' : 'to'} wishlist" class="absolute top-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:border-brand-gold">
              <span class="material-symbols-outlined text-title-md" style="font-variation-settings: 'FILL' ${wished ? 1 : 0};" aria-hidden="true">favorite</span>
            </button>
          </div>
          <header class="flex flex-col gap-gutter-xs pt-gutter-xs">
            <h3 class="font-title text-label-lg sm:text-title-md text-light-on-surface"><a href="${href}" class="hover:text-light-primary">${esc(s.name)}</a></h3>
            <p class="font-body text-body-sm text-light-on-surface-variant">${esc(s.subtitle)}</p>
          </header>
        </div>
        <div class="flex flex-col gap-gutter-sm">
          <div class="flex flex-wrap items-center justify-between gap-x-gutter-sm">
            <span class="font-mono text-mono-md text-light-on-surface tabular-nums">${VW.hasPrice(s) ? formatINR(s.price) : '<span class="font-label text-label-md text-light-secondary">Price on request</span>'}${VW.hasPrice(s) && s.mrp > s.price ? ` <s class="text-light-outline text-mono-sm">${formatINR(s.mrp)}</s>` : ''}</span>
            ${VW.inStock(s) ? '<span class="font-label text-label-sm text-light-secondary">Ready to Ship</span>' : '<span class="font-label text-label-sm text-light-error">Out of stock</span>'}
          </div>
          ${VW.hasPrice(s) ? `<button type="button" data-add="${s.id}" class="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-primary px-gutter-sm sm:px-gutter-md py-gutter-sm text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container hover:text-light-on-surface">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">shopping_bag</span>
            <span class="font-label text-label-md sm:text-label-lg">Add to Bag</span>
          </button>` : `<a href="${esc(VW.enquiryURL(s))}" target="_blank" rel="noopener" class="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full border border-light-primary px-gutter-sm sm:px-gutter-md py-gutter-sm text-light-primary transition-colors duration-state-change hover:bg-light-primary hover:text-light-on-primary">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">chat</span>
            <span class="font-label text-label-md sm:text-label-lg">Enquire</span>
          </a>`}
        </div>
      </article>`;
  };

  // Delegated clicks for card buttons work on every page, including dynamically rendered ones.
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-add],[data-wish],[data-qty],[data-remove]');
    if (!t) return;
    if (t.dataset.add) VW.addToBag(t.dataset.add);
    else if (t.dataset.wish) VW.toggleWishlist(t.dataset.wish);
    else if (t.dataset.qty) VW.updateQty(t.dataset.qty, Number(t.dataset.delta));
    else if (t.dataset.remove) VW.updateQty(t.dataset.remove, -Infinity);
  });
})();
