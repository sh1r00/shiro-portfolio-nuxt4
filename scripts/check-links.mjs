#!/usr/bin/env node
/**
 * check-links.mjs — every link the live site publishes must resolve.
 *
 * Why this exists: on 2026-12-10 the portfolio's demos section linked to twelve retired Netlify hostnames. All
 * twelve were dead. Nothing errored, the build was green, the pages rendered — a visitor simply clicked a
 * portfolio piece and got a 404, on the page whose whole job is to prove the work exists. The site's own
 * sitemap pages were fine; the dead links were in data, not markup, which is why `check:crawl` never saw them.
 *
 * So this checks two populations:
 *   1. every link on every sitemap page (markup), and
 *   2. every project URL in the portfolio snapshot (data — the demos and the live case studies)
 *
 * Deliberate exclusions, both learned by running it:
 *   - <link rel="preconnect"> and rel="dns-prefetch"> are stripped before extraction. Their hrefs are bare
 *     origins (https://fonts.googleapis.com/) and a bare origin legitimately 404s; flagging it is noise.
 *   - 403 and 429 are reported but do not fail the run: a bot wall is not a dead link. Everything else —
 *     404, 410, 5xx, timeout — fails it.
 *   - a transient failure (status 0, or 5xx) gets one retry after 15 s, because meti-site sleeps on Render.
 *
 *   node scripts/check-links.mjs
 */
import { readFileSync } from 'node:fs'

const SITE = (process.env.SITE_URL || 'https://shiro-portfolio.rasisg.workers.dev').replace(/\/$/, '')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const isActions = Boolean(process.env.GITHUB_ACTIONS)

async function get(url, timeout = 25_000) {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(timeout), headers: { 'user-agent': UA } })
    return { url, status: res.status, final: res.url, body: res.status < 400 ? await res.text().catch(() => '') : '' }
  } catch (e) {
    return { url, status: 0, final: url, body: '', err: String(e.message).slice(0, 50) }
  }
}

async function getStable(url) {
  const first = await get(url)
  if (first.status !== 0 && first.status < 500) return first
  await new Promise((r) => setTimeout(r, 15_000))
  return get(url)
}

const skip = (u) => /^(mailto:|tel:|javascript:|data:|#)/.test(u)

// ---- 1. links published on the sitemap pages ---------------------------------
const sm = await get(`${SITE}/sitemap.xml`)
const pages = [...sm.body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1])
if (!pages.length) {
  console.error(`::error::no pages found in ${SITE}/sitemap.xml`)
  process.exit(1)
}

const links = new Map() // url -> Set(sources)
const add = (u, from) => {
  if (!links.has(u)) links.set(u, new Set())
  links.get(u).add(from)
}

for (const page of pages) {
  const r = await get(page)
  if (r.status !== 200) {
    console.error(`page ${page} -> ${r.status}`)
    continue
  }
  const html = r.body
    .replace(/<link[^>]*rel="(?:preconnect|dns-prefetch)"[^>]*>/gi, '') // bare origins, not links
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const raw = m[1]
    if (!raw || skip(raw)) continue
    add(new URL(raw, page).toString().split('#')[0], page.replace(SITE, '') || '/')
  }
}

// ---- 2. project URLs from the snapshot (data links) --------------------------
let dataLinks = 0
try {
  const snapshot = JSON.parse(readFileSync('app/data/portfolio.snapshot.json', 'utf8'))
  for (const item of snapshot.items) {
    if (!item.url) continue
    dataLinks++
    add(item.url, `snapshot:${item.kind || 'item'}`)
  }
} catch (e) {
  console.log(`  (no snapshot to read: ${String(e.message).slice(0, 60)})`)
}

// ---- 3. check -----------------------------------------------------------------
const urls = [...links.keys()]
const results = []
for (let i = 0; i < urls.length; i += 8) {
  results.push(...(await Promise.all(urls.slice(i, i + 8).map((u) => getStable(u)))))
}

const dead = results.filter((r) => r.status === 0 || (r.status >= 400 && r.status !== 403 && r.status !== 429))
const walled = results.filter((r) => r.status === 403 || r.status === 429)
const internal = results.filter((r) => r.url.startsWith(SITE))

const pad = (s, n) => String(s).padEnd(n)
console.log('')
console.log(`link check — ${SITE}`)
console.log(`  ${pages.length} sitemap pages · ${urls.length} unique links (${internal.length} internal, ${urls.length - internal.length} external) · ${dataLinks} from the snapshot`)
console.log('')

if (walled.length) {
  console.log(`  ${walled.length} link(s) answered 403/429 — not counted as dead (bot wall, not a missing page):`)
  for (const r of walled) console.log(`    ? ${r.status} ${r.url}`)
  console.log('')
}

if (dead.length) {
  console.log(`  ${dead.length} broken link(s):`)
  for (const r of dead) {
    const where = [...links.get(r.url)].slice(0, 3).join(', ')
    console.log(`    ✗ ${pad(r.status || 'ERR', 4)} ${r.url}`)
    console.log(`         linked from: ${where}`)
    if (isActions) console.log(`::error::broken link ${r.url} (${r.status}) on ${where}`)
  }
  console.log(`\nA portfolio that links to dead work is the one claim it cannot afford.\n`)
  process.exit(1)
}

console.log(`  all ${urls.length} links resolve.\n`)
