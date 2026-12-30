// Creates the missing gallery thumbnails for images uploaded before
// lib/upload.ts started generating them (thumbnail_url is null).
//
//   Preview (default, changes nothing):
//     node --env-file=.env.local scripts/backfill-thumbnails.mjs
//   Preview and save the thumbnails locally to look at:
//     node --env-file=.env.local scripts/backfill-thumbnails.mjs --out <folder>
//   Write to the live project (needs SUPABASE_SERVICE_ROLE_KEY):
//     node --env-file=.env.local scripts/backfill-thumbnails.mjs --apply
//
//   --limit N   only process the first N images
//   --width N   thumbnail width in px (default 640)
//
// Sized by width to match lib/upload.ts's THUMBNAIL_WIDTH.
//
// Safe to re-run: only rows still missing a thumbnail are picked up, the
// thumbnail path is derived from the original's, and originals are never
// modified or deleted.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

const BUCKET = 'gallery-images'
const TABLES = ['post_images', 'post_pages']
const WEBP_QUALITY = 85
const CONCURRENCY = 4

const { values: args } = parseArgs({
  options: {
    apply: { type: 'boolean', default: false },
    limit: { type: 'string' },
    width: { type: 'string', default: '640' },
    out: { type: 'string' },
  },
})

function fail(message) {
  console.error(message)
  process.exit(1)
}

function positiveInt(name, value) {
  const n = Number(value)
  if (!Number.isInteger(n) || n < 1) fail(`--${name} must be a positive whole number.`)
  return n
}

const width = positiveInt('width', args.width)
const limit = args.limit === undefined ? Infinity : positiveInt('limit', args.limit)

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = args.apply ? process.env.SUPABASE_SERVICE_ROLE_KEY : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
if (!url) fail('NEXT_PUBLIC_SUPABASE_URL is not set. Run with --env-file=.env.local.')
if (!key) fail(`${args.apply ? 'SUPABASE_SERVICE_ROLE_KEY' : 'NEXT_PUBLIC_SUPABASE_ANON_KEY'} is not set.`)

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const bucket = supabase.storage.from(BUCKET)
const publicPrefix = bucket.getPublicUrl('').data.publicUrl.replace(/\/*$/, '/')
const kb = bytes => `${Math.round(bytes / 1024)} KB`

async function findMissing(table) {
  const { data, error } = await supabase
    .from(table)
    .select('id, image_url')
    .is('thumbnail_url', null)
    .not('image_url', 'is', null)
    .order('id')
  if (error) fail(`Could not read ${table}: ${error.message}`)
  return data.map(row => ({ ...row, table }))
}

async function processRow({ table, id, image_url }) {
  if (!image_url.startsWith(publicPrefix)) return { skipped: 'not in the gallery-images bucket' }
  const path = decodeURIComponent(image_url.slice(publicPrefix.length))

  const { data: blob, error: downloadError } = await bucket.download(path)
  if (downloadError) throw new Error(`download failed: ${downloadError.message}`)
  const original = Buffer.from(await blob.arrayBuffer())

  const meta = await sharp(original).metadata()
  // Same rule as lib/upload.ts: resizing would flatten the animation.
  if (meta.format === 'gif' || (meta.pages ?? 1) > 1) return { skipped: 'animated' }

  const { data: thumb, info } = await sharp(original)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY })
    .toBuffer({ resolveWithObject: true })
  const result = { before: original.length, after: thumb.length, from: `${meta.width}x${meta.height}`, to: `${info.width}x${info.height}` }

  if (args.out) await writeFile(join(args.out, `${table}-${id}.webp`), thumb)
  if (!args.apply) return result

  const thumbPath = `${path.replace(/\.[^./]+$/, '')}-thumb.webp`
  const { error: uploadError } = await bucket.upload(thumbPath, thumb, { contentType: 'image/webp', upsert: true })
  if (uploadError) throw new Error(`upload failed: ${uploadError.message}`)

  // Matching on image_url and the null too, so a post edited while this
  // runs is left alone rather than given another image's thumbnail.
  const { data: updated, error: updateError } = await supabase
    .from(table)
    .update({ thumbnail_url: bucket.getPublicUrl(thumbPath).data.publicUrl })
    .eq('id', id)
    .eq('image_url', image_url)
    .is('thumbnail_url', null)
    .select('id')
  if (updateError) throw new Error(`row update failed (safe to re-run): ${updateError.message}`)
  if (updated.length === 0) return { skipped: 'post changed while running; re-run to check it again' }
  return result
}

if (args.out) await mkdir(args.out, { recursive: true })
const rows = (await Promise.all(TABLES.map(findMissing))).flat().slice(0, limit)
console.log(`${args.apply ? 'APPLYING to' : 'Preview only, nothing will change on'} ${new URL(url).host}: ${rows.length} image(s), ${width}px wide\n`)

const totals = { done: 0, skipped: 0, failed: 0, before: 0, after: 0 }
const queue = [...rows]
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  for (let row = queue.shift(); row; row = queue.shift()) {
    const label = `${row.table} ${row.id}`
    try {
      const r = await processRow(row)
      if (r.skipped) {
        totals.skipped++
        console.log(`skip  ${label}: ${r.skipped}`)
        continue
      }
      totals.done++
      totals.before += r.before
      totals.after += r.after
      console.log(`ok    ${label}: ${r.from} ${kb(r.before)} -> ${r.to} ${kb(r.after)}`)
    } catch (error) {
      totals.failed++
      console.error(`FAIL  ${label}: ${error.message}`)
    }
  }
}))

console.log(`\n${args.apply ? 'Written' : 'Would write'}: ${totals.done}, skipped: ${totals.skipped}, failed: ${totals.failed}`)
console.log(`Total size: ${kb(totals.before)} -> ${kb(totals.after)}`)
if (totals.failed > 0) process.exitCode = 1
