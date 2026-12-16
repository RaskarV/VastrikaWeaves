/**
 * Upload saree photo folders to Supabase Storage and link them to the catalogue.
 *
 * Folder layout (folder name = saree number, e.g. 192 = SKU FW-SIL-ORN-192; a full SKU name also works):
 *   saree-images/
 *     192/   1.jpg  2.jpg  3.jpg
 *     197/   front.jpg  pallu.jpg
 *
 * Usage (PowerShell):   $env:SUPABASE_SERVICE_KEY="your-service-role-key"; node upload-images.mjs
 * Usage (bash):         SUPABASE_SERVICE_KEY=... node upload-images.mjs
 *   node upload-images.mjs path/to/other-folder     use another folder
 *   node upload-images.mjs --dry-run                list what would happen, change nothing
 *
 * What it does (safe to re-run - it SYNCS each saree you include):
 *   Photo order: put an order.txt in the folder (one file name per line; first = main photo).
 *   1. uploads every image to bucket "sarees" at  <SKU>/<file>  (same name = overwritten)
 *   2. deletes files in that saree's bucket folder that are no longer in your local folder
 *   3. writes tools/source/saree-images.json      { SKU: [public URLs in order] }
 *   4. updates assets/js/data/products.js so each saree gets  images: [...]  (first photo = main image)
 *      (tools/build_catalog.py also reads the json, so regenerating the catalogue keeps the photos)
 * Sarees whose folders you don't include are left untouched.
 */
import { createClient } from '@supabase/supabase-js'
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import path from 'node:path'

const SUPABASE_URL = 'https://qrluyaittantksuostiz.supabase.co'
const BUCKET = 'sarees'
const PRODUCTS_JS = 'assets/js/data/products.js'
const MANIFEST = 'tools/source/saree-images.json'

const args = process.argv.slice(2)
const DRY = args.includes('--dry-run')
const ROOT = args.find(a => !a.startsWith('--')) || 'saree-images'

const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }
// Photo order inside a saree folder:
//  - if any file name starts with a number (1.jpg, 2-pallu.jpg ...), plain number order is used: YOU control it.
//  - otherwise a file with "front" or "main" in its name goes first, and "back", "side", "detail", "closeup"
//    go last; everything else stays alphabetical in between.
const rank = n => /front|main|cover/i.test(n) ? 0 : /back|rear|side|detail|close|zoom|pallu|border/i.test(n) ? 2 : 1
const orderPhotos = names => names.some(n => /^\d/.test(n))
  ? [...names].sort(natural)
  : [...names].sort((a, b) => rank(a) - rank(b) || natural(a, b))
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
// order.txt in a saree folder (one file name per line) sets the exact photo order: front view, back view, details.
// Photos not listed there follow, in the automatic order above.
const orderFrom = (dir, names) => {
  const f = path.join(dir, 'order.txt')
  if (!existsSync(f)) return orderPhotos(names)
  const listed = readFileSync(f, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(s => names.includes(s))
  return [...new Set(listed), ...orderPhotos(names.filter(n => !listed.includes(n)))]
}
const safe = s => s.trim().replace(/\s+/g, '-').replace(/[^A-Za-z0-9._-]/g, '')

if (!existsSync(ROOT) || !statSync(ROOT).isDirectory()) {
  console.error(`Folder "${ROOT}" not found. Put the unzipped saree folders inside it, or pass the path as an argument.`)
  process.exit(1)
}
const key = process.env.SUPABASE_SERVICE_KEY
if (!DRY && !key) {
  console.error('Set SUPABASE_SERVICE_KEY first (Supabase dashboard > Project Settings > API > service_role).')
  process.exit(1)
}
const sb = createClient(SUPABASE_URL, key || 'dry-run')

const productsSrc = readFileSync(PRODUCTS_JS, 'utf8')
const knownSkus = new Set([...productsSrc.matchAll(/"sku":"([^"]+)"/g)].map(m => m[1]))
const skuByNumber = new Map()
for (const sku of knownSkus) { const m = sku.match(/-(\d+)$/); if (m) skuByNumber.set(String(Number(m[1])), sku) }
const resolveCode = folder => {
  const f = safe(folder)
  if (knownSkus.has(f)) return f
  if (/^\d+$/.test(f) && skuByNumber.has(String(Number(f)))) return skuByNumber.get(String(Number(f)))
  return f
}

if (!DRY) {
  const { data: buckets, error } = await sb.storage.listBuckets()
  if (error) { console.error('Cannot reach Supabase:', error.message); process.exit(1) }
  const b = buckets.find(x => x.name === BUCKET)
  if (!b) { console.error(`Bucket "${BUCKET}" does not exist. Create it (Storage > New bucket, tick Public).`); process.exit(1) }
  if (!b.public) console.warn(`WARNING: bucket "${BUCKET}" is private, so the image URLs will not load on the website. Edit the bucket and make it Public.`)
}

// Find saree folders at any depth: a folder that directly holds images is a saree folder (so an extra
// wrapper folder from the zip, e.g. saree-images/vastrika/192/, is fine).
const isImage = f => TYPES[path.extname(f).toLowerCase()] && !f.startsWith('.') && !f.startsWith('._')
const folders = []   // paths relative to ROOT
const walk = rel => {
  const dir = path.join(ROOT, rel)
  const entries = readdirSync(dir, { withFileTypes: true })
  const subs = entries.filter(d => d.isDirectory() && !d.name.startsWith('.') && d.name !== '__MACOSX')
  if (rel && entries.some(e => e.isFile() && isImage(e.name))) folders.push(rel)
  else if (rel && !subs.length) folders.push(rel)      // empty folder: reported below
  for (const d of subs) walk(path.join(rel, d.name))
}
walk('')
folders.sort(natural)

const manifest = {}
const unknown = [], empty = [], failed = []
let uploaded = 0, removed = 0

for (const folder of folders) {
  const code = resolveCode(path.basename(folder))
  const files = orderFrom(path.join(ROOT, folder), readdirSync(path.join(ROOT, folder)).filter(isImage))
  if (!files.length) { empty.push(folder); continue }
  if (!knownSkus.has(code)) { unknown.push(folder); continue }   // never create stray folders in the bucket

  const urls = [], keep = new Set()
  for (const f of files) {
    const ext = path.extname(f).toLowerCase()
    const name = `${safe(path.basename(f, path.extname(f)))}${ext}`
    const objectPath = `${code}/${name}`
    if (!DRY) {
      const { error } = await sb.storage.from(BUCKET).upload(
        objectPath, readFileSync(path.join(ROOT, folder, f)),
        { contentType: TYPES[ext], upsert: true, cacheControl: '3600' })
      if (error) { failed.push(`${objectPath}: ${error.message}`); continue }
    }
    keep.add(name); uploaded++
    urls.push(`${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${objectPath}`)
  }

  // sync: remove files from this saree's bucket folder that are no longer in the local folder
  let gone = 0
  if (!DRY && !failed.length) {
    const { data: existing } = await sb.storage.from(BUCKET).list(code, { limit: 1000 })
    const stale = (existing || []).filter(o => o.id && !keep.has(o.name)).map(o => `${code}/${o.name}`)
    if (stale.length) { await sb.storage.from(BUCKET).remove(stale); gone = stale.length; removed += gone }
  }
  if (urls.length) manifest[code] = urls
  console.log(`${DRY ? '[dry] ' : ''}${folder} -> ${code}: ${urls.length}/${files.length} images${gone ? `, ${gone} old removed` : ''}`)
}

let merged = {}
try { merged = JSON.parse(readFileSync(MANIFEST, 'utf8')) } catch { /* first run */ }
Object.assign(merged, manifest)

let linked = 0
const out = productsSrc.split('\n').map(line => {
  const m = line.match(/^(\{"id":.*\})(,?)\s*$/)
  if (!m) return line
  let p
  try { p = JSON.parse(m[1]) } catch { return line }
  if (!p.sku || !manifest[p.sku]) return line
  p.images = merged[p.sku]; p.image = merged[p.sku][0]; p.photo = true
  linked++
  return JSON.stringify(p) + m[2]
})

if (!DRY) {
  writeFileSync(MANIFEST, JSON.stringify(merged, null, 2) + '\n')
  writeFileSync(PRODUCTS_JS, out.join('\n'))
}

// Also put the photos on the saree's row in the Supabase "catalog" table (the website reads from there).
// Sarees not in the table yet get their photos when you run  node tools/sync-products.mjs
let dbLinked = 0
if (!DRY) {
  for (const [sku, urls] of Object.entries(manifest)) {
    const { data, error } = await sb.from('catalog').update({ images: urls, image: urls[0], photo: true }).eq('sku', sku).select('id')
    if (error) { console.warn(`Could not update the database for ${sku}: ${error.message}`); continue }
    dbLinked += data.length
  }
}
console.log(`\n${DRY ? 'DRY RUN - nothing was changed. ' : ''}${uploaded} images, ${Object.keys(manifest).length} sarees, ${linked} linked in products.js, ${dbLinked} updated in the database${removed ? `, ${removed} old files removed` : ''}`)
if (unknown.length) console.warn(`\nFolders that match no saree (check the number, nothing uploaded): ${unknown.join(', ')}`)
if (empty.length) console.warn(`Folders with no images: ${empty.join(', ')}`)
if (failed.length) console.error(`\nFAILED uploads:\n  ${failed.join('\n  ')}`)
