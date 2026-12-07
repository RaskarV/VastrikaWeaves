#!/usr/bin/env python3
"""
Vastrika Weaves - small SEO helper (no dependencies).

  py tools/site_tools.py domain https://www.yourdomain.com   set the live domain everywhere
  py tools/site_tools.py ga G-ABC123XYZ9                      set the Google Analytics 4 measurement ID
  py tools/site_tools.py sitemap                              regenerate sitemap.xml (run after adding pages/sarees)
  py tools/site_tools.py version 2                            bump the ?v= cache-busting tag on CSS/JS (run after editing them)
"""
import datetime, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEXT_EXT = {'.html', '.js', '.txt', '.xml', '.json', '.md'}
SKIP_DIRS = {'.git', 'node_modules', 'tools'}
NOT_IN_SITEMAP = {'privacy.html', 'terms.html'}   # indexable, but not "important" pages


def text_files():
    for p in ROOT.rglob('*'):
        if p.is_file() and p.suffix in TEXT_EXT and not (set(p.relative_to(ROOT).parts) & SKIP_DIRS):
            yield p


def current_domain():
    m = re.search(r"url:\s*'(https?://[^']+)'", (ROOT / 'assets/js/data/site.js').read_text(encoding='utf-8'))
    return m.group(1).rstrip('/') if m else None


def cmd_domain(new):
    new = new.rstrip('/')
    if not re.match(r'^https?://[a-z0-9.-]+(:\d+)?$', new, re.I):
        sys.exit('Give the bare origin, e.g. https://www.yourdomain.com (no trailing path).')
    old = current_domain()
    if not old:
        sys.exit('Could not find SITE.url in assets/js/data/site.js')
    n = 0
    for p in text_files():
        if p.name == 'README.md':
            continue
        s = p.read_text(encoding='utf-8')
        if old in s:
            p.write_text(s.replace(old, new), encoding='utf-8'); n += 1
    print(f'{old} -> {new} in {n} files')


def cmd_ga(gid):
    if not re.match(r'^G-[A-Z0-9]{6,}$', gid):
        sys.exit('A GA4 measurement ID looks like G-ABC123XYZ9')
    n = 0
    for p in ROOT.rglob('*.html'):
        s = p.read_text(encoding='utf-8')
        t = re.sub(r'G-[A-Z0-9]{6,}', gid, s)
        if t != s:
            p.write_text(t, encoding='utf-8'); n += 1
    print(f'GA ID set to {gid} in {n} files')


def cmd_version(v):
    n = 0
    for p in ROOT.rglob('*.html'):
        s = p.read_text(encoding='utf-8')
        t = re.sub(r'(assets/(?:css|js)/[^"\'?]+\.(?:css|js))\?v=[^"\']*', lambda m: f'{m.group(1)}?v={v}', s)
        if t != s:
            p.write_text(t, encoding='utf-8'); n += 1
    print(f'asset version -> v={v} in {n} files')


def lastmod(*paths):
    t = max(pathlib.Path(p).stat().st_mtime for p in paths)
    return datetime.datetime.fromtimestamp(t).strftime('%Y-%m-%d')


def cmd_sitemap():
    base = current_domain()
    if not base:
        sys.exit('Could not find SITE.url in assets/js/data/site.js')
    products = ROOT / 'assets/js/data/products.js'
    urls = [(f'{base}/', lastmod(ROOT / 'index.html', products))]
    for p in sorted((ROOT / 'pages').glob('*.html')):
        html = p.read_text(encoding='utf-8')
        if p.name in NOT_IN_SITEMAP or p.name == 'product.html':
            continue
        if re.search(r'<meta name="robots" content="[^"]*noindex', html):
            continue
        urls.append((f'{base}/pages/{p.name}', lastmod(p)))
    ids = re.findall(r"\bid:\s*'(vw-[^']+)'", products.read_text(encoding='utf-8'))
    pm = lastmod(products, ROOT / 'pages/product.html')
    urls += [(f'{base}/pages/product.html?id={i}', pm) for i in ids]
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for loc, mod in urls:
        out.append(f'  <url><loc>{loc}</loc><lastmod>{mod}</lastmod></url>')
    out.append('</urlset>')
    (ROOT / 'sitemap.xml').write_text('\n'.join(out) + '\n', encoding='utf-8')
    print(f'sitemap.xml written with {len(urls)} URLs ({base})')


if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) == 2 and a[0] == 'domain': cmd_domain(a[1])
    elif len(a) == 2 and a[0] == 'ga': cmd_ga(a[1])
    elif len(a) == 2 and a[0] == 'version': cmd_version(a[1])
    elif len(a) == 1 and a[0] == 'sitemap': cmd_sitemap()
    else: print(__doc__)
