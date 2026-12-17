# Catalogue report — generated 2026-12-17

Source: `Details_for_website.xlsx` · **346 sarees in the sheet** · **33 shown on the site** · 68 sold (hidden) · 12 shown as “Price on request” (no selling price in the sheet) · 33 with photos

## Counts per category (sarees currently shown)

### Fabric
| Master | Sub-category | Count |
|---|---|---|
| **Cotton** | | **11** |
| | Cotton | 5 |
| | Linen Cotton | 2 |
| | Muga Cotton | 0 |
| | Mull Cotton | 3 |
| | Kolkata Cotton | 0 |
| | Khadi Cotton | 1 |
| | Linen | 0 |
| | Kalyani Cotton | 0 |
| | Tissue Cotton | 0 |
| **Silk** | | **19** |
| | Pure Silk | 2 |
| | Soft Silk | 9 |
| | Tissue Silk | 0 |
| | Kora Silk | 3 |
| | Kosa Silk | 0 |
| | Kota Silk | 0 |
| | Dola Silk | 1 |
| | Mashru Silk | 0 |
| | Mysore Silk | 0 |
| | Gajji Silk | 0 |
| | Pashmina Silk | 0 |
| | Mangalgiri Silk | 0 |
| | Zula Silk | 0 |
| | Viscous Silk | 0 |
| | Khadi Silk | 2 |
| | Other Silk | 2 |
| **Chanderi** | | **0** |
| | Chanderi | 0 |
| | Chanderi Cotton | 0 |
| **Georgette & Chiffon** | | **1** |
| | Georgette | 0 |
| | Chiffon | 0 |
| | Chinon | 1 |
| | Organza | 0 |
| **Satin & Synthetic** | | **1** |
| | Satin | 1 |
| | Polyester | 0 |
| **Silk Blend** | | **1** |
| | Silk Cotton | 1 |

### Occasion collections (a saree can sit in several)
| Collection | Count |
|---|---|
| Everyday Wear | 0 |
| Office Edits | 17 |
| Wedding | 1 |
| Festive | 28 |
| Premium | 5 |
| Party | 12 |
| Heritage Handlooms | 3 |
| Bridal Couture | 3 |

### Occasion wear (Daily / Office / Festive / Wedding / Premium Heritage)
| Group | Type | Count |
|---|---|---|
| **Daily Wear** | | |
| | Mulmul Cotton | 3 |
| | Printed Cotton | 5 |
| | South Cotton | 1 |
| **Office Wear** | | |
| | Linen | 0 |
| | Linen Cotton | 2 |
| | Maheshwari | 0 |
| **Festive Wear** | | |
| | Chanderi | 0 |
| | Silk Blend | 1 |
| | Tissue Sarees | 0 |
| **Wedding Wear** | | |
| | Banarasi | 1 |
| | Paithani | 5 |
| | Kanjivaram | 0 |
| **Premium Heritage** | | |
| | Handloom Sarees | 7 |
| | Pure Silk | 2 |
| | Artisan Collections | 4 |

### Colour
| Colour | Count |
|---|---|
| Red | 1 |
| Maroon | 0 |
| Pink | 0 |
| Peach | 0 |
| Orange | 2 |
| Yellow | 0 |
| Mustard | 0 |
| Green | 1 |
| Bottle Green | 0 |
| Pista Green | 0 |
| Peacock Green | 0 |
| Blue | 1 |
| Navy Blue | 0 |
| Sky Blue | 0 |
| Teal | 0 |
| Purple | 0 |
| Lavender | 0 |
| Black | 27 |
| White | 1 |
| Cream | 0 |
| Beige | 0 |
| Golden | 0 |
| Silver | 0 |
| Brown | 0 |
| Grey | 0 |

### State (“Pride of …”)
| State › craft | Count |
|---|---|
| Maharashtra › Paithani | 1 |
| Uttar Pradesh › Kora Silk | 3 |

## How occasions were assigned

- sheet code: 134 sarees
- sheet numbers: 41 sarees
- SKU prefix: 168 sarees
- derived from fabric: 3 sarees

## Things to check with the client

- **All 15 sarees that have photos / are marked “Shared for website” have no selling price** (FW-PSSIL-RED-184, FW-SIL-ORN-192, FW-SIL-GRN-193, FW-KOSIL-ORN-197, FW-KOSIL-BLU-198, FW-KOSIL-RED-200, FW-CT-BLK-228, FW-MULLCT-BLK-242, FW-CHIN-BLK-259). They will show “Price on request” until a price is entered.
- **Occasion balance:** 10 of 33 sarees fall in *Festive* because most SKUs carry the FW code. Only rows with a code/number of their own can move to other collections — update the *Category* column in the sheet to rebalance.
- **Update sheets:** 2 file(s) in tools/source/updates — 13 sarees updated, 8 added; 17 priced at cost × 1.575. Their “Price” column is the cost price and is not shown.
- **Photos only:** 245 sarees have no photo yet and are hidden from the site (run with `--show-without-photos` to show them).
- **Prices:** 203 rows have no “Selling Price” — shown as *Price on request* with an enquire button (run with `--hide-unpriced` to hide them instead).
- **Selling-price column is headed “200%” but is about 1.57× the cost price** (e.g. ₹1999 → ₹3144). The site uses the Selling Price column as written; the cost price is never published.
- **“Speciality” column looks filled-down:** 20 rows say *Kanjivaram* on cotton/Paithani sarees. Those were ignored for the weave label (not used as a filter).
- **Photos:** only sarees marked *Pictures = Done* have photos; name each file after the SKU (e.g. `assets/img/products/FW-KOSIL-ORN-197.jpg`). Until then a branded placeholder shows.
- **Descriptions:** only rows with text in *Saree Description* use it; all others get a short factual line built from fabric, colour and craft.
- **Stock:** each SKU is treated as a single piece (stock 1 → “Only 1 left”). Change `stock` if a SKU has more.
- **Spelling fixed in labels:** “Bridle Couture” → *Bridal Couture*; fabric spellings merged (Mul/Mull, Muga/Moga, Cotton Linen/Linen Cotton, Viscous/Viscose, Polyster).
- **Generic “Silk”** fabric is shown as *Other Silk* (not “Pure Silk”) so no purity is claimed without proof.
- **Sample cards:** 75 placeholder cards (one per category) are in `window.SAMPLE_CARDS`. Setting `sampleCards` in `assets/js/data/site.js`: `selected` (default) = shown after the real sarees when that exact category is ticked, and always when it has no stock; `empty` = only when there is no stock; `off` = never. Switch to `empty` or `off` before launch.
- **Occasion wear is derived from the sheet data** (fabric, craft and name keywords, e.g. Mull Cotton → Mulmul Cotton, Maheshwari in the name → Maheshwari). The client table says “Banasari”; the site shows *Banarasi*. Sarees that match none of the 15 types (about a quarter) simply do not appear under Occasion Wear.
- **Categories the client listed but with 0 sarees right now** are hidden in the filters until stock arrives: Muga Cotton, Kolkata Cotton, Linen, Kalyani Cotton, Tissue Cotton, Tissue Silk, Kosa Silk, Kota Silk, Mashru Silk, Mysore Silk, Gajji Silk, Pashmina Silk, Mangalgiri Silk, Zula Silk, Viscous Silk, Chanderi, Chanderi Cotton, Georgette, Chiffon, Organza, Polyester.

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

### Fabric guessed from SKU (cell empty/unknown) (5)
- FW-CT-BLU-080 “Elegant Fancy Modal Banasari Jari with Jhallar” → Cotton › Cotton
- FW-SIL-YEL-274 “Ikat Pochampalli” → Silk › Other Silk
- FW-CT-RED-307 “Kanchi cotton Checked” → Cotton › Cotton
- FW-KATSIL-BLK-334 “Semi Katan Silk Saree” → Silk › Other Silk
- FW-DYBLSIL-BLK-347 “Banarasi Warm Dybal Silk Saree” → Silk › Other Silk

### State category not recognised (1)
- FW-KS-BLK-092: Pride of Gujarat Patola Weaving
