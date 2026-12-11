#!/usr/bin/env node
/**
 * check-images.mjs — every image the site references must exist, with every size variant.
 *
 * This exists because of a real regression: markup was switched to responsive WebP variants and the variant files
 * were not committed, so the live cards requested /img/*-480.webp and got 404s. The build was green, the link gate
 * was green (links, not images), the crawl gate was green. Nothing looked at image references.
 *
 * Why it reads SOURCE and not just the build: the homepage is server-rendered, so there is no .output/public
 * index.html to scan — and the homepage is exactly where the cards (and the 404s) were. A built-HTML-only check
 * reported OK while the regression was live. So:
 *
 *   1. every `/img/<name>` referenced anywhere in app/ or content/ must exist in public/img
 *   2. every source with a variant ladder in app/data/image-variants.json must have all its variants on disk
 *   3. every image referenced by prerendered HTML must exist in the build output (when a build is present)
 *
 * Usage: node scripts/check-images.mjs
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const IMG_DIR = 'public/img'
const MANIFEST = 'app/data/image-variants.json'
const failures = []

function walk(dir, exts, out = []) {
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (['node_modules', '.git', '.output', '.nuxt', 'dist'].includes(entry.name)) continue
      walk(full, exts, out)
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      out.push(full)
    }
  }
  return out
}

// ---------- 1. source references ----------
const sourceFiles = [...walk('app', ['.vue', '.ts', '.json', '.md']), ...walk('content', ['.md', '.json'])]
if (sourceFiles.length === 0) {
  console.error('check-images: no source files found — wrong working directory?')
  process.exit(2)
}

const referenced = new Map() // "/img/x.png" -> first file that mentions it
const refRe = /["'`(](\/img\/[^"'`)\s]+)["'`)]/g
for (const file of sourceFiles) {
  const text = readFileSync(file, 'utf8')
  for (const m of text.matchAll(refRe)) {
    const url = m[1].split('?')[0]
    if (!referenced.has(url)) referenced.set(url, file)
  }
}

if (referenced.size === 0) {
  console.error('check-images: the source references no /img/ paths at all — the scanner is broken, not the site')
  process.exit(2)
}

for (const [url, where] of referenced) {
  const target = join('public', url.replace(/^\//, ''))
  if (!existsSync(target)) failures.push(`${url} is referenced by ${where} but does not exist in public/`)
}

// ---------- 2. the variant ladder ----------
let ladderSources = 0
let ladderVariants = 0
if (existsSync(MANIFEST)) {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
  const entries = manifest.variants || manifest
  for (const [src, variants] of Object.entries(entries)) {
    if (!Array.isArray(variants)) continue
    ladderSources += 1
    ladderVariants += variants.length
    for (const v of variants) {
      const rel = typeof v === 'string' ? v : v.src
      if (!rel) continue
      const target = rel.startsWith('/') ? join('public', rel.replace(/^\//, '')) : join('public/img', rel)
      if (!existsSync(target)) {
        failures.push(`variant ${rel} (for ${src}) is in ${MANIFEST} but missing from ${IMG_DIR}`)
      }
    }
  }
} else {
  failures.push(`${MANIFEST} is missing — responsive variants cannot be verified`)
}

// ---------- 3. prerendered HTML (when a build exists) ----------
let htmlChecked = 0
let htmlRefs = 0
if (existsSync('.output/public')) {
  const htmlFiles = walk('.output/public', ['.html'])
  htmlChecked = htmlFiles.length
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8')
    for (const m of html.matchAll(refRe)) {
      const url = m[1].split('?')[0]
      htmlRefs += 1
      const target = join('.output/public', url.replace(/^\//, ''))
      if (!existsSync(target) || !statSync(target).isFile()) {
        failures.push(`${url} is referenced by built ${file} but is not in the build output`)
      }
    }
  }
}

const unique = [...new Set(failures)]
console.log(
  `check-images: ${sourceFiles.length} source file(s) · ${referenced.size} reference(s) · ` +
  `${ladderSources} source(s) with ${ladderVariants} variant(s)` +
  (htmlChecked ? ` · ${htmlChecked} built HTML file(s), ${htmlRefs} reference(s)` : ' · no build to scan'),
)

if (unique.length) {
  console.error(`\ncheck-images: ${unique.length} problem(s):`)
  for (const f of unique.slice(0, 20)) console.error(`  ✗ ${f}`)
  if (unique.length > 20) console.error(`  … and ${unique.length - 20} more`)
  console.error('\n  Fix: npm run gen:images and commit the variants, or stop referencing a file that is not there.')
  process.exit(1)
}

console.log('check-images: OK — every referenced image and every variant exists')
