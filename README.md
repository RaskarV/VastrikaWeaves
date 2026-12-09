# Vastrika Weaves — Storefront

A multi-page static storefront for Vastrika Weaves (curated Indian sarees). No build step.
Colours follow the **Oxblood Noir** theme, sampled from the logo: near-black page `#0C0607`, cards `#140A0C`, oxblood glows `#420810` / `#6B1426`, Antique Gold `#C9A262`, Champagne text `#F4EBDD`, footer `#080405`. All tokens live in `assets/js/config/tailwind.config.js`; the glow/blend layer (gradient backgrounds, pill navbar, diamond dividers) is at the bottom of `assets/css/styles.css`. Fonts and type scale are unchanged.

## Run it
Use a tiny local server (recommended, so links like `pages/product.html?id=vw-01` behave like a real site):

```powershell
py -m http.server 8000      # Windows
# python3 -m http.server 8000   # macOS / Linux
```
Then open http://localhost:8000. Opening `index.html` by double-click also works.
Tailwind and Google Fonts load from their CDNs, so you need an internet connection.

## Structure
```
vastrika-weaves/
├── index.html                    Home (hero, occasions, curated edit, story, reviews, care)
├── 404.html                      Not-found page
├── pages/
│   ├── shop.html                 All sarees: weave / occasion / price filters, search, sort (URL-driven)
│   ├── collections.html          Browse by occasion and by weave
│   ├── product.html              Product detail (?id=vw-01): gallery, specs, PIN check, related
│   ├── cart.html                 Full shopping bag
│   ├── checkout.html             Delivery details + payment choice
│   ├── order-confirmation.html   Order receipt
│   ├── wishlist.html             Saved sarees
│   ├── about.html  weavers.html  Brand story, weaving clusters
│   ├── silk-care.html  shipping-returns.html  faq.html   Customer care
│   ├── styling.html              Book a video styling call
│   ├── contact.html              Contact form + details
│   ├── admin.html                Admin panel (see "Admin panel" below)
│   └── privacy.html  terms.html  Legal (drafts)
└── assets/
    ├── css/styles.css            Small extras on top of Tailwind (chips, drawers, placeholders)
    ├── js/
    │   ├── config/tailwind.config.js   Brand palette, fonts, type scale
    │   ├── data/products.js            Saree catalog — edit here to add/re-price sarees
    │   ├── data/site.js                Contact details, social links, nav, shipping settings
    │   ├── core/store.js               Wishlist, bag, storage, toast, image placeholders, product card
    │   ├── components/layout.js        Shared header, footer, mobile menu, bag + wishlist drawers
    │   ├── components/catalog.js       Filterable product grid (home + shop)
    │   └── pages/                      One small script per page
    └── img/
        ├── logo.png
        └── products/ hero/ occasions/ weavers/ about/     ← put photos here
```

## Admin panel
Open `pages/admin.html` (also reachable at `pages/admin.html#/vw-portal`). First visit asks you to set a password.
Tabs: **Dashboard** (revenue, orders, 7-day chart, status distribution, abandoned-cart alert, recent orders) ·
**Orders** (search, status / payment / time filters, status changes, order details, print invoice, copy emails) ·
**Products** (add / edit / delete, price, discount %, stock, badge, visibility, photos — changes appear on the storefront) ·
**Coupons** (create / edit / enable / disable / delete + live tester; customers apply codes in their bag) ·
**Inquiries** (contact + styling-call messages: mark read / resolved, reply by email) ·
**Subscribers** (search, copy, export CSV, send mail, delete) ·
**Abandoned Carts** (captured when a visitor types contact details at checkout; WhatsApp / email follow-up, mark contacted / recovered) ·
**Customers** (built from orders).
Everything lives in the browser's `localStorage` (keys `vw-products`, `vw-coupons`, `vw-orders`, `vw-carts`, …), so the admin
only sees data from the same browser. The password gate is client-side only — put the admin behind real server-side
authentication when you add a backend. "Auto Sync Razorpay", "Recover Payment by ID" and "Push to Shiprocket" are stubs until
those APIs are connected (Shiprocket just sets a local flag).

## Placeholders
- **Photos:** every image slot already points at a file path. Until you add the file, a branded
  "PHOTO PLACEHOLDER" tile is shown automatically. Just drop a file with the exact name in the folder:
  - `assets/img/products/vw-01.jpg … vw-08.jpg` (extra gallery shots: `vw-01-2.jpg`, `vw-01-3.jpg`, `vw-01-4.jpg`)
  - `assets/img/hero/hero-main.jpg`
  - `assets/img/occasions/bridal.jpg`, `festive.jpg`, `handloom.jpg`, `contemporary.jpg`
  - `assets/img/occasions/weave-banarasi.jpg`, `weave-kanjivaram.jpg`, `weave-chanderi.jpg`, `weave-organza.jpg`, `weave-linen.jpg`
  - `assets/img/weavers/varanasi.jpg`, `kanchipuram.jpg`, `chanderi.jpg`, `bhagalpur.jpg`, `kolkata.jpg`
  - `assets/img/about/founder.jpg`, `loom-hands.jpg`
- **Missing information:** shown as dashed gold `[Add …]` tags — contact details, founder story,
  weaver names, customer reviews, certificate numbers, courier/refund details, legal entity, etc.
  Contact details and social links are set once in `assets/js/data/site.js`.
  Search the project for `[Add` to find the rest.
- **Product details** (SKU, fabric composition, stock) are placeholders in `assets/js/data/products.js`.

## What works today
Filter / search / sort, wishlist and bag (saved in the visitor's browser), product pages, checkout form with
Indian mobile/PIN validation, order confirmation, styling-call and contact forms, newsletter signup.

## Not connected yet
- Payments (Razorpay / UPI), real order storage and emails. Orders, styling requests, contact messages and
  newsletter emails are kept only in the visitor's browser (`localStorage`: `vw-orders`, `vw-styling-requests`,
  `vw-contact-messages`, `vw-newsletter`) until a backend is added.
- PIN-code delivery check is a placeholder message until a courier API is connected.
- Tailwind is still loaded from its CDN (deferred). For the best speed score, compile it to a CSS file before launch.
- Privacy Policy and Terms are drafts and need legal review.

## SEO setup (what is in place)
| Item | Where |
|---|---|
| Non-blocking CSS/JS | every `<script>` has `defer`; Google Fonts + `styles.css` load via `media="print" onload` with a `<noscript>` fallback |
| Titles, descriptions, H1/H2 keywords, canonical, Open Graph, Twitter | each page `<head>`; per-saree values are set in `assets/js/pages/product.js` |
| Structured data (JSON-LD) | Organization + WebSite (home), WebPage/CollectionPage/AboutPage/ContactPage + BreadcrumbList, FAQPage (`faq.html`), Product + BreadcrumbList (`product.js`) |
| `robots.txt`, `sitemap.xml` | site root; sitemap lists indexable pages + every saree in `products.js` |
| Cache headers | `_headers` (Netlify / Cloudflare Pages), `vercel.json`, `.htaccess` (Apache), `deploy/nginx.conf.example`. GitHub Pages cannot set custom headers |
| Google Analytics 4 | inline gtag snippet in every public page `<head>` (not the admin) |
| Placeholder photos | every image path now has a real file, so nothing 404s. Replace with real photos using the same file names |

### Before you launch (PowerShell)
```powershell
py tools/site_tools.py domain https://www.yourdomain.com   # canonical, og:url, schema, robots, sitemap
py tools/site_tools.py ga G-XXXXXXXXXX                       # your GA4 measurement ID
py tools/site_tools.py sitemap                               # after adding sarees or pages
```
After editing any CSS/JS file, run `py tools/site_tools.py version 2` (any new value) so visitors get the new file despite the 1-year cache.
`noindex` pages: cart, checkout, wishlist, order-confirmation, admin, 404.

## Catalogue & categories (from the client's Excel sheet)

The saree catalogue and every filter are generated from `tools/source/Details_for_website.xlsx` (sheets *Inventory* and *Categories*):

```
pip install openpyxl
py tools/build_catalog.py                 # rebuilds products.js, taxonomy.js, the Collections page and docs/catalog-report.md
py tools/build_catalog.py --hide-unpriced # same, but hides sarees that have no Selling Price
py tools/site_tools.py sitemap            # refresh sitemap.xml afterwards
```

- **Filters** (each its own section on the shop page; masters open as dropdowns): *Collection* (the 8 Vastrika collections), *Occasion Wear* (Daily / Office / Festive / Wedding / Premium Heritage → their types), *Fabric* (Cotton → Linen Cotton, Muga Cotton, Mull Cotton, Khadi Cotton …; Silk → Pure Silk, Soft Silk, Kora Silk …), *Colour*, *Shop by State*, plus price and sort. The groupings and spelling clean-up are the tables at the top of `tools/build_catalog.py`.
- **Sample cards:** every category has a placeholder card (`window.SAMPLE_CARDS`). Control with `sampleCards` in `assets/js/data/site.js` (`selected` / `empty` / `off`).
- **Occasion** = the eight Vastrika collections on the Categories sheet. **Colour** = the client's colour list. **Shop by State** = the “Pride of …” categories. **Price** bands are in the same script.
- Sarees with no *Selling Price* show **Price on request** with a WhatsApp enquiry button and cannot be added to the bag. Sold sarees are hidden.
- Photos: save each as `assets/img/products/<SKU>.jpg` (e.g. `FW-KOSIL-ORN-197.jpg`).
- `docs/catalog-report.md` lists counts per category and every data problem to confirm with the client.
