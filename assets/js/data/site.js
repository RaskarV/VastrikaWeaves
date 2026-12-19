/*
 * Site-wide settings for Vastrika Weaves.
 * Anything wrapped in [square brackets] is a PLACEHOLDER for information we do not have yet.
 * Replace it here once and it updates on every page that uses it.
 */
window.SITE = {
  name: 'Vastrika Weaves',
  // Live origin (no trailing slash). Used for canonical URLs, Open Graph, schema and the sitemap.
  // Change it everywhere at once with:  py tools/site_tools.py domain https://www.yourdomain.com
  url: 'https://www.vastrikaweaves.com',
  tagline: 'Weaving India Together',
  motto: 'Handpicked with Love',
  contact: {
    phone: '+91 9975997511',
    whatsapp: '+91 9975997511',
    // email: '[Add support email]',
    // address: '[Add studio / registered address]',
    // hours: '[Add support hours, e.g. Mon–Sat, 10 AM – 7 PM IST]',
  },
  social: {
    instagram: 'https://instagram.com/vastrika.weaves', // e.g. 'https://instagram.com/yourhandle' - icon hidden while empty
    // facebook: '',
    // youtube: '',
    // pinterest: '',
  },
  shipping: { freeAbove: 2999, charge: 100, days: '3–7 working days', returnWindowDays: 7 },
  // Header / footer navigation. `href` is relative to the site root.
  nav: [
    { label: 'Collections', href: 'pages/collections.html', key: 'collections' },
    { label: 'Silk', href: 'pages/shop.html?fabric=Silk', key: 'silks' },
    { label: 'Cotton', href: 'pages/shop.html?fabric=Cotton', key: 'handloom' },
    { label: 'Weavers', href: 'pages/weavers.html', key: 'weavers' },
    { label: 'Our Story', href: 'pages/about.html', key: 'about' },
  ],
  // Category lists below mirror window.TAXONOMY (generated from the client's sheet by tools/build_catalog.py).
  // Sample (placeholder) saree cards, one per category, for client review:
  //   'selected' = also show a category's sample card after the real sarees when that exact category is ticked (always when it has no stock)
  //   'empty'    = only when a category has no stock yet      'off' = never
  sampleCards: 'off',
  weaves: ['Silk', 'Cotton', 'Silk Blend', 'Chanderi', 'Georgette & Chiffon', 'Satin & Synthetic'],   // fabric master categories
  occasions: ['Everyday Wear', 'Office Edits', 'Wedding', 'Festive', 'Premium', 'Party', 'Heritage Handlooms', 'Bridal Couture'],
};
