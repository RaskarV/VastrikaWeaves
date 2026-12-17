#!/usr/bin/env python3
"""
Vastrika Weaves — build the website catalogue from the client's Excel sheet.

  py tools/build_catalog.py                       (uses tools/source/Details_for_website.xlsx)
  py tools/build_catalog.py path/to/sheet.xlsx
  py tools/build_catalog.py --hide-unpriced       (publish only rows that have a price)
  py tools/build_catalog.py --show-without-photos (also publish sarees that have no photo yet; default: hidden)

Writes:
  assets/js/data/products.js    window.SAREES   (one entry per SKU)
  assets/js/data/taxonomy.js    window.TAXONOMY (fabric tree, occasions, colours, states, price bands)
  docs/catalog-report.md        counts per category + every decision / data problem to review

Needs:  pip install openpyxl
All category rules live in the TABLES below, so a rule change is a one-line edit.
"""
import json, re, sys, collections, datetime, pathlib
import openpyxl

ROOT = pathlib.Path(__file__).resolve().parent.parent
args = [a for a in sys.argv[1:] if not a.startswith('--')]
HIDE_UNPRICED = '--hide-unpriced' in sys.argv
# Sarees without a real photo (uploaded to Supabase, or assets/img/products/<SKU>.jpg) are hidden unless this flag is given.
PHOTOS_ONLY = '--show-without-photos' not in sys.argv
SRC = pathlib.Path(args[0]) if args else ROOT / 'tools/source/Details_for_website.xlsx'
_img = ROOT / 'tools/source/saree-images.json'   # written by upload-images.mjs: { SKU: [photo URLs] }
SAREE_IMAGES = json.loads(_img.read_text(encoding='utf-8')) if _img.exists() else {}

# ------------------------------------------------------------------ TAXONOMY
# Fabric: master category -> sub categories (client's "Filter based on Fabric" list, grouped).
FABRIC_TREE = [
    ('Cotton', ['Cotton', 'Linen Cotton', 'Muga Cotton', 'Mull Cotton', 'Kolkata Cotton', 'Khadi Cotton',
                'Linen', 'Kalyani Cotton', 'Tissue Cotton']),
    ('Silk', ['Pure Silk', 'Soft Silk', 'Tissue Silk', 'Kora Silk', 'Kosa Silk', 'Kota Silk', 'Dola Silk',
              'Mashru Silk', 'Mysore Silk', 'Gajji Silk', 'Pashmina Silk', 'Mangalgiri Silk', 'Zula Silk',
              'Viscous Silk', 'Khadi Silk', 'Other Silk']),
    ('Chanderi', ['Chanderi', 'Chanderi Cotton']),
    ('Georgette & Chiffon', ['Georgette', 'Chiffon', 'Chinon', 'Organza']),
    ('Satin & Synthetic', ['Satin', 'Polyester']),
    ('Silk Blend', ['Silk Cotton']),
]
SAMPLE_SKIP = {'Other Silk', 'Khadi Silk', 'Linen', 'Kalyani Cotton', 'Tissue Cotton', 'Chanderi Cotton', 'Silk Cotton'}  # our extras: no sample card
# raw fabric text (lower-case) -> (master, sub)
FABRIC_MAP = {
    'cotton': ('Cotton', 'Cotton'), 'mul cotton': ('Cotton', 'Mull Cotton'), 'mull cotton': ('Cotton', 'Mull Cotton'),
    'muga cotton': ('Cotton', 'Muga Cotton'), 'moga cotton': ('Cotton', 'Muga Cotton'),
    'linen cotton': ('Cotton', 'Linen Cotton'), 'cotton linen': ('Cotton', 'Linen Cotton'), 'linen': ('Cotton', 'Linen'),
    'khadi cotton': ('Cotton', 'Khadi Cotton'), 'tissue khadi cotton': ('Cotton', 'Khadi Cotton'),
    'kalyani cotton': ('Cotton', 'Kalyani Cotton'), 'kolkata cotton': ('Cotton', 'Kolkata Cotton'),
    'tissue cotton': ('Cotton', 'Tissue Cotton'),
    'pure silk': ('Silk', 'Pure Silk'), 'soft silk': ('Silk', 'Soft Silk'), 'semi soft silk': ('Silk', 'Soft Silk'),
    'premium soft silk': ('Silk', 'Soft Silk'), 'tissue silk': ('Silk', 'Tissue Silk'), 'silk tissue': ('Silk', 'Tissue Silk'),
    'pure kora silk': ('Silk', 'Kora Silk'), 'kosa silk': ('Silk', 'Kosa Silk'), 'kota': ('Silk', 'Kota Silk'),
    'dola silk': ('Silk', 'Dola Silk'), 'mysore silk': ('Silk', 'Mysore Silk'), 'gajji silk': ('Silk', 'Gajji Silk'),
    'soft rajwadi pashmina silk': ('Silk', 'Pashmina Silk'), 'mangalgiri silk': ('Silk', 'Mangalgiri Silk'),
    'zula silk': ('Silk', 'Zula Silk'), 'khadi silk': ('Silk', 'Khadi Silk'), 'khadi raw silk': ('Silk', 'Khadi Silk'),
    'khadi tussar silk': ('Silk', 'Khadi Silk'), 'chinia silk': ('Silk', 'Other Silk'),
    'silk': ('Silk', 'Other Silk'),   # generic "Silk": NOT labelled Pure Silk (purity claims need proof)
    'silk cotton': ('Silk Blend', 'Silk Cotton'), 'premium silk cotton': ('Silk Blend', 'Silk Cotton'),
    'satin': ('Satin & Synthetic', 'Satin'), 'modal satin': ('Satin & Synthetic', 'Satin'),
    'cotton silk': ('Silk Blend', 'Silk Cotton'), 'half silk': ('Silk Blend', 'Silk Cotton'),
    'chanderi cotton': ('Chanderi', 'Chanderi Cotton'), 'chanderi': ('Chanderi', 'Chanderi'),
    'georgette': ('Georgette & Chiffon', 'Georgette'), 'viscose georgette': ('Georgette & Chiffon', 'Georgette'),
    'chiffon': ('Georgette & Chiffon', 'Chiffon'), 'chinon': ('Georgette & Chiffon', 'Chinon'),
    'organza': ('Georgette & Chiffon', 'Organza'), 'organza silk': ('Georgette & Chiffon', 'Organza'),
    'art silk satin finish': ('Satin & Synthetic', 'Satin'), 'polyster': ('Satin & Synthetic', 'Polyester'),
    'viscous silk': ('Silk', 'Viscous Silk'),
}
SKU_FABRIC_FALLBACK = {'CT': ('Cotton', 'Cotton'), 'SIL': ('Silk', 'Other Silk')}   # when the fabric cell is empty

# Occasion collections: the numbered list on the Categories sheet (Sr. No. 1-8).
OCCASIONS = [
    (1, 'Everyday Wear', 'Vastrika Everyday Wear Collection', 'Soft, breathable drapes for every day'),
    (2, 'Office Edits', 'Vastrika Office Edits', 'Crisp linens and cottons for the workday'),
    (3, 'Wedding', 'Vastrika Wedding Collection', 'Silks and weaves for the wedding season'),
    (4, 'Festive', 'Vastrika Festive Collection', 'Lustrous drapes for pujas and celebrations'),
    (5, 'Premium', 'Vastrika Premium Collection', 'Our finest pieces'),
    (6, 'Party', 'Vastrika Party Collection', 'Light, flowing sarees for evenings out'),
    (7, 'Heritage Handlooms', 'Vastrika Heritage Handlooms', 'Handloom weaves with a story'),
    (8, 'Bridal Couture', 'Vastrika Bridal Couture', 'Statement sarees for the bride'),
]
OCC_BY_ID = {o[0]: o[1] for o in OCCASIONS}
CODE_TO_OCC = {'DW': 1, 'OW': 2, 'WW': 3, 'FW': 4, 'PC': 5, 'PW': 6}     # codes in the sheet / SKU prefix

# "Daily Wear / Office Wear / Festive Wear / Wedding Wear / Premium Heritage" table from the Categories sheet
WEAR_TREE = [
    ('Daily Wear', ['Mulmul Cotton', 'Printed Cotton', 'South Cotton']),
    ('Office Wear', ['Linen', 'Linen Cotton', 'Maheshwari']),
    ('Festive Wear', ['Chanderi', 'Silk Blend', 'Tissue Sarees']),
    ('Wedding Wear', ['Banarasi', 'Paithani', 'Kanjivaram']),      # sheet spells it "Banasari"
    ('Premium Heritage', ['Handloom Sarees', 'Pure Silk', 'Artisan Collections']),
]
def wear_keys(name, fabric_txt, master, sub, craft, spec, made):
    t = f'{name} {fabric_txt} {spec}'.lower(); k = []
    if sub == 'Mull Cotton': k.append('Daily Wear|Mulmul Cotton')
    if re.search(r'print|block|kalamkari|ajrakh', t): k.append('Daily Wear|Printed Cotton')
    if sub == 'Kalyani Cotton' or re.search(r'kerala|south|kasavu|onam|mangalgiri', t): k.append('Daily Wear|South Cotton')
    if sub == 'Linen': k.append('Office Wear|Linen')
    if sub == 'Linen Cotton': k.append('Office Wear|Linen Cotton')
    if 'mahesh' in t: k.append('Office Wear|Maheshwari')
    if master == 'Chanderi' or 'chanderi' in t: k.append('Festive Wear|Chanderi')
    if master == 'Silk Blend': k.append('Festive Wear|Silk Blend')
    if 'tissue' in t or 'Tissue' in sub: k.append('Festive Wear|Tissue Sarees')
    if re.search(r'banarasi|banasari|banaras|benarasi', t): k.append('Wedding Wear|Banarasi')
    if craft == 'Paithani' or 'paithani' in t: k.append('Wedding Wear|Paithani')
    if craft == 'Kanjivaram' or re.search(r'kanji|kanchi', t): k.append('Wedding Wear|Kanjivaram')
    if made.lower() == 'handloom': k.append('Premium Heritage|Handloom Sarees')
    if sub == 'Pure Silk': k.append('Premium Heritage|Pure Silk')
    if craft: k.append('Premium Heritage|Artisan Collections')
    return list(dict.fromkeys(k))

COLOURS = [  # client's "Filter based on Color" list (+ Grey, which is in the stock but not on their list)
    ('Red', '#B3202A'), ('Maroon', '#6B1426'), ('Pink', '#E48CA8'), ('Peach', '#F2B596'), ('Orange', '#E67E22'),
    ('Yellow', '#E8C547'), ('Mustard', '#C99A2E'), ('Green', '#2E7D4F'), ('Bottle Green', '#0F4D3A'),
    ('Pista Green', '#B7D8A0'), ('Peacock Green', '#0E6B63'), ('Blue', '#2F5FB3'), ('Navy Blue', '#1B2A5C'),
    ('Sky Blue', '#86B9E6'), ('Teal', '#1C8C8C'), ('Purple', '#6A3B8F'), ('Lavender', '#B9A4DD'),
    ('Black', '#111111'), ('White', '#F5F5F0'), ('Cream', '#EFE4C8'), ('Beige', '#D8C3A5'),
    ('Golden', '#C9A262'), ('Silver', '#B8BCC2'), ('Brown', '#6B4226'), ('Grey', '#8A8D91'),
]
COLOUR_MAP = {
    'baby pink': 'Pink', 'peach soft': 'Peach', 'soft green': 'Green', 'parrot green': 'Green', 'pista': 'Pista Green',
    'peacock shade': 'Peacock Green', 'peacock blue': 'Teal', 'teal blue': 'Teal', 'green blue': 'Teal',
    'jambala': 'Purple', 'off white': 'Cream', 'gray': 'Grey',
}
COLOUR_FLAGS = ['parrot green', 'soft green', 'jambala', 'peacock shade', 'peacock blue', 'green blue', 'off white', 'gray']

STATES = {  # "State Category" text -> (state, craft)
    'pride of maharashtra paithani saree': ('Maharashtra', 'Paithani'),
    'pride of maharashtra jijamata saree': ('Maharashtra', 'Jijamata'),
    'pride of tamilnadu kanjivaram saree': ('Tamil Nadu', 'Kanjivaram'),
    'pride of telangana pochampaly saree': ('Telangana', 'Pochampally'),
    'pride of uttar pradesh kora silk': ('Uttar Pradesh', 'Kora Silk'),
    'pride of karnataka ilkal saree': ('Karnataka', 'Ilkal'),
    'pride of karnataka mysore silk saree': ('Karnataka', 'Mysore Silk'),
}
PRICE_BANDS = [('under-2500', 'Under ₹2,500', 0, 2500),
               ('2500-3500', '₹2,500 – ₹3,500', 2500, 3500), ('3500-5000', '₹3,500 – ₹5,000', 3500, 5000),
               ('above-5000', 'Above ₹5,000', 5000, 10**9)]

# ------------------------------------------------------------------ helpers
SMALL = {'and', 'of', 'with', 'in', 'for', 'to', 'on', 'a', 'the', 'by'}
def clean(s): return ' '.join(str(s).split()) if s not in (None, '') else ''
def titled(s):
    out = []
    for i, w in enumerate(clean(s).split(' ')):
        if not w: continue
        out.append(w.capitalize() if (w.islower() and (i == 0 or w not in SMALL)) else w)
    t = ' '.join(out)
    return re.sub(r'\s*/\s*', ' / ', t)

report_flags = collections.defaultdict(list)
def flag(kind, msg): report_flags[kind].append(msg)

def norm_colour(raw):
    base = clean(raw).lower()
    border = ''
    m = re.search(r'\bwith\s+(.+?)\s+border$', base)
    if m: border = m.group(1); base = base[:m.start()].strip()
    elif base.endswith(' border'): base = base[:-7].strip()
    names = {c[0].lower(): c[0] for c in COLOURS}
    name = COLOUR_MAP.get(base) or names.get(base)
    return name, border, base

# ------------------------------------------------------------------ read sheet
wb = openpyxl.load_workbook(SRC, data_only=True)
ws = wb['Inventory']
products, stats = [], collections.Counter()
rows = [list(r[:17]) + [None] * (17 - len(r[:17])) for r in ws.iter_rows(min_row=2, values_only=True) if r[1]]

# ------------------------------------------------------------------ update sheets (tools/source/updates/*.xlsx)
# Smaller sheets the client sends later ("Data Sent Date_....xlsx"). Columns are matched by their heading.
# A row whose SKU is already in the main sheet fills in / replaces that saree's details; a new SKU is added.
# Their "Price" column is the COST price (same as the main sheet's "Price"), so it is never shown on the site.
UPD_COLS = {'sn': 0, 'sku': 1, 'saree name': 2, 'speciality': 3, 'category( ow/fw/pw/pc/ww )': 4,
            'category based on occasion': 5, 'state category': 6, 'category based on fabric': 7, 'colour': 8,
            'contrast border (yes/no)': 9, 'machine made /handloom': 10, 'machine made /handmade': 10, 'price': 11,
            'selling price 200%': 12, 'selling price': 12, 'status': 13, 'pictures': 14, 'shared for website': 15,
            'saree description': 16}
BLOUSE = {}   # SKU -> 'with' / 'without' blouse piece
UPDATE_MARKUP = 1.575   # selling price = cost x this, for update-sheet sarees with no selling price (same ratio as the main sheet)
by_sku = {clean(r[1]): r for r in rows}
UPDATE_FILES = sorted((ROOT / 'tools/source/updates').glob('*.xlsx'))
for uf in UPDATE_FILES:
    for uws in openpyxl.load_workbook(uf, data_only=True).worksheets:
        it = uws.iter_rows(values_only=True)
        head = [' '.join(str(h or '').lower().split()) for h in next(it, [])]
        if 'sku' not in head: continue
        for ur in it:
            cell = {h: v for h, v in zip(head, ur)}
            sku_u = clean(cell.get('sku'))
            if not sku_u: continue
            row = by_sku.get(sku_u)
            if row is None:
                row = [None] * 17; rows.append(row); by_sku[sku_u] = row; stats['update_added'] += 1
            else: stats['update_changed'] += 1
            for h, v in cell.items():
                if h in UPD_COLS and v not in (None, ''): row[UPD_COLS[h]] = v
            if clean(cell.get('with/without blouse piece')): BLOUSE[sku_u] = clean(cell['with/without blouse piece']).lower()
            # No selling price yet: use the main sheet's markup on the cost price (Darshan's choice, Dec 2026).
            if row[12] in (None, '') and row[11] not in (None, ''):
                try: row[12] = round(float(row[11]) * UPDATE_MARKUP); stats['update_marked_up'] += 1
                except (TypeError, ValueError): pass

for r in rows:
    (sn, sku, name, speciality, code, occ_nums, state_raw, fabric_raw, colour_raw, contrast, made, price, sell,
     status, pictures, shared, desc) = r[:17]
    sku, name = clean(sku), clean(name)
    sold = clean(status).lower() == 'sold'
    fabric_txt = clean(fabric_raw)

    # fabric
    key = fabric_txt.lower()
    if key in FABRIC_MAP: master, sub = FABRIC_MAP[key]
    else:
        tok = sku.split('-')[1] if sku.count('-') >= 2 else ''
        master, sub = SKU_FABRIC_FALLBACK.get(tok, ('Silk', 'Other Silk'))
        flag('Fabric guessed from SKU (cell empty/unknown)', f'{sku} “{name}” → {master} › {sub}')
        fabric_txt = fabric_txt or sub

    # colour
    cname, border, base = norm_colour(colour_raw)
    if not cname:
        flag('Colour not recognised', f'{sku}: “{colour_raw}”'); cname = None
    elif base in COLOUR_FLAGS:
        flag('Colour mapped by judgement (please confirm)', f'“{clean(colour_raw)}” → {cname}')

    # state / craft
    st, craft = STATES.get(clean(state_raw).lower(), (None, None))
    if state_raw and not st: flag('State category not recognised', f'{sku}: {state_raw}')

    # weave label for titles: craft, else a trusted speciality, else fabric sub
    spec = titled(speciality)
    trust = spec and (spec.lower() != 'kanjivaram' or re.search(r'kanji|kanchi|kanchip', (name + ' ' + fabric_txt).lower()))
    if spec and not trust: stats['speciality_ignored'] += 1
    weave = craft or (spec if trust else sub)

    # occasions: explicit numbers > sheet code > SKU prefix > derived from fabric/craft
    occ_ids, occ_src = [], None
    if occ_nums:
        occ_ids = [int(x) for x in re.findall(r'\d+', str(occ_nums)) if 1 <= int(x) <= 8]; occ_src = 'sheet numbers'
    elif clean(code).upper() in CODE_TO_OCC:
        occ_ids = [CODE_TO_OCC[clean(code).upper()]]; occ_src = 'sheet code'
    elif sku.split('-')[0].upper() in CODE_TO_OCC:
        occ_ids = [CODE_TO_OCC[sku.split('-')[0].upper()]]; occ_src = 'SKU prefix'
    else:
        text = (name + ' ' + (craft or '') + ' ' + spec).lower()
        if re.search(r'banarasi|paithani|kanjivaram|kanchipuram|bridal|bridle', text): occ_ids = [3]
        elif sub in ('Linen', 'Linen Cotton') or 'maheshwari' in text: occ_ids = [2]
        elif master in ('Chanderi', 'Silk Blend') or 'Tissue' in sub: occ_ids = [4]
        elif sub in ('Pure Silk', 'Kora Silk', 'Kosa Silk', 'Mysore Silk') or clean(made).lower() == 'handloom': occ_ids = [5, 7]
        elif master == 'Cotton': occ_ids = [1]
        else: occ_ids = [4]
        occ_src = 'derived from fabric'
    occasions = [OCC_BY_ID[i] for i in dict.fromkeys(occ_ids)]
    wear = wear_keys(name, fabric_txt, master, sub, craft, spec if trust else '', clean(made))
    stats['occ:' + occ_src] += 1

    # price (site price = "Selling Price" column, whole rupees; cost price is never published)
    try: sp = int(round(float(sell))) if sell not in (None, '') else None
    except ValueError: sp = None
    if sp is None: stats['unpriced'] += 1

    # description: client text if present, otherwise a plain factual sentence from the sheet data
    lines = [clean(x) for x in str(desc).split('\n') if clean(x)] if desc else []
    made_txt = clean(made)
    colour_label = titled(colour_raw)
    if lines:
        head = lines[0] if len(lines[0]) > 12 else f'{titled(name)} saree'
        features = [x for x in dict.fromkeys(lines[1:]) if x.lower() != head.lower()]
        description = head if head.endswith('.') else head + '.'
    else:
        features = []
        description = f'{titled(fabric_txt)} saree in {colour_label.lower()}.'
        if craft: description += f' A {craft} piece from {st}.'
        if made_txt: description += f' {made_txt}.'
    has_photo = clean(pictures).lower() == 'done'

    nm = titled(name)
    if len(nm.split()) == 1: nm += ' Saree'
    p = {
        'id': sku, 'sku': sku, 'name': nm, 'weave': weave,
        'subtitle': f'{titled(fabric_txt)} · {colour_label}',
        'fabric': titled(fabric_txt), 'fabricMaster': master, 'fabricSub': sub,
        'colour': cname, 'colourLabel': colour_label,
        'occasion': occasions[0] if occasions else '', 'occasions': occasions, 'wear': wear,
        'state': st, 'craft': craft,
        'price': sp, 'badge': None,
        'description': description, 'features': features,
        'image': f'assets/img/products/{sku}.jpg',
        'length': '5.5 m saree without blouse piece' if BLOUSE.get(sku) == 'without' else '5.5 m saree with blouse piece', 'care': 'Dry clean recommended',
        'stock': 0 if sold else 1, 'gallery': 0,
        'madeBy': made_txt or None, 'contrastBorder': {'yes': True, 'no': False}.get(clean(contrast).lower()),
        'photo': has_photo, 'sn': sn,
    }
    if SAREE_IMAGES.get(sku):   # photos uploaded to Supabase by upload-images.mjs
        p['images'] = SAREE_IMAGES[sku]; p['image'] = SAREE_IMAGES[sku][0]; p['photo'] = True
    if sold: p['active'] = False; p['soldOut'] = True
    elif sp is None and HIDE_UNPRICED: p['active'] = False
    elif PHOTOS_ONLY and not (SAREE_IMAGES.get(sku) or (ROOT / f'assets/img/products/{sku}.jpg').exists()):
        p['active'] = False; p['noPhoto'] = True
    products.append(p)

# featured order: sarees with photos first, then sheet order
products.sort(key=lambda p: (not p['photo'], int(p['sn'])))
for p in products: del p['sn']

# ------------------------------------------------------------------ sample (placeholder) cards for empty categories
live = [p for p in products if p.get('active', True)]
c_fab, c_wear, c_col, c_occ = (collections.Counter() for _ in range(4))
for p in live:
    c_fab[p['fabricMaster'] + '|' + p['fabricSub']] += 1
    for k in p['wear']: c_wear[k] += 1
    for o in p['occasions']: c_occ[o] += 1
    if p['colour']: c_col[p['colour']] += 1
SAMPLES = []
def sample(kind, group, leaf, facet, key, **f):
    sid = 'SAMPLE-' + kind + '-' + re.sub(r'[^a-z0-9]+', '-', key.lower()).strip('-')
    d = {'sample': True, 'id': sid, 'name': f'{leaf} Saree', 'subtitle': 'Sample card · coming soon', 'kind': group, 'leaf': leaf,
         'facet': facet, 'key': key, 'stock': 0,
         'fabricMaster': None, 'fabricSub': None, 'wear': [], 'occasions': [], 'colour': None, 'state': None, 'craft': None, 'price': None}
    d.update(f); SAMPLES.append(d)
for m, subs in FABRIC_TREE:
    for sb in subs:
        if sb not in SAMPLE_SKIP: sample('fabric', f'Fabric › {m}', sb, 'fabric', m + '|' + sb, fabricMaster=m, fabricSub=sb)
for m, subs in WEAR_TREE:
    for sb in subs: sample('wear', f'Occasion Wear › {m}', sb, 'wear', m + '|' + sb, wear=[m + '|' + sb])
for _, n, t, _b in OCCASIONS: sample('collection', 'Collection', n, 'occasion', n, occasions=[n])
for n, h in COLOURS: sample('colour', 'Colour', n, 'colour', n, colour=n, colourHex=h)

# ------------------------------------------------------------------ write data files
HEAD = '/* GENERATED by tools/build_catalog.py from tools/source/Details_for_website.xlsx — re-run the script after editing the sheet. */\n'
(ROOT / 'assets/js/data/products.js').write_text(
    HEAD + 'window.SAREES = [\n' + ',\n'.join(json.dumps(p, ensure_ascii=False, separators=(',', ':')) for p in products) + '\n];\n'
    + '/* Sample (placeholder) cards: one per category. Shown when that exact category is ticked, or when a category has no stock. See SITE.sampleCards in data/site.js. */\n'
    + 'window.SAMPLE_CARDS = [\n' + ',\n'.join(json.dumps(p, ensure_ascii=False, separators=(',', ':')) for p in SAMPLES) + '\n];\n', encoding='utf-8')

tax = {
    'fabric': [{'name': m, 'subs': s} for m, s in FABRIC_TREE],
    'wear': [{'name': m, 'subs': sbs} for m, sbs in WEAR_TREE],
    'occasions': [{'id': i, 'name': n, 'title': t, 'blurb': b} for i, n, t, b in OCCASIONS],
    'colours': [{'name': n, 'hex': h} for n, h in COLOURS],
    'states': [{'name': s, 'label': 'Pride of ' + s, 'crafts': sorted({c for (st, c) in STATES.values() if st == s})}
               for s in sorted({st for st, _ in STATES.values()})],
    'priceBands': [{'id': i, 'label': l, 'min': lo, 'max': hi} for i, l, lo, hi in PRICE_BANDS],
}
(ROOT / 'assets/js/data/taxonomy.js').write_text(HEAD + 'window.TAXONOMY = ' + json.dumps(tax, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')

# ------------------------------------------------------------------ report
live = [p for p in products if p.get('active', True)]
def tally(items, f):
    c = collections.Counter(); [c.update(f(p)) for p in items]; return c
out = [f'# Catalogue report — generated {datetime.date.today()}', '',
       f'Source: `{SRC.name}` · **{len(products)} sarees in the sheet** · **{len(live)} shown on the site** · '
       f'{sum(1 for p in products if p.get("soldOut"))} sold (hidden) · '
       f'{sum(1 for p in live if p["price"] is None)} shown as “Price on request” (no selling price in the sheet) · '
       f'{sum(1 for p in live if p["photo"])} with photos', '']
out += ['## Counts per category (sarees currently shown)', '', '### Fabric', '| Master | Sub-category | Count |', '|---|---|---|']
cm = tally(live, lambda p: [p['fabricMaster'] + '|' + p['fabricSub']])
for m, subs in FABRIC_TREE:
    tot = sum(v for k, v in cm.items() if k.startswith(m + '|'))
    out.append(f'| **{m}** | | **{tot}** |')
    for s in subs: out.append(f'| | {s} | {cm.get(m + "|" + s, 0)} |')
out += ['', '### Occasion collections (a saree can sit in several)', '| Collection | Count |', '|---|---|']
co = tally(live, lambda p: p['occasions']); out += [f'| {n} | {co.get(n, 0)} |' for _, n, _, _ in OCCASIONS]
out += ['', '### Occasion wear (Daily / Office / Festive / Wedding / Premium Heritage)', '| Group | Type | Count |', '|---|---|---|']
cw = tally(live, lambda p: p['wear'])
for m_, subs_ in WEAR_TREE:
    out.append(f'| **{m_}** | | |')
    out += [f'| | {x} | {cw.get(m_ + "|" + x, 0)} |' for x in subs_]
out += ['', '### Colour', '| Colour | Count |', '|---|---|']
cc = tally(live, lambda p: [p['colour']]); out += [f'| {n} | {cc.get(n, 0)} |' for n, _ in COLOURS]
out += ['', '### State (“Pride of …”)', '| State › craft | Count |', '|---|---|']
cs = tally(live, lambda p: [f"{p['state']} › {p['craft']}"] if p['state'] else [])
out += [f'| {k} | {v} |' for k, v in sorted(cs.items())]
out += ['', '## How occasions were assigned', '']
out += [f'- {k[4:]}: {v} sarees' for k, v in stats.items() if k.startswith('occ:')]
out += ['', '## Things to check with the client', '']
shared_unpriced = [p['sku'] for p in products if p['photo'] and p['price'] is None]
if shared_unpriced: out.append(f'- **All {len(shared_unpriced)} sarees that have photos / are marked “Shared for website” have no selling price** ({", ".join(shared_unpriced[:9])}). They will show “Price on request” until a price is entered.')
fw = sum(1 for p in live if p['occasions'][:1] == ['Festive'])
out.append(f'- **Occasion balance:** {fw} of {len(live)} sarees fall in *Festive* because most SKUs carry the FW code. Only rows with a code/number of their own can move to other collections — update the *Category* column in the sheet to rebalance.')
out.append(f'- **Update sheets:** {len(UPDATE_FILES)} file(s) in tools/source/updates — {stats["update_changed"]} sarees updated, {stats["update_added"]} added; {stats["update_marked_up"]} priced at cost × {UPDATE_MARKUP}. Their “Price” column is the cost price and is not shown.')
out.append(f'- **Photos only:** {sum(1 for p in products if p.get("noPhoto"))} sarees have no photo yet and are hidden from the site (run with `--show-without-photos` to show them).')
out.append(f'- **Prices:** {stats["unpriced"]} rows have no “Selling Price” — shown as *Price on request* with an enquire button (run with `--hide-unpriced` to hide them instead).')
sample = [r for r in rows if r[11] and r[12]]
if sample:
    ratio = sorted(round(float(r[12]) / float(r[11]), 2) for r in sample)[len(sample) // 2]
    out.append(f'- **Selling-price column is headed “200%” but is about {ratio}× the cost price** (e.g. ₹{int(float(sample[0][11]))} → ₹{int(float(sample[0][12]))}). The site uses the Selling Price column as written; the cost price is never published.')
out.append(f'- **“Speciality” column looks filled-down:** {stats["speciality_ignored"]} rows say *Kanjivaram* on cotton/Paithani sarees. Those were ignored for the weave label (not used as a filter).')
out.append('- **Photos:** only sarees marked *Pictures = Done* have photos; name each file after the SKU (e.g. `assets/img/products/FW-KOSIL-ORN-197.jpg`). Until then a branded placeholder shows.')
out.append('- **Descriptions:** only rows with text in *Saree Description* use it; all others get a short factual line built from fabric, colour and craft.')
out.append('- **Stock:** each SKU is treated as a single piece (stock 1 → “Only 1 left”). Change `stock` if a SKU has more.')
out.append('- **Spelling fixed in labels:** “Bridle Couture” → *Bridal Couture*; fabric spellings merged (Mul/Mull, Muga/Moga, Cotton Linen/Linen Cotton, Viscous/Viscose, Polyster).')
out.append('- **Generic “Silk”** fabric is shown as *Other Silk* (not “Pure Silk”) so no purity is claimed without proof.')
out.append(f'- **Sample cards:** {len(SAMPLES)} placeholder cards (one per category) are in `window.SAMPLE_CARDS`. Setting `sampleCards` in `assets/js/data/site.js`: `selected` (default) = shown after the real sarees when that exact category is ticked, and always when it has no stock; `empty` = only when there is no stock; `off` = never. Switch to `empty` or `off` before launch.')
out.append('- **Occasion wear is derived from the sheet data** (fabric, craft and name keywords, e.g. Mull Cotton → Mulmul Cotton, Maheshwari in the name → Maheshwari). The client table says “Banasari”; the site shows *Banarasi*. Sarees that match none of the 15 types (about a quarter) simply do not appear under Occasion Wear.')
out.append('- **Categories the client listed but with 0 sarees right now** are hidden in the filters until stock arrives: ' + ', '.join(s for m, subs in FABRIC_TREE for s in subs if not cm.get(m + '|' + s)) + '.')
for k, v in report_flags.items():
    out += ['', f'### {k} ({len(v)})'] + [f'- {x}' for x in dict.fromkeys(v)][:40]
(ROOT / 'docs/catalog-report.md').write_text('\n'.join(out) + '\n', encoding='utf-8')
print(f'{len(products)} sarees · {len(live)} live · {stats["unpriced"]} unpriced · report -> docs/catalog-report.md')

# ------------------------------------------------------------------ collections page (crawlable static links + live counts)
from urllib.parse import quote_plus
def esc(t): return t.replace('&', '&amp;').replace('<', '&lt;')
CARD = 'group flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md transition-colors duration-state-change hover:border-brand-gold'
OCC_IMG = {'Wedding': 'bridal.jpg', 'Festive': 'festive.jpg', 'Heritage Handlooms': 'handloom.jpg', 'Party': 'contemporary.jpg'}
cnt_f = collections.Counter(); cnt_o = collections.Counter(); cnt_c = collections.Counter(); cnt_s = collections.Counter()
for p in live:
    cnt_f[p['fabricMaster']] += 1; cnt_f[p['fabricMaster'] + '|' + p['fabricSub']] += 1
    for o in p['occasions']: cnt_o[o] += 1
    if p['colour']: cnt_c[p['colour']] += 1
    if p['state']: cnt_s[p['state']] += 1; cnt_s[p['state'] + '|' + p['craft']] += 1
H2 = 'font-display text-display-md-mobile lg:text-display-md text-light-on-surface mb-gutter-lg'
SEC = 'mx-auto max-w-7xl px-gutter-md lg:px-gutter-xl py-gutter-xl lg:py-section'
chip = lambda href, text: f'<a href="{href}" class="rounded-full border border-light-outline-variant px-gutter-sm py-1 font-label text-label-sm text-light-on-surface-variant hover:border-brand-gold hover:text-light-primary">{esc(text)}</a>'
def plural(n): return f'{n} saree' + ('' if n == 1 else 's')

occ_cards = ''
for _, n, title, blurb in OCCASIONS:
    img = (f'<div class="overflow-hidden rounded-sm bg-light-surface-container"><img src="../assets/img/occasions/{OCC_IMG[n]}" alt="{esc(n)} sarees" loading="lazy" class="img-fallback h-40 w-full object-cover transition-transform duration-surface-enter group-hover:scale-105"></div>' if n in OCC_IMG else '')
    occ_cards += (f'<a href="../pages/shop.html?occasion={quote_plus(n)}" class="{CARD}">{img}<div class="flex flex-col gap-gutter-xs">'
                  f'<span class="font-label text-label-sm text-light-secondary uppercase tracking-wider">{plural(cnt_o[n])}</span>'
                  f'<h3 class="font-title text-title-lg text-light-on-surface group-hover:text-light-primary">{esc(n)}</h3>'
                  f'<p class="font-body text-body-sm text-light-on-surface-variant">{esc(blurb)}</p></div></a>\n')
fab_cards = ''
for m, subs in FABRIC_TREE:
    chips = ''.join(chip(f'../pages/shop.html?fabric={quote_plus(m + "|" + s_)}', f'{s_} ({cnt_f[m + "|" + s_] or "soon"})') for s_ in subs if s_ not in SAMPLE_SKIP or cnt_f[m + '|' + s_])
    fab_cards += (f'<div class="{CARD}"><span class="font-label text-label-sm text-light-secondary uppercase tracking-wider">{plural(cnt_f[m])}</span>'
                  f'<a href="../pages/shop.html?fabric={quote_plus(m)}"><h3 class="font-title text-title-lg text-light-on-surface hover:text-light-primary">{esc(m)}</h3></a>'
                  f'<div class="flex flex-wrap gap-gutter-xs">{chips}</div></div>\n')
state_cards = ''
for st_ in sorted({a for a, _ in STATES.values()}):
    crafts = sorted({c for a, c in STATES.values() if a == st_ and cnt_s[a + '|' + c]})
    if not cnt_s[st_]: continue
    chips = ''.join(chip(f'../pages/shop.html?state={quote_plus(st_ + "|" + c)}', f'{c} ({cnt_s[st_ + "|" + c]})') for c in crafts)
    state_cards += (f'<div class="{CARD}"><span class="font-label text-label-sm text-light-secondary uppercase tracking-wider">{plural(cnt_s[st_])}</span>'
                    f'<a href="../pages/shop.html?state={quote_plus(st_)}"><h3 class="font-title text-title-lg text-light-on-surface hover:text-light-primary">Pride of {esc(st_)}</h3></a>'
                    f'<div class="flex flex-wrap gap-gutter-xs">{chips}</div></div>\n')
cnt_w = collections.Counter()
for p_ in live:
    for k_ in p_['wear']: cnt_w[k_] += 1; cnt_w[k_.split('|')[0]] += 1
wear_cards = ''
for m, subs in WEAR_TREE:
    chips = ''.join(chip(f'../pages/shop.html?wear={quote_plus(m + "|" + s_)}', f'{s_} ({cnt_w[m + "|" + s_] or "soon"})') for s_ in subs)
    wear_cards += (f'<div class="{CARD}"><span class="font-label text-label-sm text-light-secondary uppercase tracking-wider">{plural(cnt_w[m])}</span>'
                   f'<a href="../pages/shop.html?wear={quote_plus(m)}"><h3 class="font-title text-title-lg text-light-on-surface hover:text-light-primary">{esc(m)}</h3></a>'
                   f'<div class="flex flex-wrap gap-gutter-xs">{chips}</div></div>\n')
col_links = ''.join(f'<a href="../pages/shop.html?colour={quote_plus(n)}" class="inline-flex items-center gap-gutter-xs rounded-full border border-light-outline-variant px-gutter-md py-1.5 hover:border-brand-gold">'
                    f'<span class="vw-dot" style="background:{h}"></span><span class="font-label text-label-md text-light-on-surface">{esc(n)}</span><span class="vw-count">{cnt_c[n] or "soon"}</span></a>\n'
                    for n, h in COLOURS)
body = (f'<section class="{SEC}"><h2 class="{H2}">By Occasion</h2><div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md lg:gap-gutter-lg">\n{occ_cards}</div></section>\n'
        f'<section class="bg-light-surface-container {SEC}"><h2 class="{H2}">By Occasion Wear</h2><div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md lg:gap-gutter-lg">\n{wear_cards}</div></section>\n'
        f'<section class="{SEC}"><h2 class="{H2}">By Fabric</h2><div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md lg:gap-gutter-lg">\n{fab_cards}</div></section>\n'
        f'<section class="bg-light-surface-container {SEC}"><h2 class="{H2}">Shop by State</h2><div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md lg:gap-gutter-lg">\n{state_cards}</div></section>\n'
        f'<section class="{SEC}"><h2 class="{H2}">By Colour</h2><div class="flex flex-wrap gap-gutter-sm">\n{col_links}</div></section>')
cp = ROOT / 'pages/collections.html'
html = cp.read_text(encoding='utf-8')
html = re.sub(r'(<!-- AUTO:collections:start[^>]*-->).*?(<!-- AUTO:collections:end -->)', lambda m: m.group(1) + '\n' + body + '\n' + m.group(2), html, flags=re.S)
cp.write_text(html, encoding='utf-8')
print('collections page regenerated')
