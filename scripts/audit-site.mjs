#!/usr/bin/env node
/**
 * audit-site.mjs — the ruler the audit numbers came from.
 *
 *   PORT=3211 npm run dev
 *   AUDIT_BASE=http://localhost:3211 npm run audit > /tmp/audit.json
 *
 * Drives system Chrome (channel: 'chrome') so no browser download is needed. Two viewports,
 * light then dark, and prints JSON. Every count is printed with its denominator: a check that
 * scanned nothing must not look like a pass.
 */
import { errors } from 'playwright'
import { launch } from './lib/browser.mjs'
const BASE = (process.env.AUDIT_BASE || 'http://localhost:3211').replace(/\/$/, '')
const PAGES = ['/', '/agent-skills']
const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
]

const measure = () => {
  const meta = (n) => document.querySelector(`meta[name="${n}"]`)?.content || null
  const prop = (n) => document.querySelector(`meta[property="${n}"]`)?.content || null

  const out = {}
  out.title = document.title
  out.titleLen = document.title.length
  out.descLen = (meta('description') || '').length
  out.canonical = document.querySelector('link[rel=canonical]')?.href || null
  out.hreflang = document.querySelectorAll('link[rel=alternate][hreflang]').length

  out.og = {
    count: document.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]').length,
    image: prop('og:image'),
    url: prop('og:url'),
    title: prop('og:title'),
  }
  out.jsonld = document.querySelectorAll('script[type="application/ld+json"]').length

  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => +h.tagName[1])
  out.headings = { total: hs.length, h1: hs.filter((l) => l === 1).length, skips: hs.filter((l, i) => i > 0 && l - hs[i - 1] > 1).length }

  const imgs = [...document.images]
  out.images = { total: imgs.length, missingAlt: imgs.filter((i) => !i.hasAttribute('alt')).length }

  const clickable = [...document.querySelectorAll('a,button')]
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim()
  out.interactive = { total: clickable.length, unnamed: clickable.filter((el) => !name(el) && !el.querySelector('img[alt]')).length }

  const rects = clickable
    .map((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, t: name(el).slice(0, 28) } })
    .filter((r) => r.w > 0 && r.h > 0)
  out.tap = {
    measured: rects.length,
    under24: rects.filter((r) => r.w < 24 || r.h < 24).length,
    under44: rects.filter((r) => r.w < 44 || r.h < 44).length,
    worst: rects.sort((a, b) => a.w * a.h - b.w * b.h).slice(0, 4).map((r) => ({ t: r.t, w: Math.round(r.w), h: Math.round(r.h) })),
  }

  const textEls = [...document.querySelectorAll('p,li,dd,dt,span,a,button,h1,h2,h3,pre')]
  const parse = (c) => { const m = c.match(/[\d.]+/g)?.map(Number); return m && m.length >= 3 ? { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 } : null }
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const bgOf = (el) => { let e = el; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.9) return c; e = e.parentElement } return { r: 255, g: 255, b: 255, a: 1 } }

  let checked = 0
  const fails = []
  for (const el of textEls) {
    const t = el.childElementCount === 0 ? el.textContent.trim() : ''
    if (!t || t.length < 2) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue
    const fg = parse(cs.color)
    if (!fg || fg.a < 0.95) continue
    const bg = bgOf(el)
    const L1 = lum(fg); const L2 = lum(bg)
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)
    const size = parseFloat(cs.fontSize); const bold = +cs.fontWeight >= 700
    const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5
    checked++
    if (ratio < need - 0.05) fails.push({ t: t.slice(0, 34), ratio: +ratio.toFixed(2), need, size })
  }
  out.contrast = { checked, failCount: fails.length, sample: fails.slice(0, 6) }

  out.overflow = document.documentElement.scrollWidth > window.innerWidth + 1

  const box = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().height) : null }
  const top = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : null }
  out.layout = {
    docHeight: document.body.scrollHeight,
    agentSkills: box('#agent-skills'),
    works: box('#works'),
    contactTop: top('#contact'),
    contactScreens: top('#contact') ? +(top('#contact') / window.innerHeight).toFixed(1) : null,
  }

  // card widths per tier — the size hierarchy is a claim that needs a number
  const tierWidth = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().width) : null }
  out.tiers = {
    showcaseCard: tierWidth('#agent-skills .tier-lg article'),
    liveCard: tierWidth('#works .tier-md .project-card'),
    templateCard: tierWidth('#works .tier-sm .project-card'),
  }

  // collapsed vs expanded counts per section (T4)
  out.featured = {
    showcaseCollapsed: document.querySelectorAll('#agent-skills .tier-lg article').length,
    liveCollapsed: document.querySelectorAll('#works .tier-md .project-card').length,
    templateCollapsed: document.querySelectorAll('#works .tier-sm .project-card').length,
    viewMoreButtons: document.querySelectorAll('.expandable-toggle').length,
  }

  const fold = window.innerHeight
  out.aboveFold = clickable.filter((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.top < fold && r.width > 0 }).length
  return out
}

const browser = await launch({ channel: 'chrome' })
const results = []
for (const path of PAGES) {
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
    const page = await ctx.newPage()
    const errors = []
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)) })
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 160)))

    await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 60000 })
    await page.waitForTimeout(800)
    const light = await page.evaluate(measure)

    await page.evaluate(() => document.documentElement.classList.add('dark'))
    await page.waitForTimeout(400)
    const dark = await page.evaluate(measure)

    results.push({ path, viewport: vp.name, ...light, dark: { contrast: dark.contrast, overflow: dark.overflow }, consoleErrors: errors })
    await ctx.close()
  }
}
await browser.close()
console.log(JSON.stringify(results, null, 1))
