/* Vastrika Weaves — Admin panel (pages/admin.html).
 * Dashboard, Orders, Products, Coupons, Inquiries, Subscribers, Abandoned Carts, Customers.
 *
 * Everything is read from / written to the browser's localStorage, which is the same place the storefront
 * saves orders, carts, messages and subscribers today:
 *   vw-orders  vw-carts  vw-contact-messages  vw-styling-requests  vw-newsletter  (written by the storefront)
 *   vw-products  vw-coupons                                                         (written here, read by the storefront)
 * To go live, replace the `DB` object below with calls to your backend API; the views do not change.
 *
 * NOTE: the password gate is client-side only (it keeps casual visitors out, it is NOT real security).
 * Move the admin behind real server-side authentication before launch.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------- helpers
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
  const fmtD = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtT = d => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  const fmtShort = d => { const x = new Date(d); return x.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' }); };
  const S = {
    get(k, f) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? f; } catch { return f; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { toast('Storage is full — remove some product images and try again.'); return false; } },
  };
  const site = () => window.SITE || {};
  const siteUrl = p => '../' + p;
  const imgUrl = p => (/^(https?:|data:)/.test(p || '') ? p : '../' + (p || ''));
  const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="112"><rect width="80" height="112" fill="#2A0C14"/><text x="40" y="60" font-size="10" text-anchor="middle" fill="#B8AA98" font-family="Arial">No photo</text></svg>');

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2800);
  }
  function copy(text, msg) {
    const done = () => toast(msg || 'Copied');
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    function fallback() { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch { /* ignore */ } t.remove(); done(); }
  }
  function inRange(date, range) {
    if (!range || range === 'all') return true;
    const d = new Date(date), now = new Date();
    if (range === 'today') return d.toDateString() === now.toDateString();
    return now - d <= Number(range) * 86400000;
  }
  const TIME_OPTS = [['all', 'All Time'], ['today', 'Today'], ['7', 'Last 7 Days'], ['30', 'Last 30 Days'], ['90', 'Last 90 Days']];
  const timeSelect = (key, label) => `<select data-filter="${key}.time">${TIME_OPTS.map(([v, l]) => `<option value="${v}">${v === 'all' && label ? label : l}</option>`).join('')}</select>`;

  // ---------------------------------------------------------------- data layer (swap for API calls later)
  const OS = [['new', 'New'], ['confirmed', 'Confirmed'], ['processing', 'Processing'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'], ['returned', 'Returned']];
  const BADGES = ['Bestseller', 'New Arrival', 'Silk Mark', 'Trending', 'Limited Edition', 'Sale'];
  const DB = {
    orders: () => S.get('vw-orders', []).sort((a, b) => new Date(b.placedAt) - new Date(a.placedAt)),
    saveOrders: v => S.set('vw-orders', v),
    carts: () => S.get('vw-carts', []).sort((a, b) => new Date(b.lastActive) - new Date(a.lastActive)),
    saveCarts: v => S.set('vw-carts', v),
    products: () => { const v = S.get('vw-products', null); return Array.isArray(v) ? v : JSON.parse(JSON.stringify(window.SAREES || [])); },
    saveProducts: v => S.set('vw-products', v),
    coupons: () => S.get('vw-coupons', []),
    saveCoupons: v => S.set('vw-coupons', v),
    subs: () => S.get('vw-newsletter', []),
    saveSubs: v => S.set('vw-newsletter', v),
    contacts: () => S.get('vw-contact-messages', []),
    saveContacts: v => S.set('vw-contact-messages', v),
    styling: () => S.get('vw-styling-requests', []),
    saveStyling: v => S.set('vw-styling-requests', v),
  };
  const ostatus = o => o.status || 'new';
  const revenueOrders = () => DB.orders().filter(o => !['cancelled', 'returned'].includes(ostatus(o)));

  // ---------------------------------------------------------------- auth (client-side gate only)
  const AUTH_KEY = 'vw-admin-pass';
  async function hash(s) {
    try {
      if (window.crypto && crypto.subtle) {
        const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vw|' + s));
        return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
      }
    } catch { /* fall through */ }
    let h = 5381; for (const c of 'vw|' + s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return 'f' + h;
  }
  const authed = () => { try { return sessionStorage.getItem('vw-admin-ok') === '1'; } catch { return false; } };
  function loginView() {
    const first = !localStorage.getItem(AUTH_KEY);
    $('#app').innerHTML = `
      <div class="login-wrap"><form class="login-card" id="login-form">
        <div class="brand" style="padding:0;border:0"><b>Vastrika Weaves</b><span class="badge-admin">ADMIN</span></div>
        <h1>${first ? 'Set an admin password' : 'Welcome back'}</h1>
        <p>${first ? 'First visit: choose a password (min. 6 characters). It is stored only in this browser.' : 'Enter your admin password to continue.'}</p>
        <label class="fld"><span>Password</span><input class="inp" type="password" name="pw" required autofocus minlength="${first ? 6 : 1}" autocomplete="${first ? 'new-password' : 'current-password'}"></label>
        ${first ? '<label class="fld"><span>Confirm password</span><input class="inp" type="password" name="pw2" required></label>' : ''}
        <p id="login-err" style="color:var(--bad)" class="hidden"></p>
        <button class="btn primary" style="justify-content:center" type="submit">${first ? 'Save &amp; sign in' : 'Sign in'}</button>
        <a class="link-btn" style="font-size:13px;justify-content:center" href="../index.html">← Back to website</a>
      </form></div>`;
    $('#login-form').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, err = $('#login-err'); err.classList.add('hidden');
      const h = await hash(f.pw.value);
      if (first) {
        if (f.pw.value !== f.pw2.value) { err.textContent = 'Passwords do not match.'; err.classList.remove('hidden'); return; }
        localStorage.setItem(AUTH_KEY, h);
      } else if (h !== localStorage.getItem(AUTH_KEY)) { err.textContent = 'Incorrect password.'; err.classList.remove('hidden'); return; }
      try { sessionStorage.setItem('vw-admin-ok', '1'); } catch { /* ignore */ }
      boot();
    });
  }

  // ---------------------------------------------------------------- state
  const TABS = [
    ['dashboard', 'Dashboard', 'dashboard', 'Manage your dashboard with ease.'],
    ['orders', 'Orders', 'shopping_bag', 'Manage your orders with ease.'],
    ['products', 'Products', 'checkroom', 'Upload products and manage their images from one place.'],
    ['coupons', 'Coupons', 'confirmation_number', 'Manage your coupons with ease.'],
    ['inquiries', 'Inquiries', 'chat_bubble', 'Manage your inquiries with ease.'],
    ['subscribers', 'Subscribers', 'mail', 'Manage your subscribers with ease.'],
    ['abandoned-carts', 'Abandoned Carts', 'shopping_cart', 'Manage your abandoned-carts with ease.'],
    ['customers', 'Customers', 'group', 'Manage your customers with ease.'],
  ];
  const F = {
    orders: { q: '', status: 'all', pay: 'all', time: 'all' },
    products: { q: '', cat: 'all', stock: 'all', tag: 'all' },
    inquiries: { status: 'all' },
    subscribers: { q: '' },
    carts: { q: '', status: 'all', time: 'all' },
    customers: { q: '', time: 'all' },
  };
  let tab = 'dashboard', lastEmails = [], couponEdit = null, modalImages = [];

  const routeTab = () => { const m = location.hash.match(/^#\/vw-portal\/?([\w-]*)/); const t = m && m[1]; return TABS.some(x => x[0] === t) ? t : 'dashboard'; };

  // ---------------------------------------------------------------- shell
  function boot() {
    if (!authed()) return loginView();
    tab = routeTab();
    const meta = TABS.find(t => t[0] === tab);
    const newOrders = DB.orders().filter(o => ostatus(o) === 'new').length;
    const newInq = allInquiries().filter(i => i.status === 'new').length;
    const badge = { orders: newOrders, inquiries: newInq };
    $('#app').innerHTML = `
      <div class="topbar no-print"><button data-act="menu" aria-label="Menu"><span class="material-symbols-outlined">menu</span></button><b class="serif" style="font-size:20px">Vastrika Weaves</b><span class="badge-admin">ADMIN</span></div>
      <div class="shell">
        <aside class="sidebar no-print" id="sidebar">
          <div class="brand"><b>Vastrika Weaves</b><span class="badge-admin">ADMIN</span></div>
          <nav class="nav">${TABS.map(([k, l, ic]) => `<a href="#/vw-portal/${k}" class="${k === tab ? 'active' : ''}"><span class="material-symbols-outlined">${ic}</span>${l}${badge[k] ? `<span class="count">${badge[k]}</span>` : ''}</a>`).join('')}</nav>
          <div class="logout"><button data-act="logout"><span class="material-symbols-outlined">logout</span>Logout</button></div>
        </aside>
        <main class="main">
          <div class="page-head no-print">
            <div><h1>${tab === 'abandoned-carts' ? 'Abandoned-carts' : meta[1] === 'Dashboard' ? 'Overview' : meta[1]}</h1><p>${meta[3]}</p></div>
            <div class="head-right"><a class="btn-site" href="../index.html" target="_blank" rel="noopener">View Website</a><span class="date-pill">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
          </div>
          <div id="view">${VIEWS[tab].shell()}</div>
        </main>
      </div>`;
    syncFilters();
    refresh();
  }
  // Put the current filter values back into inputs after a full render
  function syncFilters() {
    $$('[data-filter]').forEach(el => { const [g, k] = el.dataset.filter.split('.'); if (F[g] && F[g][k] !== undefined) el.value = F[g][k]; });
  }
  // Re-render only the changing part (keeps focus in search boxes)
  function refresh() {
    const v = VIEWS[tab], body = $('#body');
    if (body && v.body) body.innerHTML = v.body();
    const c = $('#copyn'); if (c) c.textContent = lastEmails.length;
    if (v.after) v.after();
  }

  // ---------------------------------------------------------------- shared order row / invoice
  const payChip = p => `<span class="chip warn">${esc(p === 'COD' ? 'COD' : p || 'UPI')}</span>`;
  function orderRow(o, i) {
    const c = o.customer || {};
    const n = (o.items || []).reduce((s, x) => s + x.qty, 0);
    const st = ostatus(o);
    const ship = o.shiprocket === 'pushed' ? '<span class="ship-ok">✓ Shiprocket</span>'
      : o.shiprocket === 'failed' ? `<button class="ship-bad" data-act="ship" data-id="${esc(o.id)}">⚠ Shiprocket Failed</button>`
      : (['cancelled', 'returned', 'delivered'].includes(st) ? '' : `<button class="btn sm" data-act="ship" data-id="${esc(o.id)}">Push to Shiprocket</button>`);
    return `<tr class="${i % 2 ? 'alt' : ''}">
      <td><span class="oid">${esc(o.id)}</span></td>
      <td class="nw"><div style="font-size:15px">${fmtD(o.placedAt)}</div><div class="muted small">${fmtT(o.placedAt)}</div></td>
      <td class="cust"><b>${esc(c.name)}</b><span class="line">${esc(c.email)} <button class="icon-btn" data-act="copy" data-v="${esc(c.email)}" title="Copy email"><span class="material-symbols-outlined" style="font-size:15px">content_copy</span></button></span><span class="line"><span class="material-symbols-outlined ph" style="font-size:15px">call</span></span><span class="muted small">${esc(c.phone)}</span></td>
      <td style="max-width:230px"><div>${esc((c.address || '').slice(0, 42))}${(c.address || '').length > 42 ? '…' : ''}</div><div class="muted small">${esc(c.city)}, ${esc(c.pin)}</div></td>
      <td><button class="pill-box" data-act="order-view" data-id="${esc(o.id)}" title="View items">${n} item${n === 1 ? '' : 's'}</button></td>
      <td>${payChip(c.payment)}</td>
      <td><div class="st"><span style="font-weight:500">${esc(st)}</span>
        <select data-change="order-status" data-id="${esc(o.id)}"><option value="">Mark as…</option>${OS.filter(([v]) => v !== st).map(([v, l]) => `<option value="${v}">Mark ${l}</option>`).join('')}</select>${ship}</div></td>
      <td style="font-weight:600;font-size:16px;white-space:nowrap">${inr(o.total)}</td></tr>`;
  }
  const orderTable = (list, empty) => list.length ? `<div class="tbl-wrap"><table><thead><tr><th>Order ID</th><th>Date</th><th>Customer Info</th><th>Shipping Destination</th><th>Items Ordered</th><th>Payment Mode</th><th>Status &amp; Transition</th><th style="text-align:right">Total</th></tr></thead><tbody>${list.map(orderRow).join('')}</tbody></table></div>` : `<div class="empty">${empty}</div>`;

  function invoiceHTML(o) {
    const c = o.customer || {};
    return `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${esc(o.id)}</title><style>
      body{font-family:Arial,sans-serif;color:#332522;padding:40px;max-width:760px;margin:auto}h1{font-family:Georgia,serif;color:#570D1D;margin:0}
      table{width:100%;border-collapse:collapse;margin-top:24px}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left}td:last-child,th:last-child{text-align:right}
      .r{display:flex;justify-content:space-between;margin-top:6px}.m{color:#666;font-size:13px}</style></head><body>
      <h1>Vastrika Weaves</h1><div class="m">Tax invoice / order receipt</div><hr>
      <div class="r"><div><b>Order</b> #${esc(o.id)}<br><span class="m">${fmtD(o.placedAt)} ${fmtT(o.placedAt)}</span><br><span class="m">Payment: ${esc(c.payment || '')}</span></div>
      <div style="text-align:right"><b>${esc(c.name)}</b><br><span class="m">${esc(c.address)}<br>${esc(c.city)} ${esc(c.pin)}<br>${esc(c.phone)} · ${esc(c.email)}</span></div></div>
      <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>
      ${(o.items || []).map(i => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${inr(i.price)}</td><td>${inr(i.price * i.qty)}</td></tr>`).join('')}</tbody></table>
      ${o.discount ? `<div class="r"><span>Discount (${esc(o.couponCode)})</span><span>− ${inr(o.discount)}</span></div>` : ''}
      <div class="r"><span>Delivery</span><span>${o.shipping ? inr(o.shipping) : 'Free'}</span></div>
      <div class="r" style="font-size:18px"><b>Total</b><b>${inr(o.total)}</b></div>
      <p class="m" style="margin-top:32px">Thank you for shopping with Vastrika Weaves.</p><script>window.onload=()=>window.print()<\/script></body></html>`;
  }

  // ---------------------------------------------------------------- inquiries model
  function allInquiries() {
    const c = DB.contacts().map((x, i) => ({ src: 'c', idx: i, name: x.name, email: x.email, subject: x.topic || '(no subject)', message: x.message, at: x.at, status: x.status || 'new' }));
    const s = DB.styling().map((x, i) => ({ src: 's', idx: i, name: x.name, email: x.email, subject: 'Styling call', message: `Wants a video call on ${x.date || '—'} (${x.slot || '—'}). Phone: ${x.phone || '—'}.${x.notes ? ' ' + x.notes : ''}`, at: x.at, status: x.status || 'new' }));
    return [...c, ...s].sort((a, b) => new Date(b.at) - new Date(a.at));
  }

  // ---------------------------------------------------------------- views
  const VIEWS = {};

  // ----- Dashboard
  VIEWS.dashboard = {
    shell() {
      const orders = DB.orders(), rev = revenueOrders();
      const total = rev.reduce((s, o) => s + o.total, 0);
      const carts = DB.carts().filter(c => ['active', 'contacted'].includes(c.status));
      const cartVal = carts.reduce((s, c) => s + c.total, 0);
      const customers = customerList().length;
      const prods = DB.products().filter(p => p.active !== false).length;
      // 7-day chart
      const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i)); return d; });
      const per = days.map(d => { const os = rev.filter(o => new Date(o.placedAt).toDateString() === d.toDateString()); return { d, n: os.length, sum: os.reduce((s, o) => s + o.total, 0) }; });
      const max = Math.max(1, ...per.map(p => p.sum));
      // status distribution
      const groups = [['Delivered', ['delivered'], '#1E7B43'], ['Shipped', ['shipped'], '#2563EB'], ['Processing', ['processing'], '#D97706'], ['New / Confirmed', ['new', 'confirmed'], '#C9A262'], ['Cancelled / Return', ['cancelled', 'returned'], '#DC2626']];
      const cnt = ks => orders.filter(o => ks.includes(ostatus(o))).length;
      lastEmails = [...new Set(orders.map(o => o.customer && o.customer.email).filter(Boolean))];
      const recent = orders.slice(0, 10);
      return `
      <div class="stats">
        <div class="card stat hero"><div class="ico"><span class="material-symbols-outlined">currency_rupee</span></div><div><div class="lbl">Total Order Revenue</div><div class="val">${inr(total)}</div><div class="sub">Realized from ${rev.length} order${rev.length === 1 ? '' : 's'}</div></div></div>
        <div class="card stat"><div class="ico"><span class="material-symbols-outlined">package_2</span></div><div><div class="lbl">Total Orders</div><div class="val">${orders.length}</div><div class="sub">Avg order: ${inr(rev.length ? Math.round(total / rev.length) : 0)}</div></div></div>
        <div class="card stat"><div class="ico"><span class="material-symbols-outlined">shopping_cart</span></div><div><div class="lbl">Abandoned Carts</div><div class="val">${carts.length}</div><div class="sub warn">${inr(cartVal)} recoverable</div></div></div>
        <div class="card stat"><div class="ico"><span class="material-symbols-outlined">group</span></div><div><div class="lbl">Total Customers</div><div class="val">${customers}</div><div class="sub">Unique customer accounts</div></div></div>
        <div class="card stat"><div class="ico"><span class="material-symbols-outlined">checkroom</span></div><div><div class="lbl">Active Products</div><div class="val">${prods}</div><div class="sub">Synced with storefront</div></div></div>
        <div class="card stat"><div class="ico"><span class="material-symbols-outlined">mail</span></div><div><div class="lbl">Subscribers</div><div class="val">${DB.subs().length}</div><div class="sub">Newsletter email leads</div></div></div>
      </div>
      <div class="grid-2">
        <div class="card panel"><div class="panel-head"><h3><span class="material-symbols-outlined">bar_chart</span>7-Day Revenue &amp; Order Velocity</h3><small>Hover bars for day breakdown</small></div>
          <div class="chart">${per.map(p => `<div class="bar-col"><div class="bar ${p.sum ? 'has' : ''}" style="height:${p.sum ? Math.max(6, p.sum / max * 100) : 0}%" data-tip="${p.d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${inr(p.sum)} · ${p.n} order${p.n === 1 ? '' : 's'}"></div></div>`).join('')}</div>
          <div class="days">${per.map(p => `<span>${p.d.toLocaleDateString('en-GB', { weekday: 'short' })} ${p.d.getDate()}</span>`).join('')}</div></div>
        <div class="card panel"><div class="panel-head"><h3><span class="material-symbols-outlined">trending_up</span>Order Status Distribution</h3><small>${orders.length} total</small></div>
          <div class="dist">${groups.map(([l, ks, col]) => { const n = cnt(ks), pc = orders.length ? Math.round(n / orders.length * 100) : 0; return `<div><div class="row"><span>${l} (${n})</span><span class="muted">${pc}%</span></div><div class="track"><div class="fill" style="width:${pc}%;background:${col}"></div></div></div>`; }).join('')}</div></div>
      </div>
      ${carts.length ? `<div class="alert"><h4><span class="material-symbols-outlined">shopping_cart</span>${carts.length} Abandoned Cart${carts.length === 1 ? '' : 's'} Detected (${inr(cartVal)} Total Value)</h4><p>Customers left items in their cart without finishing checkout. Reach out via email or WhatsApp to recover these sales!</p><div class="btns"><button class="btn blue" data-act="copy-cart-emails"><span class="material-symbols-outlined" style="font-size:18px">content_copy</span>Copy All Cart Emails</button><a class="btn primary" href="#/vw-portal/abandoned-carts">Open Abandoned Carts Tab ↗</a></div></div>` : ''}
      <div class="card"><div class="card-head"><h2>Recent Orders (${orders.length})</h2><div class="head-actions"><button class="btn blue" data-act="copy-emails"><span class="material-symbols-outlined" style="font-size:18px">content_copy</span>Copy Customer Emails (${lastEmails.length})</button><a class="link-btn" href="#/vw-portal/orders">View Full Orders Manager ↗</a></div></div>
        ${orderTable(recent, 'No orders yet. Orders placed on the storefront will appear here.')}</div>`;
    },
  };

  // ----- Orders
  VIEWS.orders = {
    shell() {
      return `<div class="card"><div class="card-head"><div><h2>All Orders Management (<span id="ocount">0</span>)</h2><p>Filter, search, change order status, print invoices, or push to Shiprocket.</p></div>
        <div class="head-actions"><button class="btn ghost" data-act="razor-sync"><span class="material-symbols-outlined" style="font-size:18px">bolt</span>Auto Sync Razorpay</button><button class="btn razor" data-act="razor-recover"><span class="material-symbols-outlined" style="font-size:18px">search</span>Recover Payment by ID</button></div></div>
        <div class="toolbar"><input type="search" data-filter="orders.q" placeholder="Search Order ID, Customer, Email…">
          <select data-filter="orders.status"><option value="all">All Order Statuses</option>${OS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
          <select data-filter="orders.pay"><option value="all">All Payment Modes</option><option value="COD">COD</option><option value="UPI">UPI / Prepaid</option></select>
          ${timeSelect('orders')}
          <span style="flex:1"></span><button class="btn green" data-act="copy-emails"><span class="material-symbols-outlined" style="font-size:18px">content_copy</span>Copy Filtered Emails (<span id="copyn">0</span>)</button></div>
        <div id="body"></div></div>`;
    },
    body() {
      const f = F.orders, q = f.q.trim().toLowerCase();
      const list = DB.orders().filter(o => {
        const c = o.customer || {};
        if (f.status !== 'all' && ostatus(o) !== f.status) return false;
        if (f.pay !== 'all' && (f.pay === 'COD') !== (c.payment === 'COD')) return false;
        if (!inRange(o.placedAt, f.time)) return false;
        return !q || [o.id, c.name, c.email, c.phone, c.city, c.pin].join(' ').toLowerCase().includes(q);
      });
      lastEmails = [...new Set(list.map(o => o.customer && o.customer.email).filter(Boolean))];
      const n = $('#ocount'); if (n) n.textContent = list.length;
      return orderTable(list, 'No orders match your filters.');
    },
    after() { const n = $('#ocount'); if (n) n.textContent = $$('#body tbody tr').length; },
  };

  // ----- Products
  const stockState = p => (p.stock === null || p.stock === undefined || p.stock === '') ? 'in' : Number(p.stock) <= 0 ? 'out' : Number(p.stock) <= 5 ? 'low' : 'in';
  const stockChip = p => ({ in: '<span class="chip ok">In Stock</span>', low: '<span class="chip warn">Low Stock</span>', out: '<span class="chip bad">Out of Stock</span>' }[stockState(p)]);
  const imgCount = p => (Array.isArray(p.images) ? p.images.length : 1 + (p.gallery || 0));
  VIEWS.products = {
    shell() {
      const cats = [...new Set([...(site().occasions || []), ...DB.products().map(p => p.occasion)].filter(Boolean))];
      const tags = [...new Set([...BADGES, ...DB.products().map(p => p.badge)].filter(Boolean))];
      return `<div class="card"><div class="card-head"><h2>Product Inventory (<span id="pcount">0</span>)</h2><div class="head-actions"><button class="link-btn" style="font-size:13px" data-act="prod-reset">Reset to default catalogue</button><button class="btn primary" data-act="prod-add">+ Add Product</button></div></div>
        <div class="toolbar"><input type="search" data-filter="products.q" placeholder="🔍 Search product name or ID…">
          <select data-filter="products.cat"><option value="all">All Categories</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select>
          <select data-filter="products.stock"><option value="all">All Stock Status</option><option value="in">In Stock</option><option value="low">Low Stock (≤5)</option><option value="out">Out of Stock</option><option value="hidden">Hidden from store</option></select>
          <select data-filter="products.tag"><option value="all">All Tags &amp; Badges</option><option value="none">No Tag</option>${tags.map(t => `<option>${esc(t)}</option>`).join('')}</select></div>
        <div id="body"></div></div>`;
    },
    body() {
      const f = F.products, q = f.q.trim().toLowerCase();
      const all = DB.products();
      const list = all.filter(p => {
        if (f.cat !== 'all' && !(p.occasions || [p.occasion]).includes(f.cat)) return false;
        if (f.stock === 'hidden' ? p.active !== false : (f.stock !== 'all' && stockState(p) !== f.stock)) return false;
        if (f.tag === 'none' ? p.badge : (f.tag !== 'all' && p.badge !== f.tag)) return false;
        return !q || [p.name, p.id, p.weave, p.subtitle, p.fabric, p.fabricMaster, p.fabricSub, p.colour, p.state].join(' ').toLowerCase().includes(q);
      });
      const n = $('#pcount'); if (n) n.textContent = list.length;
      if (!list.length) return '<div class="empty">No products match your filters.</div>';
      return `<div class="tbl-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Discount</th><th>Stock</th><th>Status</th><th>Badge / New</th><th>Actions</th></tr></thead><tbody>${list.map((p, i) => {
        const thumb = (Array.isArray(p.images) && p.images[0]) || p.image;
        const eff = p.price != null && p.discount ? Math.round(p.price * (1 - p.discount / 100)) : p.price;
        return `<tr class="${i % 2 ? 'alt' : ''}"><td><div class="prod"><img src="${esc(imgUrl(thumb))}" alt="" onerror="this.onerror=null;this.src='${PLACEHOLDER}'"><div><b>${esc(p.name)}</b><small>${esc(p.id)} · ${esc(p.fabricMaster ? p.fabricMaster + ' › ' + p.fabricSub : p.weave)}${p.colour ? ' · ' + esc(p.colour) : ''}</small></div></div></td>
          <td>${esc((p.occasions || [p.occasion]).filter(Boolean).join(', '))}</td>
          <td style="font-weight:600">${p.price == null ? '<span class="muted small">Price on request</span>' : inr(eff)}${p.price != null && p.discount ? `<br><s class="muted small">${inr(p.price)}</s>` : ''}</td>
          <td>${p.discount ? `<span class="chip info">${p.discount}% off</span>` : '–'}</td>
          <td><input class="inp stock-in" type="number" min="0" placeholder="∞" value="${p.stock ?? ''}" data-change="stock" data-id="${esc(p.id)}" title="Leave empty for untracked stock"></td>
          <td>${stockChip(p)}${p.active === false ? '<br><span class="chip gray" style="margin-top:4px">Hidden</span>' : ''}</td>
          <td><select class="sel" data-change="badge" data-id="${esc(p.id)}"><option value="">No Tag</option>${[...new Set([...BADGES, p.badge].filter(Boolean))].map(b => `<option ${b === p.badge ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></td>
          <td><div class="act"><button class="btn sm" data-act="prod-edit" data-id="${esc(p.id)}">Manage (${imgCount(p)})</button><button class="btn sm red" data-act="prod-del" data-id="${esc(p.id)}">Delete</button></div></td></tr>`;
      }).join('')}</tbody></table></div>`;
    },
  };

  function productModal(id) {
    const all = DB.products();
    const p = id ? all.find(x => x.id === id) : null;
    modalImages = p ? (Array.isArray(p.images) && p.images.length ? [...p.images] : [p.image].filter(Boolean)) : [];
    const cats = [...new Set([...(site().occasions || []), p && p.occasion].filter(Boolean))];
    const TX = window.TAXONOMY || { fabric: [], colours: [], states: [], occasions: [] };
    const fabKey = p && p.fabricMaster ? p.fabricMaster + '|' + p.fabricSub : '';
    const stKey = p && p.state ? p.state + '|' + p.craft : '';
    const wearSel = new Set(p ? (p.wear || []) : []);
    const occSel = new Set(p ? (p.occasions || [p.occasion]).filter(Boolean) : []);
    openModal(`<form id="prod-form" data-id="${esc(id || '')}"><h2>${p ? 'Manage Product' : 'Add Product'}</h2>
      <div class="form-grid">
        <label class="fld full"><span>Product name *</span><input class="inp" name="name" required value="${esc(p && p.name)}"></label>
        <label class="fld full"><span>Subtitle</span><input class="inp" name="subtitle" placeholder="Pure Katan Silk · Gold Kadhua Zari" value="${esc(p && p.subtitle)}"></label>
        <label class="fld"><span>Fabric category *</span><select class="sel" name="fabricKey" required>${TX.fabric.map(m => `<optgroup label="${esc(m.name)}">${m.subs.map(sb => `<option value="${esc(m.name + '|' + sb)}" ${fabKey === m.name + '|' + sb ? 'selected' : ''}>${esc(sb)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="fld"><span>Colour *</span><select class="sel" name="colour" required>${TX.colours.map(c => `<option ${p && p.colour === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label class="fld"><span>State / craft (optional)</span><select class="sel" name="stateKey"><option value="">— None —</option>${TX.states.map(st => `<optgroup label="${esc(st.label)}">${st.crafts.map(c => `<option value="${esc(st.name + '|' + c)}" ${stKey === st.name + '|' + c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <div class="fld full"><span>Occasion wear (optional — pick any that apply)</span><div style="display:flex;flex-wrap:wrap;gap:6px 16px">${(TX.wear || []).map(m => m.subs.map(sb => `<label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" name="wear" value="${esc(m.name + '|' + sb)}" ${wearSel.has(m.name + '|' + sb) ? 'checked' : ''}>${esc(m.name)} › ${esc(sb)}</label>`).join('')).join('')}</div></div>
        <div class="fld full"><span>Occasion collections * (pick one or more)</span><div style="display:flex;flex-wrap:wrap;gap:6px 16px">${TX.occasions.map(o => `<label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" name="occ" value="${esc(o.name)}" ${occSel.has(o.name) ? 'checked' : ''}>${esc(o.name)}</label>`).join('')}</div></div>
        <label class="fld"><span>Price (₹) — blank = “Price on request”</span><input class="inp" type="number" min="1" name="price" value="${p && p.price != null ? p.price : ''}"></label>
        <label class="fld"><span>Discount (%)</span><input class="inp" type="number" min="0" max="90" name="discount" value="${p && p.discount ? p.discount : ''}" placeholder="0"></label>
        <label class="fld"><span>Stock (blank = untracked)</span><input class="inp" type="number" min="0" name="stock" value="${p && p.stock != null ? p.stock : ''}"></label>
        <label class="fld"><span>Badge</span><select class="sel" name="badge"><option value="">No Tag</option>${[...new Set([...BADGES, p && p.badge].filter(Boolean))].map(b => `<option ${p && p.badge === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>
        <label class="fld"><span>SKU</span><input class="inp" name="sku" value="${esc(p && !/^\[/.test(p.sku || '') ? p.sku : '')}"></label>
        <label class="fld"><span>Fabric composition</span><input class="inp" name="fabric" value="${esc(p && !/^\[/.test(p.fabric || '') ? p.fabric : '')}"></label>
        <label class="fld full"><span>Description</span><textarea class="inp" name="description" rows="3">${esc(p && p.description)}</textarea></label>
        <label class="fld full" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" name="active" ${!p || p.active !== false ? 'checked' : ''}><span>Visible on the storefront</span></label>
        <div class="fld full"><span>Photos (first photo is the main image)</span><div class="imgs" id="modal-imgs"></div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px"><label class="btn sm" style="cursor:pointer">Upload photos<input type="file" accept="image/*" multiple hidden data-change="img-upload"></label>
          <input class="inp" id="img-url" placeholder="…or paste image URL / path e.g. assets/img/products/vw-01.jpg" style="flex:1;min-width:200px"><button type="button" class="btn sm" data-act="img-add-url">Add</button></div>
          <small class="muted">Uploaded photos are resized and kept in this browser. Use file paths or URLs for production.</small></div>
      </div>
      <div class="modal-foot"><button type="button" class="btn" data-act="modal-close">Cancel</button><button class="btn primary" type="submit">${p ? 'Save changes' : 'Add product'}</button></div></form>`);
    drawModalImgs();
  }
  function drawModalImgs() {
    const w = $('#modal-imgs'); if (!w) return;
    w.innerHTML = modalImages.length ? modalImages.map((u, i) => `<div class="im"><img src="${esc(imgUrl(u))}" alt="" onerror="this.onerror=null;this.src='${PLACEHOLDER}'"><button type="button" data-act="img-del" data-i="${i}" aria-label="Remove">×</button>${i === 0 ? '<em>MAIN</em>' : `<em style="background:#2A0C14;cursor:pointer" data-act="img-main" data-i="${i}">Make main</em>`}</div>`).join('') : '<span class="muted small">No photos yet — a placeholder tile is shown on the store.</span>';
  }
  function downscale(file) {
    return new Promise(res => {
      const r = new FileReader();
      r.onload = () => { const im = new Image(); im.onload = () => {
        const k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.8));
      }; im.onerror = () => res(null); im.src = r.result; };
      r.onerror = () => res(null); r.readAsDataURL(file);
    });
  }
  function saveProductForm(form) {
    const f = Object.fromEntries(new FormData(form)); const id = form.dataset.id;
    const occs = [...form.querySelectorAll('input[name="occ"]:checked')].map(i => i.value);
    const wears = [...form.querySelectorAll('input[name="wear"]:checked')].map(i => i.value);
    if (!occs.length) { toast('Pick at least one occasion collection'); return; }
    const [fMaster, fSub] = String(f.fabricKey || '').split('|');
    const [stName, stCraft] = String(f.stateKey || '').split('|');
    const all = DB.products();
    let p = id ? all.find(x => x.id === id) : null;
    const isNew = !p;
    if (isNew) {
      const n = all.reduce((m, x) => Math.max(m, parseInt((x.id.match(/\d+$/) || [0])[0], 10) || 0), 0) + 1;
      p = { id: 'vw-' + String(n).padStart(2, '0'), length: '5.5 m saree + 0.8 m blouse piece', care: 'Dry clean only', gallery: 0 };
      all.push(p);
    }
    Object.assign(p, {
      name: f.name.trim(), subtitle: f.subtitle.trim(), description: f.description.trim(),
      fabricMaster: fMaster, fabricSub: fSub, colour: f.colour, colourLabel: f.colour,
      occasions: occs, occasion: occs[0], wear: wears, state: stName || null, craft: stCraft || null, weave: stCraft || fSub,
      price: f.price === '' ? null : Math.round(Number(f.price)), discount: Number(f.discount) || 0, badge: f.badge,
      stock: f.stock === '' ? null : Math.max(0, parseInt(f.stock, 10)),
      sku: f.sku.trim() || '[Add SKU]', fabric: f.fabric.trim() || '[Add fabric composition]', active: !!f.active,
      images: [...modalImages], image: modalImages[0] || p.image || `assets/img/products/${p.id}.jpg`,
    });
    if (DB.saveProducts(all)) { closeModal(); toast(isNew ? 'Product added' : 'Product updated'); boot(); }
  }

  // ----- Coupons
  VIEWS.coupons = {
    shell() {
      const c = couponEdit;
      return `<div class="card"><div class="card-head"><div><h2>Coupon Codes &amp; Discounts</h2><p>Manage discount codes, enable/disable coupons, and test validations live.</p></div><button class="link-btn" data-act="coupon-refresh">↻ Refresh List</button></div>
        <div class="two-col">
          <div><h3 style="font-size:16px;margin-bottom:16px;display:flex;gap:8px;align-items:center"><span class="material-symbols-outlined">confirmation_number</span>Create / Edit Coupon Code</h3>
            <form id="coupon-form" class="form-grid">
              <label class="fld"><span>Coupon Code *</span><input class="inp mono" name="code" required placeholder="E.G. VASTRIKA20" style="text-transform:uppercase" value="${esc(c ? c.code : '')}"></label>
              <label class="fld"><span>Discount Type</span><select class="sel" name="type" data-change="coupon-type"><option value="percent" ${c && c.type === 'flat' ? '' : 'selected'}>Percentage (%)</option><option value="flat" ${c && c.type === 'flat' ? 'selected' : ''}>Flat Amount (₹)</option></select></label>
              <label class="fld"><span id="cp-val-lbl">Discount Value * (${c && c.type === 'flat' ? '₹' : '%'})</span><input class="inp" type="number" min="1" name="value" required placeholder="e.g. 15 for 15%" value="${c ? c.value : ''}"></label>
              <label class="fld"><span>Min Order (₹)</span><input class="inp" type="number" min="0" name="min" placeholder="0 for no min" value="${c && c.min ? c.min : ''}"></label>
              <label class="fld" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" name="active" ${!c || c.active ? 'checked' : ''}><span>Active immediately</span></label>
              <button class="btn primary" style="justify-content:center" type="submit">${c ? 'Save Coupon' : '+ Add Coupon'}</button>
            </form></div>
          <div><h3 style="font-size:16px;margin-bottom:8px;display:flex;gap:8px;align-items:center"><span class="material-symbols-outlined" style="color:var(--ok)">check_circle</span>Live Coupon Tester</h3>
            <p class="muted" style="margin:0 0 16px;font-size:13px">Test how any coupon behaves with a specific cart amount in real-time.</p>
            <form id="tester" style="display:flex;gap:10px;flex-wrap:wrap"><label class="fld" style="flex:1;min-width:150px"><span>Coupon Code</span><input class="inp mono" name="code" placeholder="E.G. FIRST10" style="text-transform:uppercase"></label>
              <label class="fld" style="width:140px"><span>Cart Total (₹)</span><input class="inp" type="number" name="total" value="15000" min="1"></label>
              <button class="btn primary" style="align-self:flex-end" type="submit">Test Code</button></form><div id="test-out"></div></div>
        </div><div id="body"></div></div>`;
    },
    body() {
      const list = DB.coupons();
      if (!list.length) return '<div class="empty" style="border-top:1px solid var(--line)">No coupons yet. Create one above and customers can apply it in their bag.</div>';
      return `<div class="tbl-wrap"><table><thead><tr><th>Code</th><th>Discount</th><th>Min Order</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody>${list.map((c, i) => `<tr class="${i % 2 ? 'alt' : ''}">
        <td><span class="oid" style="font-weight:600;cursor:pointer" data-act="coupon-edit" data-code="${esc(c.code)}" title="Click to edit">${esc(c.code)}</span></td>
        <td style="font-weight:600">${c.type === 'percent' ? c.value + '% OFF' : inr(c.value) + ' OFF'}</td><td>${inr(c.min || 0)}</td>
        <td>${c.active ? '<span class="chip ok">Active</span>' : '<span class="chip bad">Disabled</span>'}</td><td>${fmtShort(c.createdAt)}</td>
        <td><div class="act"><button class="btn sm ${c.active ? '' : 'green'}" data-act="coupon-toggle" data-code="${esc(c.code)}">${c.active ? 'Disable' : 'Enable'}</button><button class="btn sm blue" data-act="coupon-test" data-code="${esc(c.code)}">Test</button><button class="btn sm red" data-act="coupon-del" data-code="${esc(c.code)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>`;
    },
  };
  function testCoupon(code, total) {
    const c = DB.coupons().find(x => x.code === String(code).trim().toUpperCase());
    const out = $('#test-out'); if (!out) return;
    if (!c) { out.innerHTML = '<div class="test-result bad">✗ Invalid coupon code.</div>'; return; }
    if (!c.active) { out.innerHTML = '<div class="test-result bad">✗ Coupon is currently disabled.</div>'; return; }
    if (total < (c.min || 0)) { out.innerHTML = `<div class="test-result bad">✗ Cart total is below the minimum order of ${inr(c.min)}.</div>`; return; }
    const d = Math.min(total, Math.round(c.type === 'percent' ? total * c.value / 100 : c.value));
    out.innerHTML = `<div class="test-result ok">✓ Valid. Discount ${inr(d)} → customer pays <b>${inr(total - d)}</b> (was ${inr(total)}).</div>`;
  }

  // ----- Inquiries
  VIEWS.inquiries = {
    shell() {
      return `<div class="card"><div class="card-head"><h2>Customer Contact Inquiries (<span id="icount">0</span>)</h2><div class="head-actions"><select class="sel" data-filter="inquiries.status"><option value="all">All Messages</option><option value="new">New</option><option value="read">Read</option><option value="resolved">Resolved</option></select><button class="link-btn" data-act="refresh" style="font-size:15px">Refresh</button></div></div><div id="body"></div></div>`;
    },
    body() {
      const list = allInquiries().filter(i => F.inquiries.status === 'all' || i.status === F.inquiries.status);
      const n = $('#icount'); if (n) n.textContent = list.length;
      if (!list.length) return '<div class="empty">No inquiries yet. Messages from the Contact and Styling-call forms show up here.</div>';
      const col = { new: 'warn', read: 'info', resolved: 'ok' };
      return `<div class="tbl-wrap"><table><thead><tr><th>Sender</th><th>Subject</th><th>Message</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>${list.map((i, k) => `<tr class="${k % 2 ? 'alt' : ''}">
        <td><b style="font-size:15px">${esc(i.name)}</b><div class="muted small">${esc(i.email)}</div></td><td style="font-weight:600">${esc(i.subject)}</td>
        <td style="max-width:320px">${esc(i.message)}</td><td style="white-space:nowrap">${fmtShort(i.at)}, ${fmtT(i.at)}</td>
        <td><span class="chip ${col[i.status] || 'gray'}">${esc(i.status)}</span></td>
        <td><div class="act">${i.status === 'new' ? `<button class="btn sm" data-act="inq" data-s="read" data-src="${i.src}" data-i="${i.idx}">Mark Read</button>` : ''}${i.status !== 'resolved' ? `<button class="btn sm green" data-act="inq" data-s="resolved" data-src="${i.src}" data-i="${i.idx}">Mark Resolved</button>` : ''}<a class="btn sm ghost" href="mailto:${esc(i.email)}?subject=${encodeURIComponent('Re: ' + i.subject)}&body=${encodeURIComponent('Hi ' + i.name + ',\n\n')}"><span class="material-symbols-outlined" style="font-size:16px">mail</span>Reply</a></div></td></tr>`).join('')}</tbody></table></div>`;
    },
  };

  // ----- Subscribers
  VIEWS.subscribers = {
    shell() {
      return `<div class="card"><div class="card-head"><h2>Newsletter Subscribers (<span id="scount">0</span>)</h2><div class="head-actions"><button class="btn green" data-act="copy-emails"><span class="material-symbols-outlined" style="font-size:18px">content_copy</span>Copy Filtered Emails (<span id="copyn">0</span>)</button><input class="inp" type="search" data-filter="subscribers.q" placeholder="🔍 Search subscriber email…"><button class="link-btn" data-act="export-subs" style="font-size:15px">Export CSV</button><button class="link-btn" data-act="refresh" style="font-size:15px">Refresh</button></div></div><div id="body"></div></div>`;
    },
    body() {
      const q = F.subscribers.q.trim().toLowerCase();
      const list = DB.subs().map((s, i) => ({ ...s, i })).filter(s => !q || s.email.toLowerCase().includes(q)).sort((a, b) => new Date(b.at) - new Date(a.at));
      lastEmails = list.map(s => s.email);
      const n = $('#scount'); if (n) n.textContent = list.length;
      if (!list.length) return '<div class="empty">No subscribers yet. Signups from the website footer appear here.</div>';
      return `<div class="tbl-wrap"><table><thead><tr><th>Subscriber Email</th><th>Subscribed Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>${list.map((s, k) => `<tr class="${k % 2 ? 'alt' : ''}"><td style="font-weight:600;font-size:15px">${esc(s.email)}</td><td>${fmtD(s.at)}, ${fmtT(s.at)}</td><td><span class="chip ok">${esc(s.status || 'active')}</span></td>
        <td><div class="act"><a class="btn sm ghost" href="mailto:${esc(s.email)}"><span class="material-symbols-outlined" style="font-size:16px">mail</span>Send Mail</a><button class="btn sm red" data-act="sub-del" data-i="${s.i}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>`;
    },
  };

  // ----- Abandoned carts
  VIEWS['abandoned-carts'] = {
    shell() {
      return `<div class="card"><div class="card-head"><div><h2>Abandoned Carts Management (<span id="ccount">0</span>)</h2><p>Track potential buyers who added items to cart and follow up directly via Email or WhatsApp.</p></div><div class="head-actions"><button class="btn green" data-act="copy-emails"><span class="material-symbols-outlined" style="font-size:18px">content_copy</span>Copy Filtered Emails (<span id="copyn">0</span>)</button><button class="link-btn" data-act="refresh" style="font-size:15px">↻ Refresh</button></div></div>
        <div class="toolbar"><input type="search" data-filter="carts.q" placeholder="🔍 Search name, email, phone, product…"><select data-filter="carts.status"><option value="all">All Cart Statuses</option><option value="active">Active</option><option value="contacted">Contacted</option><option value="recovered">Recovered</option><option value="converted">Converted</option></select>${timeSelect('carts')}</div><div id="body"></div></div>`;
    },
    body() {
      const f = F.carts, q = f.q.trim().toLowerCase();
      const list = DB.carts().filter(c => (f.status === 'all' || c.status === f.status) && inRange(c.lastActive, f.time) &&
        (!q || [c.name, c.email, c.phone, ...(c.items || []).map(i => i.name)].join(' ').toLowerCase().includes(q)));
      lastEmails = [...new Set(list.map(c => c.email).filter(Boolean))];
      const n = $('#ccount'); if (n) n.textContent = list.length;
      if (!list.length) return '<div class="empty">No abandoned carts. When a visitor enters contact details at checkout but doesn\'t order, the cart appears here.</div>';
      const col = { active: 'purple', contacted: 'info', recovered: 'ok', converted: 'gray' };
      return `<div class="tbl-wrap"><table><thead><tr><th>Customer</th><th>Contact Details</th><th>Cart Items</th><th>Cart Total</th><th>Last Active</th><th>Status</th><th>Actions</th></tr></thead><tbody>${list.map((c, k) => {
        const msg = `Hi ${c.name || ''}, you left some beautiful sarees in your bag at Vastrika Weaves. Complete your order whenever you're ready — happy to help!`;
        const wa = c.phone ? `https://wa.me/91${String(c.phone).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(msg)}` : '';
        return `<tr class="${k % 2 ? 'alt' : ''}"><td><b style="font-size:15px">${esc(c.name || 'Guest')}</b><div class="muted small">Session: ${esc(c.sid)}</div></td>
          <td class="cust"><span class="line" style="color:var(--text);font-size:14px">${esc(c.email || '—')} ${c.email ? `<button class="icon-btn" data-act="copy" data-v="${esc(c.email)}"><span class="material-symbols-outlined" style="font-size:15px">content_copy</span></button>` : ''}</span><span class="line" style="color:var(--text);font-size:14px"><span class="material-symbols-outlined ph" style="font-size:15px">call</span>${c.phone ? '+91 ' + esc(c.phone) : '—'}</span></td>
          <td>${(c.items || []).map(i => `<div class="prod" style="margin-bottom:4px"><img src="${esc(imgUrl(i.image))}" style="width:28px;height:38px" alt="" onerror="this.onerror=null;this.src='${PLACEHOLDER}'"><span style="font-size:13px">${i.qty}× ${esc(i.name)}</span></div>`).join('')}</td>
          <td style="font-weight:600;font-size:16px">${inr(c.total)}</td><td>${fmtShort(c.lastActive)},<br><span class="muted small">${fmtT(c.lastActive)}</span></td>
          <td><span class="chip ${col[c.status] || 'gray'}">${esc(c.status)}</span></td>
          <td><div class="wrap-actions"><div class="act">${wa ? `<a class="btn sm green" target="_blank" rel="noopener" href="${wa}">WhatsApp</a>` : ''}${c.email ? `<a class="btn sm blue" href="mailto:${esc(c.email)}?subject=${encodeURIComponent('You left something behind at Vastrika Weaves')}&body=${encodeURIComponent(msg)}">Email</a>` : ''}</div>
          <button class="btn sm" data-act="cart-s" data-s="contacted" data-sid="${esc(c.sid)}">Contacted</button><button class="btn sm green" data-act="cart-s" data-s="recovered" data-sid="${esc(c.sid)}">Recovered ✓</button></div></td></tr>`;
      }).join('')}</tbody></table></div>`;
    },
  };

  // ----- Customers
  function customerList() {
    const map = new Map();
    DB.orders().slice().reverse().forEach(o => {
      const c = o.customer || {}; const key = (c.email || c.phone || o.id).toLowerCase();
      if (!map.has(key)) map.set(key, { key, name: c.name, email: c.email, phone: c.phone, orders: 0, spent: 0, last: o.placedAt });
      const x = map.get(key); x.orders++; x.last = o.placedAt;
      if (!['cancelled', 'returned'].includes(ostatus(o))) x.spent += o.total;
    });
    return [...map.values()].map((x, i) => ({ ...x, cid: 'CUST-' + (100 + i) }));
  }
  VIEWS.customers = {
    shell() {
      return `<div class="card"><div class="card-head"><div><h2>Customer Directory (<span id="kcount">0</span>)</h2><p>Unique buyer profiles tracked across orders and store activity.</p></div><button class="btn green" data-act="copy-emails"><span class="material-symbols-outlined" style="font-size:18px">content_copy</span>Copy Filtered Emails (<span id="copyn">0</span>)</button></div>
        <div class="toolbar"><input type="search" data-filter="customers.q" placeholder="🔍 Search customer name or email…">${timeSelect('customers', 'All Joined / Ordered Times')}</div><div id="body"></div></div>`;
    },
    body() {
      const q = F.customers.q.trim().toLowerCase();
      const list = customerList().filter(c => inRange(c.last, F.customers.time) && (!q || [c.name, c.email, c.phone, c.cid].join(' ').toLowerCase().includes(q)));
      lastEmails = list.map(c => c.email).filter(Boolean);
      const n = $('#kcount'); if (n) n.textContent = list.length;
      if (!list.length) return '<div class="empty">No customers yet — they appear after their first order.</div>';
      return `<div class="tbl-wrap"><table><thead><tr><th>Customer Name</th><th>Email Address</th><th>Total Orders</th><th>Total Spent</th><th>Actions</th></tr></thead><tbody>${list.map((c, k) => `<tr class="${k % 2 ? 'alt' : ''}"><td><b style="font-size:15px">${esc(c.name)}</b><div class="muted small">${c.cid}</div></td>
        <td>${esc(c.email)} <button class="icon-btn" data-act="copy" data-v="${esc(c.email)}"><span class="material-symbols-outlined" style="font-size:15px">content_copy</span></button></td><td>${c.orders} order${c.orders === 1 ? '' : 's'}</td><td style="font-weight:600;font-size:16px">${inr(c.spent)}</td>
        <td><a class="btn sm blue" href="mailto:${esc(c.email)}"><span class="material-symbols-outlined" style="font-size:16px">mail</span>Send Email</a></td></tr>`).join('')}</tbody></table></div>`;
    },
  };

  // ---------------------------------------------------------------- modal
  function openModal(html) { $('#modal-root').innerHTML = `<div class="modal-bg" data-act="modal-bg"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`; }
  function closeModal() { $('#modal-root').innerHTML = ''; }

  // ---------------------------------------------------------------- actions (event delegation)
  const ACTIONS = {
    menu: () => $('#sidebar').classList.toggle('open'),
    logout() { try { sessionStorage.removeItem('vw-admin-ok'); } catch { /* ignore */ } loginView(); },
    refresh() { boot(); toast('Refreshed'); },
    copy: el => copy(el.dataset.v, 'Email copied'),
    'copy-emails': () => lastEmails.length ? copy(lastEmails.join(', '), `${lastEmails.length} email${lastEmails.length === 1 ? '' : 's'} copied`) : toast('No emails to copy'),
    'copy-cart-emails'() { const e = [...new Set(DB.carts().filter(c => ['active', 'contacted'].includes(c.status)).map(c => c.email).filter(Boolean))]; e.length ? copy(e.join(', '), `${e.length} emails copied`) : toast('No cart emails yet'); },
    'modal-close': closeModal,
    'modal-bg'(el, ev) { if (ev.target === el) closeModal(); },
    'razor-sync': () => toast('Razorpay is not connected yet — payment sync needs a backend (see README).'),
    'razor-recover': () => toast('Razorpay is not connected yet — payment recovery needs a backend (see README).'),
    ship(el) {
      const all = DB.orders(), o = all.find(x => x.id === el.dataset.id); if (!o) return;
      o.shiprocket = 'pushed'; if (ostatus(o) === 'new') o.status = 'confirmed';
      DB.saveOrders(all); toast('Marked as pushed to Shiprocket (local flag — no live API call is made yet)'); boot();
    },
    'order-view'(el) {
      const o = DB.orders().find(x => x.id === el.dataset.id); if (!o) return; const c = o.customer || {};
      openModal(`<h2>Order #${esc(o.id)}</h2><p class="muted" style="margin-top:-10px">${fmtD(o.placedAt)} · ${fmtT(o.placedAt)} · ${esc(c.payment)}</p>
        <table><thead><tr><th>Item</th><th>Qty</th><th style="text-align:right">Amount</th></tr></thead><tbody>${(o.items || []).map(i => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td style="text-align:right">${inr(i.price * i.qty)}</td></tr>`).join('')}</tbody></table>
        ${o.discount ? `<p style="text-align:right;margin:12px 0 0" class="muted">Coupon ${esc(o.couponCode)}: − ${inr(o.discount)}</p>` : ''}<p style="text-align:right;font-size:18px;font-weight:600;margin:6px 0 16px">Total ${inr(o.total)}</p>
        <p style="margin:0"><b>${esc(c.name)}</b><br><span class="muted">${esc(c.address)}, ${esc(c.city)} ${esc(c.pin)}<br>${esc(c.phone)} · ${esc(c.email)}</span></p>
        <div class="modal-foot"><button class="btn" data-act="modal-close">Close</button><button class="btn primary" data-act="invoice" data-id="${esc(o.id)}">Print Invoice</button></div>`);
    },
    invoice(el) {
      const o = DB.orders().find(x => x.id === el.dataset.id); if (!o) return;
      const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to print the invoice');
      w.document.write(invoiceHTML(o)); w.document.close();
    },
    'prod-add': () => productModal(null),
    'prod-edit': el => productModal(el.dataset.id),
    'prod-del'(el) {
      const p = DB.products().find(x => x.id === el.dataset.id);
      if (p && confirm(`Delete "${p.name}"? This removes it from the storefront.`)) { DB.saveProducts(DB.products().filter(x => x.id !== p.id)); toast('Product deleted'); boot(); }
    },
    'prod-reset'() { if (confirm('Discard all product changes and restore the default catalogue from data/products.js?')) { localStorage.removeItem('vw-products'); toast('Catalogue reset'); boot(); } },
    'img-del'(el) { modalImages.splice(Number(el.dataset.i), 1); drawModalImgs(); },
    'img-main'(el) { const [m] = modalImages.splice(Number(el.dataset.i), 1); modalImages.unshift(m); drawModalImgs(); },
    'img-add-url'() { const i = $('#img-url'), v = i.value.trim(); if (v) { modalImages.push(v); i.value = ''; drawModalImgs(); } },
    'coupon-refresh': () => { couponEdit = null; boot(); },
    'coupon-edit'(el) { couponEdit = DB.coupons().find(c => c.code === el.dataset.code) || null; boot(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
    'coupon-toggle'(el) { const all = DB.coupons(), c = all.find(x => x.code === el.dataset.code); if (c) { c.active = !c.active; DB.saveCoupons(all); refresh(); toast(`${c.code} ${c.active ? 'enabled' : 'disabled'}`); } },
    'coupon-del'(el) { if (confirm(`Delete coupon ${el.dataset.code}?`)) { DB.saveCoupons(DB.coupons().filter(c => c.code !== el.dataset.code)); refresh(); toast('Coupon deleted'); } },
    'coupon-test'(el) { const f = $('#tester'); f.code.value = el.dataset.code; testCoupon(el.dataset.code, Number(f.total.value) || 0); f.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
    inq(el) {
      const src = el.dataset.src, i = Number(el.dataset.i), s = el.dataset.s;
      const all = src === 'c' ? DB.contacts() : DB.styling(); if (!all[i]) return;
      all[i].status = s; (src === 'c' ? DB.saveContacts : DB.saveStyling)(all); boot();
    },
    'sub-del'(el) { const all = DB.subs(), s = all[Number(el.dataset.i)]; if (s && confirm(`Remove ${s.email}?`)) { all.splice(Number(el.dataset.i), 1); DB.saveSubs(all); refresh(); toast('Subscriber removed'); } },
    'export-subs'() {
      const rows = [['email', 'subscribed_at', 'status'], ...DB.subs().map(s => [s.email, s.at, s.status || 'active'])];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' }));
      a.download = 'subscribers.csv'; a.click(); URL.revokeObjectURL(a.href);
    },
    'cart-s'(el) { const all = DB.carts(), c = all.find(x => x.sid === el.dataset.sid && x.status !== 'converted') || all.find(x => x.sid === el.dataset.sid); if (c) { c.status = el.dataset.s; DB.saveCarts(all); refresh(); toast(`Marked ${el.dataset.s}`); } },
  };
  const CHANGES = {
    'order-status'(el) {
      if (!el.value) return;
      const all = DB.orders(), o = all.find(x => x.id === el.dataset.id); if (!o) return;
      o.status = el.value; DB.saveOrders(all); toast(`Order ${o.id} marked ${el.value}`); boot();
    },
    stock(el) {
      const all = DB.products(), p = all.find(x => x.id === el.dataset.id); if (!p) return;
      p.stock = el.value === '' ? null : Math.max(0, parseInt(el.value, 10) || 0);
      if (DB.saveProducts(all)) { toast('Stock updated'); refresh(); }
    },
    badge(el) { const all = DB.products(), p = all.find(x => x.id === el.dataset.id); if (p) { p.badge = el.value; DB.saveProducts(all); toast('Badge updated'); } },
    'coupon-type'(el) { const l = $('#cp-val-lbl'); if (l) l.textContent = `Discount Value * (${el.value === 'flat' ? '₹' : '%'})`; },
    async 'img-upload'(el) {
      for (const f of el.files) { const d = await downscale(f); if (d) modalImages.push(d); }
      el.value = ''; drawModalImgs();
    },
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = ACTIONS[el.dataset.act]; if (fn) { if (el.tagName === 'A' && el.dataset.act) e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el && CHANGES[el.dataset.change]) CHANGES[el.dataset.change](el, e); });
  function onFilter(e) {
    const el = e.target.closest('[data-filter]'); if (!el) return;
    const [g, k] = el.dataset.filter.split('.'); if (!F[g]) return; F[g][k] = el.value; refresh();
  }
  document.addEventListener('input', onFilter);
  document.addEventListener('change', onFilter);
  document.addEventListener('submit', e => {
    const f = e.target;
    if (f.id === 'prod-form') { e.preventDefault(); saveProductForm(f); }
    else if (f.id === 'coupon-form') {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f)), code = d.code.trim().toUpperCase().replace(/\s+/g, '');
      const all = DB.coupons(), old = all.find(c => c.code === code);
      if (d.type === 'percent' && Number(d.value) > 100) return toast('Percentage cannot exceed 100');
      const rec = { code, type: d.type, value: Number(d.value), min: Number(d.min) || 0, active: !!d.active, createdAt: old ? old.createdAt : new Date().toISOString() };
      if (old) Object.assign(old, rec); else all.unshift(rec);
      DB.saveCoupons(all); couponEdit = null; toast(old ? 'Coupon updated' : 'Coupon added'); boot();
    } else if (f.id === 'tester') { e.preventDefault(); testCoupon(f.code.value, Number(f.total.value) || 0); }
  });
  window.addEventListener('hashchange', () => { if (authed()) boot(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  // Cross-tab updates: refresh when the storefront (another tab) writes new data
  window.addEventListener('storage', e => { if (authed() && /^vw-/.test(e.key || '') && !$('#prod-form') && !$('#modal-root').firstChild) { const y = scrollY; boot(); scrollTo(0, y); } });

  boot();
})();
