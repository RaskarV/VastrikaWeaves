/* Product detail page: pages/product.html?id=vw-01 */
(function () {
  'use strict';
  const VW = window.VW, SITE = window.SITE;
  const { $, $$, esc, formatINR, url } = VW;
  const id = new URLSearchParams(location.search).get('id');
  const s = VW.byId(id);
  const root = $('#product-root');

  if (!s) {
    let robots = document.head.querySelector('meta[name="robots"]');
    if (!robots) { robots = document.createElement('meta'); robots.name = 'robots'; document.head.appendChild(robots); }
    robots.content = 'noindex, follow';
    document.title = 'Saree not found — Vastrika Weaves';
    root.innerHTML = `<div class="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl text-center">
      <p class="font-title text-title-md text-light-on-surface mb-gutter-sm">We couldn't find that saree.</p>
      <a href="${url('pages/shop.html')}" class="inline-flex rounded-full bg-light-primary px-gutter-lg py-gutter-sm text-light-on-primary"><span class="font-label text-label-md">Browse all sarees</span></a></div>`;
    return;
  }
  document.title = `${s.name} — ${s.fabric || s.weave} Saree | Vastrika Weaves`;

  // ---------- SEO: per-saree description, canonical, Open Graph, Twitter and Product JSON-LD ----------
  (function seo() {
    const base = String(SITE.url || '').replace(/\/$/, '');
    const abs = p => (/^https?:/.test(p) ? p : base + '/' + String(p).replace(/^(\.\.\/|\.\/|\/)+/, ''));
    const pageUrl = `${base}/pages/product.html?id=${encodeURIComponent(s.id)}`;
    const clip = (t, n) => (t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
    const title = `${s.name} — ${s.fabric || s.weave} Saree | Vastrika Weaves`;
    const desc = clip(`${s.fabric || s.weave} saree: ${s.name} — ${s.subtitle}. ${s.description}`, 158);
    const image = abs(VW.imgSrc(s));
    const put = (sel, make, attr, val) => {
      let el = document.head.querySelector(sel);
      if (!el) { el = document.createElement(make); document.head.appendChild(el); }
      el.setAttribute(attr[0], attr[1]); el.setAttribute('content', val);
    };
    put('meta[name="description"]', 'meta', ['name', 'description'], desc);
    [['og:title', title], ['og:description', desc], ['og:url', pageUrl], ['og:image', image], ['og:type', 'product']]
      .forEach(([k, v]) => put(`meta[property="${k}"]`, 'meta', ['property', k], v));
    [['twitter:title', title], ['twitter:description', desc], ['twitter:image', image]]
      .forEach(([k, v]) => put(`meta[name="${k}"]`, 'meta', ['name', k], v));
    let canon = document.head.querySelector('link[rel="canonical"]');
    if (!canon) { canon = document.createElement('link'); canon.rel = 'canonical'; document.head.appendChild(canon); }
    canon.href = pageUrl;

    const images = [image, ...(Array.isArray(s.images) ? s.images.slice(1).map(abs) : [])];
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': pageUrl + '#product',
      name: s.name,
      description: s.description,
      image: images,
      sku: s.id,
      category: `${s.fabricMaster || s.weave} saree`,
      color: s.colourLabel || s.colour || undefined,
      material: s.fabric || undefined,
      brand: { '@type': 'Brand', name: 'Vastrika Weaves' },
      offers: {
        '@type': 'Offer',
        url: pageUrl,
        priceCurrency: 'INR',
        price: String(s.price),
        itemCondition: 'https://schema.org/NewCondition',
        availability: VW.inStock(s) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        seller: { '@type': 'Organization', name: 'Vastrika Weaves' },
      },
    };
    if (!VW.hasPrice(s)) delete ld.offers;   // no price yet: valid Product without an Offer
    const crumbs = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: base + '/' },
        { '@type': 'ListItem', position: 2, name: 'Shop Sarees Online', item: base + '/pages/shop.html' },
        { '@type': 'ListItem', position: 3, name: s.name, item: pageUrl },
      ],
    };
    [ld, crumbs].forEach(obj => {
      const tag = document.createElement('script');
      tag.type = 'application/ld+json'; tag.textContent = JSON.stringify(obj);
      document.head.appendChild(tag);
    });
  })();

  const isAbs = p => /^(https?:|data:)/.test(p);
  const slots = Array.isArray(s.images) && s.images.length
    ? s.images
    : [s.image, ...Array.from({ length: s.gallery || 0 }, (_, i) => s.image.replace(/\.jpg$/, `-${i + 2}.jpg`))];
  const spec = (k, v, ph) => `<div class="flex justify-between gap-gutter-md border-b border-light-outline-variant py-gutter-sm"><dt class="font-body text-body-sm text-light-on-surface-variant">${k}</dt><dd class="font-body text-body-sm text-light-on-surface text-right">${ph ? `<span class="ph-text">${esc(v)}</span>` : esc(v)}</dd></div>`;
  const src_ = p => (isAbs(p) ? p : url(p));
  const isPh = v => /^\[.*\]$/.test(v || '');

  function render() {
    const wished = VW.wishlist.has(s.id);
    root.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
      <div class="lg:col-span-7 flex flex-col gap-gutter-md">
        <div class="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-sm">
          <img id="main-img" src="${esc(src_(slots[0]))}" alt="${esc(s.name)}" class="img-fallback w-full h-[420px] sm:h-[560px] object-contain bg-light-surface-container rounded-md">
        </div>
        <div class="grid grid-cols-4 gap-gutter-sm">
          ${slots.map((p, i) => `<button type="button" class="thumb" data-thumb="${i}" aria-pressed="${i === 0}" aria-label="Photo ${i + 1}"><img src="${esc(src_(p))}" alt="${esc(s.name)} photo ${i + 1}" class="img-fallback h-24 w-full object-cover object-top"></button>`).join('')}
        </div>
      </div>
      <div class="lg:col-span-5 flex flex-col gap-gutter-md">
        ${s.badge ? `<span class="self-start rounded-full border border-brand-gold px-gutter-sm py-0.5 font-label text-label-sm text-light-secondary uppercase tracking-wider">${esc(s.badge)}</span>` : ''}
        <div class="flex flex-col gap-gutter-xs">
          <h1 class="font-headline text-display-md-mobile lg:text-display-md text-light-on-surface">${esc(s.name)}</h1>
          <p class="font-body text-body-md text-light-on-surface-variant">${esc(s.subtitle)} · ${esc(s.weave)}</p>
        </div>
        <div class="flex items-baseline gap-gutter-md">
          ${VW.hasPrice(s)
            ? `<span class="font-mono text-title-lg text-light-primary tabular-nums">${formatINR(s.price)}</span>${s.mrp > s.price ? `<s class="font-mono text-mono-sm text-light-outline">${formatINR(s.mrp)}</s>` : ''}<span class="font-body text-body-sm text-light-on-surface-variant">Inclusive of taxes · Free delivery above ₹2,999</span>`
            : `<span class="font-title text-title-lg text-light-primary">Price on request</span><span class="font-body text-body-sm text-light-on-surface-variant">Message us for the price and availability</span>`}
        </div>
        ${!VW.inStock(s) ? `<p class="font-label text-label-md text-light-error">Out of stock</p>` : s.stock ? `<p class="font-label text-label-md text-light-error">Only ${s.stock} left</p>` : ''}
        <p class="font-body text-body-md text-light-on-surface-variant">${esc(s.description)}</p>
        ${(s.features || []).length ? `<ul class="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-md gap-y-gutter-xs font-body text-body-sm text-light-on-surface">${s.features.map(f => `<li class="flex items-start gap-gutter-xs"><span class="material-symbols-outlined text-title-md text-light-secondary" aria-hidden="true">check</span><span>${esc(f)}</span></li>`).join('')}</ul>` : ''}
        <ul class="flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface-variant">
          <li class="flex items-center gap-gutter-sm"><span class="material-symbols-outlined text-title-md text-light-secondary" aria-hidden="true">straighten</span>${esc(s.length)}</li>
          <li class="flex items-center gap-gutter-sm"><span class="material-symbols-outlined text-title-md text-light-secondary" aria-hidden="true">content_cut</span>Fall &amp; pico on request, charged extra</li>
          <li class="flex items-center gap-gutter-sm"><span class="material-symbols-outlined text-title-md text-light-secondary" aria-hidden="true">local_shipping</span>Ships in 2–3 days · Free delivery above ₹2,999</li>
        </ul>
        <div class="flex items-center gap-gutter-sm pt-gutter-sm">
          ${VW.hasPrice(s)
            ? `<button type="button" data-add="${s.id}" class="flex-1 inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-primary px-gutter-md py-gutter-md text-light-on-primary hover:bg-light-primary-container hover:text-light-on-surface">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">shopping_bag</span><span class="font-label text-label-lg">Add to Bag</span>
          </button>`
            : `<a href="${esc(VW.enquiryURL(s))}" target="_blank" rel="noopener" class="flex-1 inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-primary px-gutter-md py-gutter-md text-light-on-primary hover:bg-light-primary-container hover:text-light-on-surface">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">chat</span><span class="font-label text-label-lg">Enquire on WhatsApp</span>
          </a>`}
          <button type="button" data-wish="${s.id}" aria-pressed="${wished}" aria-label="${wished ? 'Remove from' : 'Save to'} wishlist" class="inline-flex h-12 w-12 items-center justify-center rounded-full border border-light-outline-variant text-light-primary hover:border-brand-gold">
            <span class="material-symbols-outlined text-title-lg" style="font-variation-settings: 'FILL' ${wished ? 1 : 0};" aria-hidden="true">favorite</span>
          </button>
        </div>
        <a href="${url('pages/styling.html?saree=' + s.id)}" class="inline-flex items-center justify-center gap-gutter-sm rounded-full border border-light-primary px-gutter-lg py-gutter-sm text-light-primary hover:bg-light-surface-container-low">
          <span class="material-symbols-outlined text-title-md" aria-hidden="true">videocam</span><span class="font-label text-label-md">See it live on a video call</span>
        </a>

        <form id="pin-form" class="flex flex-col gap-gutter-xs border-t border-light-outline-variant pt-gutter-md">
          <label class="field"><span>Check delivery to your PIN code</span>
            <div class="flex gap-gutter-sm"><input name="pin" inputmode="numeric" maxlength="6" pattern="[1-9][0-9]{5}" placeholder="6-digit PIN"><button type="submit" class="shrink-0 rounded-full bg-light-primary px-gutter-lg text-light-on-primary"><span class="font-label text-label-md">Check</span></button></div>
          </label>
          <p id="pin-result" class="font-body text-body-sm text-light-on-surface-variant" role="status"></p>
        </form>

        <dl class="border-t border-light-outline-variant">
          ${spec('Weave', s.weave)}
          ${spec('Fabric', s.fabric, isPh(s.fabric))}
          ${s.fabricMaster ? spec('Category', `${s.fabricMaster} › ${s.fabricSub}`) : ''}
          ${s.colourLabel ? spec('Colour', s.colourLabel) : ''}
          ${(s.occasions || []).length ? spec('Occasion', s.occasions.join(', ')) : spec('Occasion', s.occasion)}
          ${s.state ? spec('Origin', `Pride of ${s.state} · ${s.craft}`) : ''}
          ${s.madeBy ? spec('Made', s.madeBy) : ''}
          ${s.contrastBorder ? spec('Border', 'Contrast border') : ''}
          ${spec('Dimensions', s.length)}
          ${spec('Care', s.care)}
          ${spec('SKU', s.sku, isPh(s.sku))}
        </dl>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-gutter-md lg:gap-gutter-lg mt-gutter-xl">
      <div class="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-sm">
        <span class="material-symbols-outlined text-headline-md text-light-secondary" aria-hidden="true">workspace_premium</span>
        <h2 class="font-title text-title-lg text-light-on-surface">About the weave</h2>
        <p class="font-body text-body-sm text-light-on-surface-variant"><span class="ph-text">[Add 2–3 lines on the history of the ${esc(s.weave)} weave]</span></p>
      </div>
      <div class="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-sm">
        <span class="material-symbols-outlined text-headline-md text-light-secondary" aria-hidden="true">dry_cleaning</span>
        <h2 class="font-title text-title-lg text-light-on-surface">Care</h2>
        <p class="font-body text-body-sm text-light-on-surface-variant">Dry clean only for the first wash. Store in muslin and keep zari away from perfume. <a class="underline text-light-secondary" href="${url('pages/silk-care.html')}">Full care guide</a></p>
      </div>
      <div class="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-sm">
        <span class="material-symbols-outlined text-headline-md text-light-secondary" aria-hidden="true">local_shipping</span>
        <h2 class="font-title text-title-lg text-light-on-surface">Shipping &amp; returns</h2>
        <p class="font-body text-body-sm text-light-on-surface-variant">Free pan-India delivery on orders above ₹2,999 (₹100 below that), in ${SITE.shipping.days}. Unworn sarees with tags can be returned within ${SITE.shipping.returnWindowDays} days. <a class="underline text-light-secondary" href="${url('pages/shipping-returns.html')}">Details</a></p>
      </div>
    </div>

    <section class="mt-gutter-xl lg:mt-section">
      <h2 class="font-display text-display-md-mobile lg:text-display-md text-light-on-surface mb-gutter-lg">You may also love</h2>
      <div class="grid grid-cols-2 lg:grid-cols-4 items-stretch gap-gutter-sm sm:gap-gutter-md lg:gap-gutter-lg">
        ${VW.SAREES.filter(o => o.id !== s.id).sort((a, b) => (b.fabricSub === s.fabricSub) - (a.fabricSub === s.fabricSub) || (b.fabricMaster === s.fabricMaster) - (a.fabricMaster === s.fabricMaster) || (b.occasion === s.occasion) - (a.occasion === s.occasion)).slice(0, 4).map(VW.cardHTML).join('')}
      </div>
    </section>`;

    // Gallery thumbs swap the main photo
    $$('[data-thumb]').forEach(b => b.addEventListener('click', () => {
      const main = $('#main-img'); main.dataset.fallback = '';
      main.src = src_(slots[Number(b.dataset.thumb)]);
      $$('[data-thumb]').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
    }));
    $('#pin-form').addEventListener('submit', e => {
      e.preventDefault();
      const pin = e.target.pin.value.trim();
      $('#pin-result').textContent = /^[1-9][0-9]{5}$/.test(pin)
        ? `Delivery to ${pin}: ${SITE.shipping.days}. (Serviceability check will be connected to the courier partner.)`
        : 'Please enter a valid 6-digit PIN code.';
    });
    VW.fixBrokenImages(root);
  }
  render();
  VW.onChange(render);
})();
