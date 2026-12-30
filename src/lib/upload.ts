import { createClient } from '@/lib/supabase/client'

type Bucket = 'user-icons' | 'gallery-images' | 'sticker-images' | 'day-counter-photos' | 'trpg-images' | 'memo-images'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const MAX_SIZE = 5 * 1024 * 1024

const MAX_DIMENSION = 2560
const WEBP_QUALITY = 0.85
// Purely for gallery-grid thumbnails (see uploadImages' own comment) —
// large enough to look crisp at the grid's own small card size, small
// enough to keep file size (and therefore this feature's whole point)
// low. A width, not a longest-side cap: grid cards are filled edge to
// edge (object-cover), so a tall image capped by height ends up far
// narrower than its card and looks blurry once stretched across it.
// scripts/backfill-thumbnails.mjs uses the same width.
const THUMBNAIL_WIDTH = 640

function withExtension(name: string, ext: string) {
  return name.replace(/\.[^./]+$/, '') + '.' + ext
}

// Downscales oversized images and re-encodes them as WebP client-side
// before they ever hit the network — a typical phone-camera JPEG (4000px+,
// several MB) comes out well under a megabyte with no visible quality loss
// for gallery display. Animated GIFs are left untouched: a canvas only
// captures one frame, which would flatten the animation.
async function optimizeForUpload(file: File): Promise<File> {
  if (file.type === 'image/gif') return file

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const webp = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', WEBP_QUALITY))
    if (webp && webp.type === 'image/webp') {
      return new File([webp], withExtension(file.name, 'webp'), { type: 'image/webp' })
    }

    // Browser can't encode WebP (older Safari) — the resize alone is still
    // worth keeping, shipped as a compressed JPEG instead of the original.
    const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', WEBP_QUALITY))
    if (jpeg) return new File([jpeg], withExtension(file.name, 'jpg'), { type: 'image/jpeg' })

    return file
  } catch {
    // Corrupt/unreadable-by-canvas file — upload the original rather than
    // failing the whole post over an optimization step.
    return file
  }
}

// Same downscale-and-reencode approach as optimizeForUpload above, just to
// a much smaller width — see uploadImages' own comment for why this exists
// as a second, separate file rather than just relying on the already-
// optimized full image. Returns null (not the original file) on any
// failure — a thumbnail is a pure bonus, so uploadImages treats a miss
// here as "fall back to the full image on the grid," never as an upload
// error.
async function makeThumbnail(file: File): Promise<File | null> {
  if (file.type === 'image/gif') return null

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, THUMBNAIL_WIDTH / bitmap.width)
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const webp = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', WEBP_QUALITY))
    if (!webp || webp.type !== 'image/webp') return null
    return new File([webp], withExtension(file.name, 'webp'), { type: 'image/webp' })
  } catch {
    return null
  }
}

export async function uploadImage(file: File, ownerId: string, bucket: Bucket) {
  const supabase = createClient()

  if (!ALLOWED_TYPES.includes(file.type))
    return { url: null, path: null, error: 'Must be JPEG, PNG, GIF, or WebP.' }

  const uploadFile = bucket === 'gallery-images' || bucket === 'sticker-images' || bucket === 'day-counter-photos' || bucket === 'trpg-images' || bucket === 'memo-images' ? await optimizeForUpload(file) : file

  if (uploadFile.size > MAX_SIZE)
    return { url: null, path: null, error: 'File must be under 5 MB.' }

  const ext  = uploadFile.name.split('.').pop()
  const path = `${ownerId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const { error: uploadErr } = await supabase.storage
    .from(bucket).upload(path, uploadFile, { upsert: true })

  if (uploadErr) return { url: null, path: null, error: uploadErr.message }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return { url: data.publicUrl, path, error: null }
}

// Gallery posts' own batch upload path — the only caller of this function
// (new/edit post forms). Unlike the single-file uploadImage above, used
// everywhere else in the app (pair images, TRPG backgrounds, sticker
// uploads, ...), this also generates and uploads a small pre-shrunk
// thumbnail alongside each full image. The gallery grid (gallery-
// grid.tsx) renders 70+ posts' worth of these, and Vercel's own
// per-request Image Optimization was resizing the SAME full-size upload
// down for every distinct viewport width it saw across visitors — burning
// through the free plan's "5,000 transformations/month" quota fast.
// Serving this pre-shrunk file directly (unoptimized, see gallery-
// grid.tsx) instead means Vercel never has to transform it at all.
export async function uploadImages(files: File[], ownerId: string, bucket: Bucket) {
  const results = await Promise.all(files.map(async file => {
    const result = await uploadImage(file, ownerId, bucket)
    if (!result.url || bucket !== 'gallery-images') return { ...result, thumbnailUrl: null as string | null }

    const thumbFile = await makeThumbnail(file)
    if (!thumbFile) return { ...result, thumbnailUrl: null }

    const supabase = createClient()
    const ext = thumbFile.name.split('.').pop()
    const thumbPath = `${ownerId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-thumb.${ext}`
    const { error: thumbErr } = await supabase.storage.from(bucket).upload(thumbPath, thumbFile, { upsert: true })
    if (thumbErr) return { ...result, thumbnailUrl: null }

    const thumbnailUrl = supabase.storage.from(bucket).getPublicUrl(thumbPath).data.publicUrl
    return { ...result, thumbnailUrl }
  }))
  const urls = results.filter(r => r.url).map(r => r.url as string)
  const thumbnailUrls = results.filter(r => r.url).map(r => r.thumbnailUrl)
  const errors = results.filter(r => r.error).map(r => r.error as string)
  return { urls, thumbnailUrls, errors }
}

type HtmlBucket = 'profile-pages'

const MAX_HTML_SIZE = 2 * 1024 * 1024

// Extension check rather than file.type — unlike images/audio, browsers
// don't reliably set a MIME type for a local .html file across OSes.
// contentType is set explicitly on upload so the bucket serves the right
// header regardless of what (if anything) the browser guessed.
export async function uploadHtmlPage(file: File, ownerId: string, bucket: HtmlBucket) {
  const supabase = createClient()

  if (!file.name.toLowerCase().endsWith('.html'))
    return { url: null, error: 'Must be an HTML file.' }
  if (file.size > MAX_HTML_SIZE)
    return { url: null, error: 'File must be under 2 MB.' }

  const path = `${ownerId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.html`

  const { error: uploadErr } = await supabase.storage
    .from(bucket).upload(path, file, { upsert: true, contentType: 'text/html' })

  if (uploadErr) return { url: null, error: uploadErr.message }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return { url: data.publicUrl, error: null }
}

type AudioBucket = 'playlist-audio'

const ALLOWED_AUDIO_TYPES = ['audio/mpeg', 'audio/mp3']
const MAX_AUDIO_SIZE = 25 * 1024 * 1024

export async function uploadAudio(file: File, ownerId: string, bucket: AudioBucket) {
  const supabase = createClient()

  if (!ALLOWED_AUDIO_TYPES.includes(file.type))
    return { path: null, url: null, error: 'Must be an MP3 file.' }
  if (file.size > MAX_AUDIO_SIZE)
    return { path: null, url: null, error: 'File must be under 25 MB.' }

  const ext  = file.name.split('.').pop()
  const path = `${ownerId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const { error: uploadErr } = await supabase.storage
    .from(bucket).upload(path, file, { upsert: true })

  if (uploadErr) return { path: null, url: null, error: uploadErr.message }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return { path, url: data.publicUrl, error: null }
}
