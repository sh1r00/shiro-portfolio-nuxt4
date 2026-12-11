#!/usr/bin/env node
/**
 * gen-icons.mjs — render the PWA icons from the brand mark.
 *
 * The manifest has always advertised icons/icon-192.png and icons/icon-512.png. Neither file existed, and both
 * returned 404 — which is why Chrome never offered the install prompt even when the service worker was present.
 * Installability requires a 192 and a 512 that actually resolve.
 *
 * Rendered from public/mark.svg on the manifest's theme colour, with a padded variant for maskable use (Android
 * crops maskable icons to its own shape, so the mark needs a safe zone).
 *
 * Usage: node scripts/gen-icons.mjs
 */
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import sharp from 'sharp'

const MARK = 'public/mark.svg'
const OUT = 'public/icons'
const BG = '#6C5CE7' // matches theme_color in the manifest

if (!existsSync(MARK)) {
  console.log(`gen-icons: ${MARK} not found — nothing to render`)
  process.exit(0)
}
mkdirSync(OUT, { recursive: true })

const svg = readFileSync(MARK)
// The mark is a circle cropped at its own viewBox edge, so a full-bleed render butts against all four sides and
// reads as clipped. A little padding lets it float on the brand colour; maskable needs more, because Android
// crops the icon to its own shape and anything inside ~20% of the edge can be cut.
const sizes = [
  { file: 'icon-192.png', size: 192, pad: 0.1 },
  { file: 'icon-512.png', size: 512, pad: 0.1 },
  { file: 'icon-maskable-512.png', size: 512, pad: 0.22 },
]

for (const { file, size, pad } of sizes) {
  const inner = Math.round(size * (1 - pad * 2))
  const mark = await sharp(svg, { density: 600 }).resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
  await sharp({ create: { width: size, height: size, channels: 4, background: BG } })
    .composite([{ input: mark, gravity: 'centre' }])
    .png({ compressionLevel: 9 })
    .toFile(`${OUT}/${file}`)
  console.log(`  ${OUT}/${file} — ${size}×${size}, ${Math.round(inner / size * 100)}% mark, ${Math.round(pad * 100)}% padding`)
}
