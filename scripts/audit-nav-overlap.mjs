#!/usr/bin/env node
/**
 * audit-nav-overlap.mjs — is the first thing on the page hidden behind the fixed header?
 *
 * The header is `position: fixed`. Any page that does not reserve the header's height renders its first content
 * underneath it: text you cannot read and links you cannot click, with no error anywhere. /hire had `py-10` (40px)
 * against a ~72px header.
 *
 * For every route this measures the header's bottom edge and the first rendered block inside <main>, and reports
 * the overlap. It also checks in-page anchors, because `scroll-padding-top` on :root only helps if it matches the
 * header — an anchor jump parks the heading under the bar in exactly the same way.
 *
 * Usage: node scripts/audit-nav-overlap.mjs [base-url]
 */
import { chromium } from 'playwright'

const BASE = (process.argv.slice(2).find((a) => !a.startsWith('-')) || 'https://shiro-portfolio.rasisg.workers.dev').replace(/\/$/, '')
const VIEWPORTS = [
  { label: 'phone', width: 390, height: 844 },
  { label: 'desktop', width: 1440, height: 900 },
]

const routes = await fetch(`${BASE}/sitemap.xml`)
  .then((r) => r.text())
  .then((xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname))
  .then((paths) => ['/', ...new Set(paths)].sort())

const browser = await chromium.launch()
const problems = []

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
  const page = await ctx.newPage()

  for (const route of routes) {
    await page.goto(BASE + route, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(120)

    const result = await page.evaluate(() => {
      const header = document.querySelector('header.site-header')
      const main = document.querySelector('main')
      if (!header || !main) return { skip: true }
      const hb = header.getBoundingClientRect().bottom

      // first block in <main> that actually paints something
      let first = null
      for (const el of main.querySelectorAll('*')) {
        const r = el.getBoundingClientRect()
        if (r.height > 8 && r.width > 40) {
          const text = (el.textContent || '').trim()
          if (text) {
            first = { tag: el.tagName.toLowerCase(), top: Math.round(r.top), text: text.slice(0, 40) }
            break
          }
        }
      }
      return { navBottom: Math.round(hb), first }
    })

    if (result.skip) continue
    if (!result.first) {
      problems.push({ vp: vp.label, route, issue: 'main has no visible content' })
      continue
    }
    const overlap = result.navBottom - result.first.top
    if (overlap > 2) {
      problems.push({
        vp: vp.label,
        route,
        issue: `first content hides under the header by ${overlap}px`,
        detail: `<${result.first.tag}> "${result.first.text}" top=${result.first.top} navBottom=${result.navBottom}`,
      })
    }
  }
  await ctx.close()
}

// ---- in-page anchors: does a jump land the heading under the bar? ----
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const page = await ctx.newPage()
await page.goto(BASE + '/', { waitUntil: 'networkidle' })
const anchors = await page.evaluate(() =>
  [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h && h.length > 1),
)
for (const anchor of [...new Set(anchors)]) {
  const href = BASE + '/' + anchor
  await page.goto(href, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(250)
  const res = await page.evaluate((h) => {
    const id = h.slice(1)
    const target = document.getElementById(id)
    const header = document.querySelector('header.site-header')
    if (!target || !header) return null
    // For <main> the box itself sits at y=0 — you cannot scroll above the top of the document — while its content
    // is offset by the reserved header height. Measure the first thing inside it, which is what a person reads.
    const box = target.tagName === 'MAIN'
      ? ([...target.querySelectorAll('h1,h2,p,article,section,div')].find((el) => {
          const r = el.getBoundingClientRect()
          return r.height > 8 && (el.textContent || '').trim()
        }) || target)
      : target
    const tb = box.getBoundingClientRect().top
    const hb = header.getBoundingClientRect().bottom
    return { top: Math.round(tb), navBottom: Math.round(hb), overlap: Math.round(hb - tb) }
  }, anchor)
  if (res && res.overlap > 2) {
    problems.push({ vp: 'phone', route: `/#${anchor.slice(1)}`, issue: `anchor target sits ${res.overlap}px under the header` })
  }
}
await ctx.close()
await browser.close()

const pad = (s, n) => String(s).padEnd(n)
console.log(`\nnav-overlap audit — ${routes.length} routes × ${VIEWPORTS.length} viewports + ${new Set(anchors).size} anchors\n`)
if (!problems.length) {
  console.log('  ✓ nothing is hidden behind the header')
} else {
  for (const p of problems) {
    console.log(`  ✗ ${pad(p.vp, 8)} ${pad(p.route, 34)} ${p.issue}${p.detail ? `\n      ${p.detail}` : ''}`)
  }
}
console.log(`\n${problems.length} problem(s)`)
process.exitCode = problems.length ? 1 : 0
