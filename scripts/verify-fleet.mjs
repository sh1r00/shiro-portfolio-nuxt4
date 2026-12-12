#!/usr/bin/env node
/**
 * verify-fleet.mjs — assert every live sibling site is the site we think it is.
 *
 * Why this exists: on 2026-12-09 three deploys reported "Deployment complete" and published to Preview
 * instead of Production, so the public sites kept serving month-old builds; one project's `dist/` turned out
 * to be a shim with no real files, so its HTML 404'd its own assets; and two sites shipped the analytics
 * beacon and never executed it. None of those failures produced an error anywhere. All of them are visible
 * from the outside, which is where this checks.
 *
 * Checks per site:
 *   1. responds 200
 *   2. /sitemap.xml responds and declares no placeholder origin (localhost / 127.0.0.1)
 *   3. the analytics collector URL is present in what the page actually serves
 *
 * `--browser` additionally loads each site in Chrome and asserts a beacon request is really sent. That is the
 * only check that catches "the code shipped but never runs", and it needs a browser, so it stays opt-in for
 * the nightly run rather than slowing every push.
 *
 * Exit code 1 if any site fails. Sites in KNOWN_NOT_REPORTING are reported as warnings instead, so a known
 * gap is visible without turning the pipeline permanently red — a permanently red pipeline is one people
 * learn to ignore.
 */
import { request } from 'playwright'
import { launch } from './lib/browser.mjs'
const COLLECTOR = 'shiro-portfolio.rasisg.workers.dev'

const SITES = [
  // The portfolio IS the collector — it has its own first-party analytics and does not beacon to itself, so it
  // is exempt from the beacon assertion rather than permanently flagged by it.
  { name: 'portfolio', url: 'https://shiro-portfolio.rasisg.workers.dev', selfReporting: true },
  { name: 'credit-wizard', url: 'https://credit-wizard.pages.dev' },
  { name: 'shop-tulu', url: 'https://shop-tulu.pages.dev' },
  { name: 'trading-bot', url: 'https://trading-bot-dxt.pages.dev' },
  { name: 'marketing-gen', url: 'https://marketing-gen.pages.dev' },
  { name: 'meti-site', url: 'https://meti-site.onrender.com' },
  { name: 'dice-arena', url: 'https://sh1r00-dice-arena.rasisg.workers.dev' },
  { name: 'yieldgrid', url: 'https://yieldgridresearch.com' },
  { name: 'trades-app', url: 'https://skilled-trades-marketplace.vercel.app' },
]

// Sites known to serve but not to report. Kept explicit and dated rather than silently skipped.
// Empty as of 2026-12-09: every sibling that is deployed now reports. Keep the mechanism — adding a name here is
// how a deliberate gap stays visible instead of silent.
const KNOWN_NOT_REPORTING = new Set([])

// Documented product gaps, as opposed to build or deploy breakage. credit-wizard has no sitemap at all — that
// is the defect its own case study is about, so the guard should keep saying so without turning the pipeline
// red every push. Removing an entry here is the signal that the gap was closed.
const KNOWN_GAPS = {}

const BAD_ORIGIN = /(?:https?:)?\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)?/i
const withBrowser = process.argv.includes('--browser')

async function get(url, ms = 30000) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow' })
    return { status: res.status, body: await res.text() }
  } catch (e) {
    return { status: 0, body: '', error: String(e).slice(0, 80) }
  } finally {
    clearTimeout(t)
  }
}

const rows = []
for (const site of SITES) {
  const home = await get(site.url + '/')
  let map = await get(site.url + '/sitemap.xml')
  // A site may publish a sitemap index instead; following that is normal, not a defect.
  if (map.status !== 200) {
    const index = await get(site.url + '/sitemap_index.xml')
    if (index.status === 200) map = index
  }

  const issues = []
  if (home.status !== 200) issues.push(`home ${home.status}`)
  if (map.status !== 200) issues.push(`sitemap ${map.status}`)
  else if (BAD_ORIGIN.test(map.body)) issues.push('sitemap declares a placeholder origin')
  // The collector string can legitimately live in a lazily-loaded chunk, so absence here is a hint, not proof.
  const hint = home.body.includes(COLLECTOR)

  rows.push({
    name: site.name,
    url: site.url,
    status: home.status,
    sitemap: map.status,
    hint,
    issues,
    selfReporting: Boolean(site.selfReporting),
  })
}

let beacons = null
if (withBrowser) {
  beacons = new Map()
  // Identified so the collector can drop these visits — the guard must let beacons send to observe them, but
  // its own traffic must never appear as a visitor.
  const browser = await launch({
    channel: 'chrome',
    args: ['--user-agent=Mozilla/5.0 (compatible; hermes-verify/1.0)'],
  })
  for (const site of SITES) {
    const page = await browser.newPage()
    let count = 0
    page.on('request', (r) => { if (r.url().includes('/api/analytics/beacon')) count += 1 })
    try {
      // 10s, then one retry with 8s. Shorter windows produced false "no beacon" readings on sites that fire
      // reliably in isolation — a slow first paint on a sleeping Render host, and a heavier page later in a
      // nine-site sweep. A guard that cries wolf is one you learn to ignore.
      await page.goto(site.url + '/', { waitUntil: 'load', timeout: 60000 })
      await page.waitForTimeout(10000)
      if (count === 0) {
        await page.reload({ waitUntil: 'load', timeout: 60000 })
        await page.waitForTimeout(8000)
      }
    } catch {
      // a nav failure is reported through the status column already
    }
    beacons.set(site.name, count)
    await page.close()
  }
  await browser.close()
}

console.log('| Site | HTTP | Sitemap | Beacon code served | Beacons sent |')
console.log('|---|---|---|---|---|')
let failures = 0
for (const r of rows) {
  const sent = beacons ? (beacons.get(r.name) || 0) : '—'
  console.log(`| ${r.name} | ${r.status} | ${r.sitemap} | ${r.hint ? 'yes' : 'not in HTML'} | ${sent} |`)

  const beaconMissing = withBrowser && !r.selfReporting && beacons.get(r.name) === 0
  // Issues that this site is documented as having do not count as regressions.
  const documented = KNOWN_GAPS[r.name] || []
  const unexpected = r.issues.filter((i) => !documented.some((d) => i.startsWith(d)))

  const failed = unexpected.length > 0 || beaconMissing
  if (!failed) continue

  const why = unexpected.length ? unexpected.join(', ') : 'no beacon sent'
  if (KNOWN_NOT_REPORTING.has(r.name) || (unexpected.length === 0 && !beaconMissing)) {
    console.log(`::warning::${r.name} — ${why} (known, see TODO)`)
  } else {
    console.log(`::error::${r.name} — ${why}`)
    failures += 1
  }
}

console.log(`\n${rows.length} sites checked, ${failures} unexpected failure(s).`)
if (!withBrowser) console.log('Run with --browser to assert beacons are actually sent, not just shipped.')
process.exit(failures ? 1 : 0)
