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
- Emails, and server-side storage of Cash-on-Delivery orders. (Online payments now run through Razorpay, see "Razorpay setup".) Orders, styling requests, contact messages and
  newsletter emails are kept only in the visitor's browser (`localStorage`: `vw-orders`, `vw-styling-requests`,
  `vw-contact-messages`, `vw-newsletter`) until a backend is added.
- PIN-code delivery check is a placeholder message until a courier API is connected.
- Tailwind is still loaded from its CDN (deferred). For the best speed score, compile it to a CSS file before launch.
- Privacy Policy and Terms are drafts and need legal review.

## Razorpay setup
Online payments use Razorpay Checkout in the browser plus four Supabase Edge Functions (`supabase/functions/`):
`create-razorpay-order` (prices the cart from the database, holds stock, creates or reuses the Razorpay order), `verify-razorpay-payment`
(checks the signature, asks Razorpay to confirm the payment, marks the order paid once), `order-status` (lets the browser recover a payment it lost track of)
and `razorpay-webhook` (safety net if the customer closes the tab after paying).

**Double/lost-payment protection:** one Razorpay order per cart (retries reuse it; Razorpay accepts only one payment per order), a 20-minute stock hold,
a "paid in the last 30 minutes" check, automatic capture of authorized payments, automatic refund of duplicate payments or sold-out pieces
(logged in `payment_issues`), and a pending-payment record in the browser that is re-checked on the checkout and confirmation pages.

1. **Razorpay:** create an account, then Dashboard -> API Keys -> generate **test** keys (`rzp_test_...`).
2. **Database:** Supabase dashboard -> SQL Editor -> run `supabase/migrations/001_razorpay_orders.sql`, then `002_payment_safety.sql`. This creates `catalog`, `coupons`, `orders`
   and seeds the catalog from `products.js`. **The server charges the prices in `catalog`**, so update that table whenever you change a price,
   discount or stock, and add your coupons to `coupons`.
3. **Secrets + deploy** (needs the [Supabase CLI](https://supabase.com/docs/guides/cli), project ref `tqhgxxqmzkxeyvzjljep`):
   ```powershell
   copy supabase\.env.example supabase\.env      # fill in the values
   supabase login
   supabase link --project-ref tqhgxxqmzkxeyvzjljep
   supabase secrets set --env-file supabase/.env
   supabase functions deploy create-razorpay-order
   supabase functions deploy verify-razorpay-payment
   supabase functions deploy order-status
   supabase functions deploy razorpay-webhook
   ```
4. **Webhook:** Razorpay Dashboard -> Settings -> Webhooks -> Add: URL `https://tqhgxxqmzkxeyvzjljep.supabase.co/functions/v1/razorpay-webhook`,
   secret = `RAZORPAY_WEBHOOK_SECRET`, events `payment.captured` and `order.paid` (add `payment.authorized` if your account uses manual capture).
5. **Storefront:** put your Key ID in `assets/js/config/razorpay.js` (Key ID only, never the secret).
6. **Test:** pay with Razorpay's test UPI id `success@razorpay` or test card `4111 1111 1111 1111` (any future expiry, any CVV). Check `orders` shows `paid`, and look at `payment_issues` for anything that needs you (it should stay empty).
7. **Go live:** after Razorpay KYC approval, switch to `rzp_live_...` in both `supabase/.env` (re-run `secrets set`) and `razorpay.js`, and recreate the live webhook.

Cash on Delivery still saves the order in the visitor's browser only. The admin panel's orders view is also browser-local, so paid orders
are visible in the Supabase `orders` table (Table Editor) until the admin is moved to a backend; "Auto Sync Razorpay" there is still a stub.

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
