#!/usr/bin/env node
/**
 * check-screenshots.mjs — how far behind are the committed project screenshots?
 *
 * Runs at every deploy (see the deploy script). For each live project it captures the site as it is
 * now, then compares that against the committed image using an 8x8 average hash — both images are
 * decoded in the browser, so there is no image dependency to install.
 *
 * It MEASURES and reports; it does not fail the deploy. A payment provider redesigning their login
 * page should not block your release — but you should be told, at the moment it happens, that a
 * screenshot on your portfolio no longer resembles the product it advertises.
 *
 * Bit distance guide: 0-4 identical or near-identical · 5-14 drifted · 15+ different page.
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

const ROOT = process.cwd()
const VIEWPORT = { width: 1280, height: 800 }

const snapshot = JSON.parse(readFileSync(resolve(ROOT, 'app/data/portfolio.snapshot.json'), 'utf8'))
const live = snapshot.items.filter((i) => i.kind === 'live')

const browser = await chromium.launch({ channel: 'chrome' })
// Animations wreck an average hash: the same page 10 minutes apart can read as 28 bits different.
// Reduced motion plus an animation kill-switch makes the comparison about layout and content.
const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce' })
const page = await context.newPage()

/** Hash both images inside the page: no PNG decoder needed. */
async function compare(localDataUrl, remoteDataUrl) {
  return page.evaluate(async ([a, b]) => {
    const load = (src) => new Promise((res, rej) => {
      const img = new Image()
      img.onload = () => res(img)
      img.onerror = () => rej(new Error('load failed'))
      img.src = src
    })
    const hash = (img) => {
      const c = document.createElement('canvas')
      c.width = 8
      c.height = 8
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0, 8, 8)
      const d = ctx.getImageData(0, 0, 8, 8).data
      const gray = []
      for (let i = 0; i < d.length; i += 4) gray.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])
      const mean = gray.reduce((s, v) => s + v, 0) / gray.length
      return gray.map((v) => (v > mean ? 1 : 0))
    }
    const [imgA, imgB] = await Promise.all([load(a), load(b)])
    const hA = hash(imgA)
    const hB = hash(imgB)
    let diff = 0
    for (let i = 0; i < 64; i++) if (hA[i] !== hB[i]) diff++
    return diff
  }, [localDataUrl, remoteDataUrl])
}

const toDataUrl = (buffer, mime = 'image/png') => `data:${mime};base64,${buffer.toString('base64')}`

const rows = []
for (const project of live) {
  const thumb = project.thumbnail
  if (!thumb || !thumb.endsWith('.png')) {
    rows.push({ title: project.title, verdict: 'no screenshot', distance: null })
    continue
  }
  const file = resolve(ROOT, 'public', thumb.replace(/^\//, ''))
  if (!existsSync(file)) {
    rows.push({ title: project.title, verdict: 'file missing', distance: null })
    continue
  }

  let distance = null
  try {
    // Two captures, keep the closest match. Noise (a lazy image mid-load, a slow first paint under
    // build load) can only ever ADD distance, so the minimum is the honest reading.
    const localDataUrl = toDataUrl(readFileSync(file))
    for (let attempt = 0; attempt < 2; attempt++) {
      const other = await context.newPage()
      await other.goto(project.url, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
      await other.addStyleTag({
        content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}',
      })
      await other.waitForTimeout(1200)
      const liveShot = await other.screenshot({ fullPage: false })
      await other.close()
      const d = await compare(localDataUrl, toDataUrl(liveShot))
      distance = distance === null ? d : Math.min(distance, d)
    }
  } catch (e) {
    rows.push({ title: project.title, verdict: `unreachable (${e.name})`, distance: null })
    continue
  }

  const verdict = distance <= 4 ? 'current' : distance <= 14 ? 'drifted' : 'out of date'
  rows.push({ title: project.title, verdict, distance })
}

await browser.close()

const needsAttention = rows.filter((r) => r.distance !== null && r.distance > 4)
console.log('\nscreenshot freshness (8x8 average hash vs the live site)')
for (const r of rows) {
  const bits = r.distance === null ? '  —' : String(r.distance).padStart(2)
  console.log(`  ${bits}/64  ${r.verdict.padEnd(20)} ${r.title}`)
}
if (needsAttention.length) {
  console.log(`\n${needsAttention.length} screenshot(s) no longer match the live site. Recapture before publishing anything that points at them:`)
  console.log('  node scripts/og-home.mjs   (site card) — project screenshots are replaced manually in public/img/')
} else {
  console.log('\nall screenshots still match their live sites')
}

// Measurement, not a gate: a third party's redesign must not block a release.
process.exit(0)
