/* Filterable product grid used by the home page ("Curated Edit") and the shop page.
 *
 * Filters follow the client's category sheet (data/taxonomy.js, built from the Excel by tools/build_catalog.py):
 *   Fabric   master -> sub   (Cotton -> Linen Cotton, Muga Cotton, Mull Cotton, Khadi Cotton ...)
 *   State    state  -> craft (Pride of Maharashtra -> Paithani ...)
 *   Occasion (8 Vastrika collections)      Colour (swatches)      Price band
 * Within one filter, picks are OR'd (Silk OR Cotton); across filters they are AND'd.
 * URL: ?fabric=Silk&fabric=Cotton|Muga+Cotton&occasion=Wedding&colour=Red&state=Maharashtra&price=under-1500&q=...
 */

/* ---------------------------------------------------------------- pure logic (no DOM; unit-testable) */
(function (root) {
  'use strict';
  const FACETS = ['occasion', 'wear', 'fabric', 'colour', 'state'];
  const keysOf = {
    fabric: s => (s.fabricMaster ? [s.fabricMaster, s.fabricMaster + '|' + s.fabricSub] : []),
    wear: s => [...new Set((s.wear || []).flatMap(k => [k.split('|')[0], k]))],
    state: s => (s.state ? [s.state, s.state + '|' + s.craft] : []),
    occasion: s => s.occasions || [],
    colour: s => (s.colour ? [s.colour] : []),
  };
  const hasPrice = s => s.price !== null && s.price !== undefined && Number(s.price) > 0;

  const F = {
    FACETS,
    newState: () => ({ occasion: new Set(), wear: new Set(), fabric: new Set(), colour: new Set(), state: new Set(), price: 'All', sort: 'featured', q: '' }),
    facetMatch: (s, f, set) => !set.size || keysOf[f](s).some(k => set.has(k)),
    priceMatch(s, id, bands) {
      if (!id || id === 'All') return true;
      const b = (bands || []).find(x => x.id === id);
      return !b || (hasPrice(s) && s.price >= b.min && s.price < b.max);
    },
    searchMatch(s, q) {
      q = (q || '').trim().toLowerCase();
      if (!q) return true;
      const hay = [s.name, s.sku, s.fabric, s.fabricMaster, s.fabricSub, s.colour, s.colourLabel, (s.occasions || []).join(' '), s.state, s.craft, s.weave, s.subtitle, s.badge].join(' ').toLowerCase();
      return q.split(/\s+/).every(w => hay.includes(w));
    },
    /** does `s` pass every filter, optionally ignoring one facet (used to compute option counts) */
    matches(s, st, bands, skip) {
      for (const f of FACETS) if (f !== skip && !F.facetMatch(s, f, st[f])) return false;
      return F.priceMatch(s, st.price, bands) && F.searchMatch(s, st.q);
    },
    /** mode: 'selected' (default) | 'empty' | 'off' — how the per-category sample cards are used */
    list(all, st, bands, mode) {
      const hit = all.filter(s => F.matches(s, st, bands));
      const samples = hit.filter(s => s.sample);
      const out = hit.filter(s => !s.sample);
      mode = mode || 'selected';
      if (!out.length) return mode === 'off' ? [] : samples;       // nothing in stock for this selection -> show its sample card(s)
      const byPrice = dir => (a, b) => (hasPrice(a) ? 0 : 1) - (hasPrice(b) ? 0 : 1) || dir * (a.price - b.price);
      if (st.sort === 'price-asc') out.sort(byPrice(1));
      else if (st.sort === 'price-desc') out.sort(byPrice(-1));
      else if (st.sort === 'name') out.sort((a, b) => a.name.localeCompare(b.name));
      if (mode === 'selected') return out.concat(samples.filter(x => st[x.facet] && st[x.facet].has(x.key)));   // exact category ticked
      return out;
    },
    /** how many sarees would match if `key` were (also) picked in facet `f`, given every other active filter */
    count(all, st, bands, f, key) {
      let n = 0;
      for (const s of all) if (!s.sample && keysOf[f](s).includes(key) && F.matches(s, st, bands, f)) n++;
      return n;
    },
    total(all, f, key) { return all.reduce((n, s) => n + (!s.sample && keysOf[f](s).includes(key) ? 1 : 0), 0); },
    /** tick / untick a master category (all its subs) */
    toggleMaster(set, master) {
      if (set.has(master)) set.delete(master);
      else { [...set].forEach(k => k.startsWith(master + '|') && set.delete(k)); set.add(master); }
    },
    /** tick / untick one sub category; `visibleSubs` = the subs shown under that master */
    toggleSub(set, master, sub, visibleSubs) {
      const key = master + '|' + sub;
      if (set.has(master)) { set.delete(master); visibleSubs.forEach(x => x !== sub && set.add(master + '|' + x)); }
      else if (set.has(key)) set.delete(key);
      else set.add(key);
      if (visibleSubs.length && visibleSubs.every(x => set.has(master + '|' + x))) {
        visibleSubs.forEach(x => set.delete(master + '|' + x)); set.add(master);
      }
    },
    fromParams(p, st) {
      FACETS.forEach(f => p.getAll(f).forEach(v => v && st[f].add(v)));
      st.price = p.get('price') || 'All'; st.q = p.get('q') || ''; return st;
    },
    toParams(st) {
      const p = new URLSearchParams();
      FACETS.forEach(f => st[f].forEach(v => p.append(f, v)));
      if (st.price !== 'All') p.set('price', st.price);
      if (st.q) p.set('q', st.q);
      return p;
    },
    activeCount: st => FACETS.reduce((n, f) => n + st[f].size, 0) + (st.price !== 'All' ? 1 : 0),
  };
  root.VWFilters = F;
})(typeof window !== 'undefined' ? window : globalThis);

/* ---------------------------------------------------------------- DOM */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const VW = window.VW;
  if (!VW) return;
  const { $, $$, esc } = VW;
  const F = window.VWFilters;
  const TAX = window.TAXONOMY || { fabric: [], occasions: [], colours: [], states: [], priceBands: [] };
  const PAGE = 24;

  const f_ = k => k.split('|')[0];
  VW.mountCatalog = function ({ withUrlParams = false, limit = 0 } = {}) {
    const st = F.newState();
    if (withUrlParams) { F.fromParams(new URLSearchParams(location.search), st); $$('[data-search-input]').forEach(i => (i.value = st.q)); }
    const expanded = new Set(withUrlParams ? [...st.fabric, ...st.wear, ...st.state].map(k => f_(k)) : []);
    let shown = PAGE;
    const mode = (window.SITE && window.SITE.sampleCards) || 'selected';
    const all = VW.SAREES.concat(mode === 'off' ? [] : VW.SAMPLES);
    const treeOf = f => ({ fabric: TAX.fabric, wear: TAX.wear, state: TAX.states })[f];
    const bands = TAX.priceBands;
    const panel = $('#filter-groups');

    // ---- helpers
    const label = (f, k) => { const [a, b] = k.split('|'); const m = f === 'state' ? 'Pride of ' + a : a; return b ? `${m} › ${b}` : m; };
    const cnt = (f, k) => F.count(all, st, bands, f, k);
    const tot = (f, k) => F.total(all, f, k);
    const CHEV = '<span class="material-symbols-outlined text-title-md" aria-hidden="true">expand_more</span>';

    const soon = (n, on) => (n === 0 && !on ? '<span class="vw-soon">sample</span>' : `<span class="vw-count">${n}</span>`);
    function treeHTML(f, tree, title) {
      const set = st[f];
      const rows = tree.map(m => {
        const subs = m.subs || m.crafts || [];
        if (f === 'state' && !tot(f, m.name)) return '';
        const allOn = set.has(m.name);
        const sel = allOn ? subs.length : subs.filter(x => set.has(m.name + '|' + x)).length;
        const open = expanded.has(m.name);
        const mc = cnt(f, m.name), mname = f === 'state' ? 'Pride of ' + m.name : m.name;
        return `<div class="vw-tree ${open ? 'is-open' : ''}">
          <div class="vw-master">
            <label class="vw-check vw-master-check" title="Select every ${esc(mname)} type"><input type="checkbox" data-facet="${f}" data-master="${esc(m.name)}" aria-label="Select all ${esc(mname)}" ${allOn ? 'checked' : ''} ${!allOn && sel > 0 ? 'data-indeterminate="1"' : ''}></label>
            <button type="button" class="vw-master-btn" data-expand="${esc(m.name)}" aria-expanded="${open}"><span class="vw-master-name">${esc(mname)}</span>${sel && !allOn ? `<span class="vw-badge">${sel}</span>` : ''}${soon(mc, allOn)}${CHEV}</button>
          </div>
          ${open ? `<div class="vw-subs" role="group" aria-label="${esc(mname)} types">${subs.map(x => {
            const k = m.name + '|' + x, c = cnt(f, k), on = allOn || set.has(k), none = tot(f, k) === 0;
            return `<div class="vw-row ${c === 0 && !on && !none ? 'is-empty' : ''}"><label class="vw-check"><input type="checkbox" data-facet="${f}" data-master="${esc(m.name)}" data-sub="${esc(x)}" ${on ? 'checked' : ''}><span>${esc(x)}</span></label>${none ? '<span class="vw-soon">sample</span>' : `<span class="vw-count">${c}</span>`}</div>`;
          }).join('')}</div>` : ''}
        </div>`;
      }).join('');
      return group(title, f, rows, st[f].size);
    }
    function flatHTML(f, items, title) {
      const rows = items.map(o => {
        const name = o.name, c = cnt(f, name), on = st[f].has(name), none = tot(f, name) === 0;
        return `<div class="vw-row ${c === 0 && !on && !none ? 'is-empty' : ''}"><label class="vw-check"><input type="checkbox" data-facet="${f}" data-master="${esc(name)}" ${on ? 'checked' : ''}><span>${esc(o.title || name)}</span></label>${none ? '<span class="vw-soon">sample</span>' : `<span class="vw-count">${c}</span>`}</div>`;
      }).join('');
      return group(title, f, rows, st[f].size);
    }
    function colourHTML() {
      const rows = TAX.colours.map(c => {
        const t = tot('colour', c.name);
        const n = cnt('colour', c.name), on = st.colour.has(c.name);
        return `<button type="button" class="vw-swatch ${n === 0 && !on ? 'is-empty' : ''}" data-facet="colour" data-value="${esc(c.name)}" aria-pressed="${on}" title="${esc(c.name)} (${n})"><span class="vw-dot" style="background:${c.hex}"></span><span class="vw-sw-name">${esc(c.name)}</span>${t === 0 ? '<span class="vw-soon">sample</span>' : `<span class="vw-count">${n}</span>`}</button>`;
      }).join('');
      return group('Colour', 'colour', `<div class="vw-swatches">${rows}</div>`, st.colour.size);
    }
    function group(title, f, body, n) {
      return `<details class="vw-group" data-group="${f}" open><summary><span>${title}</span>${n ? `<span class="vw-badge">${n}</span>` : ''}${CHEV}</summary><div class="vw-body">${body}</div></details>`;
    }
    const openState = {};
    function renderPanel() {
      if (!panel) return;
      $$('details.vw-group', panel).forEach(d => (openState[d.dataset.group] = d.open));
      const html = flatHTML('occasion', TAX.occasions, 'Collection') + treeHTML('wear', TAX.wear, 'Occasion Wear') + treeHTML('fabric', TAX.fabric, 'Fabric') + colourHTML() + treeHTML('state', TAX.states, 'Shop by State');
      panel.innerHTML = html;
      $$('details.vw-group', panel).forEach(d => { if (openState[d.dataset.group] === false) d.open = false; });
      $$('input[data-indeterminate]', panel).forEach(i => (i.indeterminate = true));
    }
    function renderChips() {
      const box = $('#active-filters'); if (!box) return;
      const chips = [];
      F.FACETS.forEach(f => st[f].forEach(k => chips.push(`<button type="button" class="vw-chip" data-remove-facet="${f}" data-remove-key="${esc(k)}">${esc(label(f, k))}<span class="material-symbols-outlined" aria-hidden="true">close</span></button>`)));
      if (st.price !== 'All') { const b = bands.find(x => x.id === st.price); chips.push(`<button type="button" class="vw-chip" data-remove-price="1">${esc(b ? b.label : st.price)}<span class="material-symbols-outlined" aria-hidden="true">close</span></button>`); }
      box.innerHTML = chips.length ? chips.join('') + '<button type="button" class="vw-clear" data-clear-all="1">Clear all</button>' : '';
      box.classList.toggle('hidden', !chips.length);
    }

    // ---- main render
    function render(keepShown) {
      if (!keepShown) shown = PAGE;
      const items = F.list(all, st, bands, mode);
      const real = items.filter(s => !s.sample).length;
      const visible = limit ? items.slice(0, limit) : items.slice(0, shown);
      const grid = $('#product-grid'), empty = $('#empty-state');
      const count = $('#result-count');
      if (count) count.textContent = real ? `${real} saree${real === 1 ? '' : 's'}` + (items.length > real ? ` · ${items.length - real} sample card${items.length - real === 1 ? '' : 's'}` : '') : (items.length ? 'No sarees in stock for this category yet — sample card shown' : '0 sarees');
      empty.classList.toggle('hidden', items.length > 0);
      grid.classList.toggle('hidden', items.length === 0);
      grid.innerHTML = visible.map(VW.cardHTML).join('');
      const more = $('#load-more');
      if (more) { more.classList.toggle('hidden', limit || items.length <= visible.length); const b = $('#load-more-btn'); if (b) b.textContent = `Show more (${items.length - visible.length} left)`; }
      // home-page chips = fabric master categories
      $$('[data-filter]').forEach(b => { const v = b.dataset.filter; b.setAttribute('aria-pressed', String(v === 'All' ? st.fabric.size === 0 : st.fabric.size === 1 && st.fabric.has(v))); });
      const sel = $('#sort-select'); if (sel) sel.value = st.sort;
      const pr = $('#price-select'); if (pr) pr.value = st.price;
      const badge = $('#filter-badge'); if (badge) { const n = F.activeCount(st); badge.textContent = n; badge.classList.toggle('hidden', !n); }
      const apply = $('#apply-count'); if (apply) apply.textContent = real;
      renderPanel(); renderChips();
      VW.fixBrokenImages(grid);
      if (withUrlParams) { const q = F.toParams(st).toString(); history.replaceState(null, '', location.pathname + (q ? '?' + q : '')); }
    }

    // ---- events
    if (panel) {
      panel.addEventListener('change', e => {
        const i = e.target.closest('input[data-facet]'); if (!i) return;
        const f = i.dataset.facet, m = i.dataset.master, set = st[f];
        if (i.dataset.sub) {
          const tree = treeOf(f).find(x => x.name === m);
          F.toggleSub(set, m, i.dataset.sub, tree.subs || tree.crafts);
        } else if (f === 'fabric' || f === 'wear' || f === 'state') F.toggleMaster(set, m);
        else set.has(m) ? set.delete(m) : set.add(m);
        render();
      });
      panel.addEventListener('click', e => {
        const sw = e.target.closest('.vw-swatch');
        if (sw) { const v = sw.dataset.value; st.colour.has(v) ? st.colour.delete(v) : st.colour.add(v); render(); return; }
        const ex = e.target.closest('[data-expand]');
        if (ex) { const m = ex.dataset.expand; expanded.has(m) ? expanded.delete(m) : expanded.add(m); renderPanel(); }
      });
    }
    document.addEventListener('click', e => {
      const rm = e.target.closest('[data-remove-facet]');
      if (rm) {
        const f = rm.dataset.removeFacet, k = rm.dataset.removeKey, set = st[f];
        if (k.includes('|') && !set.has(k)) return;
        set.delete(k); render(); return;
      }
      if (e.target.closest('[data-remove-price]')) { st.price = 'All'; render(); return; }
      if (e.target.closest('[data-clear-all]')) { reset(); return; }
    });
    function reset() { F.FACETS.forEach(f => st[f].clear()); st.price = 'All'; st.q = ''; $$('[data-search-input]').forEach(i => (i.value = '')); render(); }

    // home-page chips (fabric masters)
    $$('[data-filter]').forEach(b => b.addEventListener('click', () => { st.fabric.clear(); if (b.dataset.filter !== 'All') st.fabric.add(b.dataset.filter); render(); }));
    const sort = $('#sort-select'); if (sort) sort.addEventListener('change', e => { st.sort = e.target.value; render(); });
    const price = $('#price-select');
    if (price) {
      price.innerHTML = '<option value="All">Any</option>' + bands.map(b => `<option value="${b.id}">${esc(b.label)}</option>`).join('');
      price.addEventListener('change', e => { st.price = e.target.value; render(); });
    }
    const reset_ = $('#reset-filters-btn'); if (reset_) reset_.addEventListener('click', reset);
    const more = $('#load-more-btn'); if (more) more.addEventListener('click', () => { shown += PAGE; render(true); });

    // mobile filter drawer
    const aside = $('#filter-panel'), back = $('#filter-backdrop');
    const setOpen = on => { if (!aside) return; aside.classList.toggle('is-open', on); if (back) back.classList.toggle('hidden', !on); document.body.classList.toggle('overflow-hidden', on); };
    ['#open-filters-btn'].forEach(s => { const b = $(s); if (b) b.addEventListener('click', () => setOpen(true)); });
    ['#close-filters-btn', '#apply-filters-btn'].forEach(s => { const b = $(s); if (b) b.addEventListener('click', () => setOpen(false)); });
    if (back) back.addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
    const clr = $('#clear-filters-btn'); if (clr) clr.addEventListener('click', reset);

    VW.onSearch = v => { st.q = v; render(); };
    VW.onChange(() => render(true));
    render();
  };
})();
