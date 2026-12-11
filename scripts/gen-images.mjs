#!/usr/bin/env node
/**
 * gen-images.mjs — the thumbnails, at the sizes a phone actually needs.
 *
 * The homepage was shipping 4.95 MB, of which five PNGs were 4.5 MB — one of them 1,282 KB painted into a
 * 284-pixel card. Every source here is 1280x800, so the fix is a width ladder plus WebP, smallest first:
 *
 *   480w   phones at 1x, and the smallest thing any browser can pick
 *   800w   phones at 2x and tablets
 *   1280w  desktop, where the card is at most ~380px but the hero art runs wider
 *
 * The PNG stays on disk as the `<picture>` fallback for anything that cannot decode WebP (Safari < 14), so
 * no browser is left with a broken image and none of them download the PNG unless they must.
 *
 * Idempotent: skips a variant when the file is already newer than its source. Prints how much it saved, in
 * the spirit of every other script here — a number you can check beats a claim you have to trust.
 */
import { readdirSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const DIR = 'public/img'
const MANIFEST = 'app/data/image-variants.json'
const WIDTHS = [480, 800, 1280]
const QUALITY = 78

const sources = readdirSync(DIR)
  .filter((f) => /\.png$/i.test(f) && !/^og-/i.test(f))
  .sort()

const manifest = {}
let before = 0
let after = 0
let written = 0

for (const file of sources) {
  const src = join(DIR, file)
  const meta = await sharp(src).metadata()
  const variants = WIDTHS.filter((w) => w <= meta.width)

  manifest[`/img/${file}`] = variants.map((w) => ({
    w,
    src: `/img/${file.replace(/\.png$/i, `-${w}.webp`)}`,
  }))

  for (const w of variants) {
    const out = join(DIR, file.replace(/\.png$/i, `-${w}.webp`))
    const fresh = existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs
    if (fresh) continue
    await sharp(src)
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: QUALITY, effort: 5 })
      .toFile(out)
    written += 1
  }

  // the page downloads the 800w variant at desktop and the 480w on a phone; report the usual case
  const typical = variants.includes(800) ? 800 : variants[variants.length - 1]
  const typicalOut = join(DIR, file.replace(/\.png$/i, `-${typical}.webp`))
  if (existsSync(typicalOut)) {
    before += statSync(src).size
    after += statSync(typicalOut).size
  }
}

writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

const kb = (n) => Math.round(n / 1024)
console.log(`gen-images: ${sources.length} source(s) · ${written} variant(s) written · manifest ${MANIFEST}`)
console.log(
  `gen-images: typical served weight ${kb(before).toLocaleString()} KB → ${kb(after).toLocaleString()} KB ` +
    `(${Math.round((1 - after / before) * 100)}% smaller)`,
)
