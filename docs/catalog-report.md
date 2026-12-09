# Catalogue report — generated 2026-12-09

Source: `Details_for_website.xlsx` · **306 sarees in the sheet** · **238 shown on the site** · 68 sold (hidden) · 144 shown as “Price on request” (no selling price in the sheet) · 9 with photos

## Counts per category (sarees currently shown)

### Fabric
| Master | Sub-category | Count |
|---|---|---|
| **Cotton** | | **99** |
| | Cotton | 42 |
| | Linen Cotton | 17 |
| | Muga Cotton | 19 |
| | Mull Cotton | 5 |
| | Kolkata Cotton | 0 |
| | Khadi Cotton | 5 |
| | Linen | 2 |
| | Kalyani Cotton | 8 |
| | Tissue Cotton | 1 |
| **Silk** | | **98** |
| | Pure Silk | 11 |
| | Soft Silk | 37 |
| | Tissue Silk | 11 |
| | Kora Silk | 4 |
| | Kosa Silk | 1 |
| | Kota Silk | 1 |
| | Dola Silk | 1 |
| | Mashru Silk | 0 |
| | Mysore Silk | 1 |
| | Gajji Silk | 3 |
| | Pashmina Silk | 3 |
| | Mangalgiri Silk | 2 |
| | Zula Silk | 4 |
| | Viscous Silk | 2 |
| | Khadi Silk | 3 |
| | Other Silk | 14 |
| **Chanderi** | | **4** |
| | Chanderi | 1 |
| | Chanderi Cotton | 3 |
| **Georgette & Chiffon** | | **10** |
| | Georgette | 4 |
| | Chiffon | 1 |
| | Chinon | 3 |
| | Organza | 2 |
| **Satin & Synthetic** | | **9** |
| | Satin | 1 |
| | Polyester | 8 |
| **Silk Blend** | | **18** |
| | Silk Cotton | 18 |

### Occasion collections (a saree can sit in several)
| Collection | Count |
|---|---|
| Everyday Wear | 2 |
| Office Edits | 45 |
| Wedding | 15 |
| Festive | 159 |
| Premium | 11 |
| Party | 20 |
| Heritage Handlooms | 4 |
| Bridal Couture | 4 |

### Occasion wear (Daily / Office / Festive / Wedding / Premium Heritage)
| Group | Type | Count |
|---|---|---|
| **Daily Wear** | | |
| | Mulmul Cotton | 5 |
| | Printed Cotton | 24 |
| | South Cotton | 17 |
| **Office Wear** | | |
| | Linen | 2 |
| | Linen Cotton | 17 |
| | Maheshwari | 9 |
| **Festive Wear** | | |
| | Chanderi | 6 |
| | Silk Blend | 18 |
| | Tissue Sarees | 16 |
| **Wedding Wear** | | |
| | Banarasi | 15 |
| | Paithani | 33 |
| | Kanjivaram | 25 |
| **Premium Heritage** | | |
| | Handloom Sarees | 3 |
| | Pure Silk | 11 |
| | Artisan Collections | 65 |

### Colour
| Colour | Count |
|---|---|
| Red | 23 |
| Maroon | 13 |
| Pink | 25 |
| Peach | 2 |
| Orange | 6 |
| Yellow | 22 |
| Mustard | 0 |
| Green | 33 |
| Bottle Green | 1 |
| Pista Green | 0 |
| Peacock Green | 3 |
| Blue | 23 |
| Navy Blue | 8 |
| Sky Blue | 3 |
| Teal | 4 |
| Purple | 12 |
| Lavender | 10 |
| Black | 17 |
| White | 9 |
| Cream | 7 |
| Beige | 5 |
| Golden | 1 |
| Silver | 0 |
| Brown | 7 |
| Grey | 4 |

### State (“Pride of …”)
| State › craft | Count |
|---|---|
| Karnataka › Ilkal | 3 |
| Karnataka › Mysore Silk | 1 |
| Maharashtra › Jijamata | 2 |
| Maharashtra › Paithani | 33 |
| Tamil Nadu › Kanjivaram | 13 |
| Telangana › Pochampally | 9 |
| Uttar Pradesh › Kora Silk | 4 |

## How occasions were assigned

- sheet code: 139 sarees
- SKU prefix: 151 sarees
- derived from fabric: 3 sarees
- sheet numbers: 13 sarees

## Things to check with the client

- **All 9 sarees that have photos / are marked “Shared for website” have no selling price** (FW-PSSIL-RED-184, FW-SIL-ORN-192, FW-SIL-GRN-193, FW-KOSIL-ORN-197, FW-KOSIL-BLU-198, FW-KOSIL-RED-200, PW-SIL-ORG-300, PW-SIL-GRN-301, PW-SIL-WHT-302). They will show “Price on request” until a price is entered.
- **Occasion balance:** 152 of 238 sarees fall in *Festive* because most SKUs carry the FW code. Only rows with a code/number of their own can move to other collections — update the *Category* column in the sheet to rebalance.
- **Prices:** 180 rows have no “Selling Price” — shown as *Price on request* with an enquire button (run with `--hide-unpriced` to hide them instead).
- **Selling-price column is headed “200%” but is about 1.57× the cost price** (e.g. ₹1999 → ₹3144). The site uses the Selling Price column as written; the cost price is never published.
- **“Speciality” column looks filled-down:** 20 rows say *Kanjivaram* on cotton/Paithani sarees. Those were ignored for the weave label (not used as a filter).
- **Photos:** only sarees marked *Pictures = Done* have photos; name each file after the SKU (e.g. `assets/img/products/FW-KOSIL-ORN-197.jpg`). Until then a branded placeholder shows.
- **Descriptions:** only rows with text in *Saree Description* use it; all others get a short factual line built from fabric, colour and craft.
- **Stock:** each SKU is treated as a single piece (stock 1 → “Only 1 left”). Change `stock` if a SKU has more.
- **Spelling fixed in labels:** “Bridle Couture” → *Bridal Couture*; fabric spellings merged (Mul/Mull, Muga/Moga, Cotton Linen/Linen Cotton, Viscous/Viscose, Polyster).
- **Generic “Silk”** fabric is shown as *Other Silk* (not “Pure Silk”) so no purity is claimed without proof.
- **Sample cards:** 75 placeholder cards (one per category) are in `window.SAMPLE_CARDS`. Setting `sampleCards` in `assets/js/data/site.js`: `selected` (default) = shown after the real sarees when that exact category is ticked, and always when it has no stock; `empty` = only when there is no stock; `off` = never. Switch to `empty` or `off` before launch.
- **Occasion wear is derived from the sheet data** (fabric, craft and name keywords, e.g. Mull Cotton → Mulmul Cotton, Maheshwari in the name → Maheshwari). The client table says “Banasari”; the site shows *Banarasi*. Sarees that match none of the 15 types (about a quarter) simply do not appear under Occasion Wear.
- **Categories the client listed but with 0 sarees right now** are hidden in the filters until stock arrives: Kolkata Cotton, Mashru Silk.

### Colour mapped by judgement (please confirm) (16)
- “Soft green” → Green
- “Gray” → Grey
- “Off white” → Cream
- “Jambala” → Purple
- “Peacock Shade” → Peacock Green
- “Green Blue” → Teal
- “Peacock blue with blue border” → Teal
- “Peacock blue” → Teal
- “Parrot Green” → Green

### Fabric guessed from SKU (cell empty/unknown) (2)
- FW-CT-BLU-080 “Elegant Fancy Modal Banasari Jari with Jhallar” → Cotton › Cotton
- FW-SIL-YEL-274 “Ikat Pochampalli” → Silk › Other Silk
