#!/usr/bin/env node
/**
 * sweep-origins.mjs — find placeholder origins (localhost, 127.0.0.1, 0.0.0.0) that have leaked into
 * anything a visitor or a crawler reads: sitemaps, canonical links, og:url, hreflang alternates.
 *
 * Why this exists: Shop Tulu's sitemap advertised `https://localhost:3000/...` on all ten of its URLs, and it
 * was found by accident while checking something else. A defect class that can only be discovered by luck is
 * a defect class that will recur, so it gets a check.
 *
 * The cause is worth knowing: a prerendered or statically generated page has no incoming request, so any
 * absolute URL built from "the current request" resolves to a build-time placeholder instead of the real
 * domain.
 */
const SITES = [
  'https://shiro-portfolio.rasisg.workers.dev',
  'https://shop-tulu.pages.dev',
  'https://credit-wizard.pages.dev',
  'https://trading-bot-dxt.pages.dev',
  'https://meti-site.onrender.com',
  'https://skilled-trades-marketplace.vercel.app',
  'https://marketing-gen.pages.dev',
  'https://sh1r00-dice-arena.rasisg.workers.dev',
  'https://yieldgridresearch.com',
]

const BAD = /(?:https?:)?\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?/gi

async function get(url, ms = 25000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: { 'user-agent': 'shiro-origin-sweep/1.0' } })
    return { status: res.status, body: await res.text() }
  } catch (e) {
    return { status: 0, body: '', error: String(e).slice(0, 60) }
  } finally {
    clearTimeout(timer)
  }
}

const rows = []
for (const site of SITES) {
  const home = await get(site + '/')
  const sitemap = await get(site + '/sitemap.xml')

  const hits = []
  const count = (label, text) => {
    const m = text.match(BAD)
    if (m) hits.push(`${label}: ${m.length}× (${m[0]})`)
  }
  count('sitemap', sitemap.body)
  count('canonical', (home.body.match(/<link[^>]+rel="canonical"[^>]*>/gi) || []).join(' '))
  count('og:url', (home.body.match(/<meta[^>]+property="og:url"[^>]*>/gi) || []).join(' '))
  count('hreflang', (home.body.match(/<link[^>]+hreflang="[^"]*"[^>]*>/gi) || []).join(' '))

  // does the sitemap declare URLs at all, and do they point at this site?
  const locs = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  const foreign = locs.filter((u) => !u.startsWith(site.replace(/\/$/, '')) && !u.includes(new URL(site).hostname))

  rows.push({
    site: new URL(site).hostname,
    home: home.status,
    sitemap: sitemap.status,
    urls: locs.length,
    badOrigins: hits.length ? hits.join(' · ') : '—',
    foreignUrls: foreign.length,
    sample: foreign[0] || '',
  })
}

console.log('| Site | Home | Sitemap | URLs | Placeholder origins | URLs off-domain |')
console.log('|---|---|---|---|---|---|')
for (const r of rows) {
  console.log(`| ${r.site} | ${r.home} | ${r.sitemap} | ${r.urls} | ${r.badOrigins} | ${r.foreignUrls}${r.sample ? ` (${r.sample.slice(0, 48)})` : ''} |`)
}

const dirty = rows.filter((r) => r.badOrigins !== '—' || r.foreignUrls > 0)
console.log(`\n${dirty.length} of ${rows.length} sites have a placeholder or off-domain URL.`)
