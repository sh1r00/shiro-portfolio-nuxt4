#!/usr/bin/env node
/**
 * audit-pwa-retired.mjs — prove the service worker is gone, and that an existing one removes itself.
 *
 * Retiring a worker is not "delete the code": visitors who already installed it keep it until it is replaced. So
 * the check is in four parts:
 *
 *   1. a FRESH visitor registers no worker at all;
 *   2. the kill switch at /sw.js, when a browser does fetch it, clears every cache and unregisters itself;
 *   3. the manifest is valid and every icon it names resolves (the old one advertised two 404s, so the install
 *      prompt could never have appeared anyway);
 *   4. first load no longer pulls a precache — media and script weight only.
 *
 * Usage: node scripts/audit-pwa-retired.mjs [base-url]
 */
import { chromium } from 'playwright'

const BASE = (process.argv.slice(2).find((a) => !a.startsWith('-')) || 'https://shiro-portfolio.rasisg.workers.dev').replace(/\/$/, '')
const browser = await chromium.launch()
let failures = 0
const say = (ok, msg) => {
  console.log(`  ${ok ? '✓' : '✗'} ${msg}`)
  if (!ok) failures += 1
}

// ---------- 1 + 4: a fresh visitor ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const t0 = Date.now()
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  const loadMs = Date.now() - t0

  const reg = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false }
    const r = await navigator.serviceWorker.getRegistration('/')
    return { supported: true, registered: !!r, active: r?.active?.scriptURL || null }
  })
  const weight = await page.evaluate(() => {
    const res = performance.getEntriesByType('resource')
    const sum = (f) => res.filter(f).reduce((a, x) => a + (x.transferSize || 0), 0)
    return {
      requests: res.length,
      totalKB: Math.round(sum(() => true) / 1024),
      scriptKB: Math.round(sum((x) => /\.js(\?|$)/.test(x.name)) / 1024),
    }
  })
  const caches = await page.evaluate(async () => ('caches' in window ? (await caches.keys()).length : 0))
  const manifestLink = await page.evaluate(() => document.querySelector('link[rel="manifest"]')?.getAttribute('href') || null)

  console.log(`\nfresh visitor — ${BASE}`)
  say(reg.supported && !reg.registered, `no service worker registered (${reg.active || 'none'})`)
  say(caches === 0, `CacheStorage entries: ${caches}`)
  say(weight.totalKB < 2500, `first load ${weight.totalKB} KB over ${weight.requests} requests (${loadMs} ms) — scripts ${weight.scriptKB} KB`)
  say(!!manifestLink, `manifest linked: ${manifestLink}`)

  // ---------- 3: the manifest and its icons ----------
  const mf = await page.evaluate(async (href) => {
    const r = await fetch(href)
    if (!r.ok) return { error: `manifest ${r.status}` }
    const json = await r.json()
    const checks = await Promise.all(
      (json.icons || []).map(async (i) => {
        const resp = await fetch(i.src, { method: 'GET' })
        return { src: i.src, status: resp.status, type: resp.headers.get('content-type') }
      }),
    )
    return { name: json.name, display: json.display, icons: checks }
  }, manifestLink)

  if (mf.error) say(false, mf.error)
  else {
    say(mf.icons.length >= 2, `manifest "${mf.name}" · display=${mf.display} · ${mf.icons.length} icons`)
    for (const icon of mf.icons) {
      say(icon.status === 200, `  icon ${icon.src} → ${icon.status} ${icon.type || ''}`)
    }
  }
  await ctx.close()
}

// ---------- 2: an existing registration removes itself ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })

  const installed = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { ok: false, why: 'unsupported' }
    // Seed the cache FIRST: a real returning visitor has the old Workbox caches before the new worker activates.
    // Seeding after activation tests nothing, because the sweep already ran.
    const cache = await caches.open('legacy-workbox-precache')
    await cache.put('/probe-entry', new Response('stale asset'))
    // Then simulate the visitor's existing worker — same URL the old Workbox worker lived at.
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    await navigator.serviceWorker.ready
    return { ok: true, scope: reg.scope }
  })
  say(installed.ok, `registered /sw.js deliberately (scope ${installed.scope || '-'}) and seeded a stale cache`)

  await page.waitForTimeout(1500) // activate → delete caches → unregister
  await page.reload({ waitUntil: 'networkidle' })

  const after = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration('/')
    const keys = 'caches' in window ? await caches.keys() : []
    return { registered: !!reg, active: reg?.active?.scriptURL || null, caches: keys }
  })
  say(!after.registered, `registration gone after the kill switch ran (${after.active || 'none'})`)
  say(after.caches.length === 0, `caches cleared: ${after.caches.length ? after.caches.join(', ') : 'none left'}`)
  await ctx.close()
}

await browser.close()
console.log(`\n${failures === 0 ? 'all checks passed' : `${failures} check(s) failed`}`)
process.exitCode = failures ? 1 : 0
