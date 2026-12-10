#!/usr/bin/env node
/**
 * measure-site.mjs — the case-study probe pass, in one command.
 *
 *   node measure-site.mjs https://example.com [/sitemap.xml /robots.txt ...]
 *
 * Prints JSON: five server timings (median + range), response headers, sitemap/robots status, and a real
 * browser pass (requests, KB split, DOMContentLoaded, load, CLS, images, missing alt, title, h1).
 *
 * Why both halves: `curl` sees the server, the reader sees the browser. Every interesting finding in the
 * studies this was written for came from the second half — 1,338 KB of 1,630 KB being images, a CLS of
 * 0.0885 from one unsized 6,000 px hero, and 414 KB that still took 2.85 s to become interactive.
 *
 * Playwright is optional: without it the script still returns the server pass and says the browser pass
 * was skipped. Use `channel: 'chrome'` (system Chrome) — a missing bundled Chromium is not a reason to
 * download 150 MB mid-task.
 */
import { execFileSync } from 'node:child_process'

const url = process.argv[2]
if (!url) {
  console.error('usage: node measure-site.mjs <url> [extra-path ...]')
  process.exit(1)
}
const extraPaths = process.argv.slice(3)
const origin = new URL(url).origin

// Native curl.exe on Windows does not understand `/dev/null`, so every request that discarded the body
// failed silently and the server pass came back empty (runs: 0) while the browser pass still worked —
// a measurement tool reporting "no server" for a server that was fine. Use the platform's null device.
const NULL = process.platform === 'win32' ? 'NUL' : '/dev/null'

const sh = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}

// ---------------------------------------------------------------- server pass
const timings = []
for (let i = 0; i < 5; i++) {
  const out = sh('curl', ['-s', '-o', NULL, '--max-time', '25',
    '-w', '%{http_code} %{time_starttransfer} %{size_download}', url])
  if (!out) break
  const [code, ttfb, size] = out.trim().split(/\s+/)
  timings.push({ code: Number(code), ttfb: Number(ttfb), bytes: Number(size) })
}

const ttfbs = timings.map((t) => t.ttfb).sort((a, b) => a - b)
const median = ttfbs.length ? ttfbs[Math.floor(ttfbs.length / 2)] : null

const headerBlob = sh('curl', ['-sI', '--max-time', '25', url]) || ''
const headers = {}
for (const line of headerBlob.split(/\r?\n/)) {
  const m = /^([a-z0-9-]+):\s*(.*)$/i.exec(line)
  if (!m) continue
  const key = m[1].toLowerCase()
  // duplicated headers are a finding, not a detail: keep the count
  headers[key] = headers[key] ? `${headers[key]} | ${m[2].trim()}` : m[2].trim()
}
const duplicateHeaders = Object.entries(headers)
  .filter(([, v]) => v.includes(' | '))
  .map(([k]) => k)

const crawl = {}
for (const path of ['/robots.txt', '/sitemap.xml', ...extraPaths]) {
  const code = sh('curl', ['-s', '-o', NULL, '--max-time', '25', '-w', '%{http_code}', `${origin}${path}`])
  crawl[path] = code ? Number(code.trim()) : null
}
const sitemapBody = sh('curl', ['-s', '--max-time', '25', `${origin}/sitemap.xml`]) || ''
const sitemapUrls = (sitemapBody.match(/<loc>/g) || []).length

// --------------------------------------------------------------- browser pass
//
// Two runs, because one is a sample and not a fact. On 2026-12-08 the same site measured 65 requests /
// CLS 0.0284 on one run and 59 / 0.0016 on the next — same site, same hour. Publishing the lucky run is
// how a case study ends up wrong without anyone lying.
//
// Which value survives depends on what the metric means:
//   - layout shift and transfer size: take the WORST of the two. A published claim should never be the
//     best case.
//   - timing (DOMContentLoaded, load): take the median of the runs, because timing noise is symmetric.
let browser = null
let browserSkipped = null
let browserMetrics = {}
// The portfolio's collector drops any beacon whose user-agent carries `hermes-verify` — that marker exists
// because the deploy guard has to load real pages, and otherwise every run would count as a visit. A
// measurement pass needs the same treatment: on 2026-12-10 a single `npm run measure` wrote 14 probe rows
// into the live dashboard, which then had to be exported and deleted for the third time in one night.
// Derived from the real browser rather than hardcoded, so it stays accurate when Chrome moves on.
let probeUa = null

const medianOf = (xs) => {
  const s = [...xs].filter((x) => typeof x === 'number').sort((a, b) => a - b)
  if (!s.length) return null
  const mid = Math.floor(s.length / 2)
  // even count: average the middle pair. Taking s[mid] would quietly report the higher of two runs.
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}

async function collectPass(browserRef, url, waitMs) {
  const ctx = await browserRef.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
    ...(probeUa ? { userAgent: probeUa } : {}),
  })
  const page = await ctx.newPage()
  const t0 = Date.now()
  await page.goto(url, { waitUntil: 'load', timeout: 45_000 })
  const loadMs = Date.now() - t0
  await page.waitForTimeout(waitMs)

  const metrics = await page.evaluate(() => {
    const res = performance.getEntriesByType('resource')
    const kb = (f) => Math.round(res.filter(f).reduce((a, r) => a + (r.transferSize || 0), 0) / 1024)
    const isJs = (r) => r.initiatorType === 'script' || /\.m?js($|\?)/.test(r.name)
    const isCss = (r) => r.initiatorType === 'css' || /\.css($|\?)/.test(r.name)
    const isImg = (r) => r.initiatorType === 'img' || /\.(png|jpe?g|webp|avif|svg|gif)($|\?)/.test(r.name)
    const nav = performance.getEntriesByType('navigation')[0]
    return {
      requests: res.length,
      totalKB: kb(() => true),
      jsKB: kb(isJs),
      cssKB: kb(isCss),
      imgKB: kb(isImg),
      otherKB: kb((r) => !isJs(r) && !isCss(r) && !isImg(r)),
      domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadEventMs: nav ? Math.round(nav.loadEventEnd) : null,
      images: document.querySelectorAll('img').length,
      imagesMissingAlt: [...document.querySelectorAll('img')].filter((i) => !i.getAttribute('alt')).length,
      imagesWithoutDimensions: [...document.querySelectorAll('img')]
        .filter((i) => !i.getAttribute('width') || !i.getAttribute('height')).length,
      oversizedImages: [...document.querySelectorAll('img')]
        .filter((i) => i.naturalWidth > 2400).map((i) => (i.currentSrc || i.src).split('/').pop()),
      title: document.title,
      h1: document.querySelector('h1')?.textContent?.trim().slice(0, 90) || null,
      bodyTextChars: document.body.innerText.trim().length,
      navLinks: [...new Set([...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')))].slice(0, 20),
    }
  })

  metrics.cls = await page.evaluate(() => new Promise((resolve) => {
    let total = 0
    try {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) total += e.value
      }).observe({ type: 'layout-shift', buffered: true })
    } catch { resolve(null); return }
    setTimeout(() => resolve(Number(total.toFixed(4))), 600)
  }))

  metrics.wallClockLoadMs = loadMs
  await ctx.close().catch(() => {})
  return metrics
}

try {
  const { chromium } = await import('playwright')
  browser = await chromium.launch({ channel: 'chrome' })

  // Read the browser's own UA once, then append the marker: a realistic UA keeps the sites behaving
  // normally, and the marker keeps the probe out of the analytics.
  const uaProbe = await browser.newContext()
  const realUa = await uaProbe.newPage().then(async (p) => {
    await p.goto('about:blank')
    return p.evaluate(() => navigator.userAgent)
  }).catch(() => 'Mozilla/5.0')
  await uaProbe.close()
  probeUa = `${realUa} hermes-verify`

  const runs = []
  runs.push(await collectPass(browser, url, 2500))
  runs.push(await collectPass(browser, url, 2500)) // second run, fresh context: cache state differs

  const worst = (key) => (runs.map((r) => r[key]).filter((v) => typeof v === 'number').length
    ? Math.max(...runs.map((r) => r[key]).filter((v) => typeof v === 'number'))
    : null)

  // identity/content fields come from the first run — they do not vary between runs
  browserMetrics = { ...runs[0] }
  browserMetrics.runs = runs.length
  browserMetrics.cls = worst('cls')
  browserMetrics.clsBest = Math.min(...runs.map((r) => r.cls ?? Infinity))

  // Worst-of is right for layout shift, where the spread is small and the signal is real. It is WRONG for
  // transfer size: on 2026-12-08 dice-arena measured 12,547 KB on one run and 258 KB on the next — a single
  // anomalous fetch would have inflated the published weight forty-eight-fold. When the two runs disagree by
  // more than 1.5x, report the lower figure and flag the instability instead of publishing an artefact.
  const spread = (key) => {
    const v = runs.map((r) => r[key]).filter((x) => typeof x === 'number')
    if (v.length < 2) return null
    const lo = Math.min(...v), hi = Math.max(...v)
    return { lo, hi, ratio: lo > 0 ? hi / lo : Infinity }
  }
  const weightSpread = spread('totalKB')
  const reqSpread = spread('requests')
  const unstable = weightSpread && weightSpread.ratio > 1.5

  browserMetrics.totalKB = unstable ? weightSpread.lo : worst('totalKB')
  browserMetrics.requests = reqSpread && reqSpread.ratio > 1.5 ? reqSpread.lo : worst('requests')
  browserMetrics.weightUnstable = Boolean(unstable)
  if (unstable) {
    browserMetrics.totalKBRange = [weightSpread.lo, weightSpread.hi]
  }
  browserMetrics.jsKB = worst('jsKB')
  browserMetrics.imgKB = worst('imgKB')
  browserMetrics.domContentLoadedMs = medianOf(runs.map((r) => r.domContentLoadedMs))
  browserMetrics.loadEventMs = medianOf(runs.map((r) => r.loadEventMs))
  browserMetrics.perRun = runs.map((r) => ({ cls: r.cls, requests: r.requests, totalKB: r.totalKB, dclMs: r.domContentLoadedMs }))
  // a wide spread here is a finding, not noise: it means the page is intermittently slow for real users
  const dcls = runs.map((r) => r.domContentLoadedMs).filter((v) => typeof v === 'number')
  if (dcls.length > 1) {
    browserMetrics.dclMin = Math.min(...dcls)
    browserMetrics.dclMax = Math.max(...dcls)
    browserMetrics.dclSpreadMs = browserMetrics.dclMax - browserMetrics.dclMin
  }

  // LCP is deliberately not reported: the buffered entry is often absent, and a substitute number from a
  // different tool would not be the same measurement.
} catch (error) {
  browserSkipped = /Cannot find (module|package) 'playwright'/.test(String(error))
    ? 'playwright not installed — server pass only'
    : `browser pass failed: ${String(error).split('\n')[0].slice(0, 120)}`
} finally {
  if (browser) await browser.close().catch(() => {})
}

// ------------------------------------------------------------------- verdict
const gapMs = browserMetrics.domContentLoadedMs && median
  ? Math.round(browserMetrics.domContentLoadedMs - median * 1000)
  : null

console.log(JSON.stringify({
  url,
  measuredAt: new Date().toISOString().slice(0, 10),
  server: {
    runs: timings.length,
    statuses: timings.map((t) => t.code),
    ttfbRange: ttfbs.length ? [ttfbs[0], ttfbs[ttfbs.length - 1]] : null,
    ttfbMedian: median,
    htmlBytes: timings[0]?.bytes ?? null,
    duplicateHeaders,
  },
  headers,
  crawl: { ...crawl, sitemapUrls },
  browser: browserSkipped ? { skipped: browserSkipped } : browserMetrics,
  reading: {
    // the two numbers that shape the chapter
    weightVsSpeed: gapMs !== null
      ? `DOMContentLoaded ${browserMetrics.domContentLoadedMs} ms vs TTFB ${median} s → ~${Math.round(gapMs / 1000)} s of work after the first byte`
      : 'incomplete',
    imageShare: browserMetrics.totalKB
      ? `${browserMetrics.imgKB} KB of ${browserMetrics.totalKB} KB (${Math.round((browserMetrics.imgKB / browserMetrics.totalKB) * 100)}%) is images`
      : 'incomplete',
  },
}, null, 2))
