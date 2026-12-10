#!/usr/bin/env node
/**
 * check-crawl-surface.mjs — assert that every site's robots.txt and sitemap are the files they
 * claim to be.
 *
 * Why this exists: three sites in this portfolio shipped a broken crawl surface, and each one broke
 * differently —
 *   - credit-wiz returned 404 for /sitemap.xml while robots.txt invited crawl,
 *   - shop-tulu published ten URLs pointing at https://localhost:3000,
 *   - marketing-gen answered /robots.txt and /sitemap.xml with 200 and the homepage HTML, because the
 *     static export falls back to index.html for any path it did not emit.
 * The third is the nastiest: a 200 tells a crawler the file was found. Nothing errors, nothing logs, and
 * the site simply stops being enumerable. Found by accident twice is once too many, so it is a check.
 *
 * Only auth-free HTTP, so it runs in CI and cannot rot behind a stale credential.
 *
 *   node scripts/check-crawl-surface.mjs
 *
 * Exits 1 if any site fails; prints ::error:: lines under GitHub Actions.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const UA = 'shiro-crawl-gate/1.0'
const isActions = Boolean(process.env.GITHUB_ACTIONS)

// One source of truth: the URLs the site renders from. A new case study is checked by existing.
const src = readFileSync(join(ROOT, 'app', 'data', 'caseStudies.ts'), 'utf8')
const sites = src
  .split("\n    slug: '")
  .slice(1)
  .map((chunk) => ({
    slug: chunk.slice(0, chunk.indexOf("'")),
    url: (chunk.match(/url: '([^']+)'/) ?? [])[1],
  }))
  .filter((s) => s.url)

const portfolio = process.env.NUXT_PUBLIC_SITE_URL || 'https://shiro-portfolio.rasisg.workers.dev'
sites.unshift({ slug: 'shiro-portfolio', url: portfolio.replace(/\/$/, '') })

async function get(url, ms = 25_000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'user-agent': UA },
    })
    return {
      status: res.status,
      type: (res.headers.get('content-type') || '').toLowerCase(),
      finalUrl: res.url,
      body: await res.text(),
    }
  } catch (e) {
    return { status: 0, type: '', finalUrl: url, body: '', error: String(e).slice(0, 60) }
  } finally {
    clearTimeout(timer)
  }
}

// One retry for transient failures only: a cold Render instance took 18.7 s on one probe, and a gate that
// goes red because a site was waking up is a gate people learn to ignore. A 404 or an HTML 200 is a fact and
// is never retried.
async function getStable(url) {
  const first = await get(url)
  const transient = first.status === 0 || first.status >= 500
  if (!transient) return first
  await new Promise((r) => setTimeout(r, 3000))
  return get(url)
}

const locs = (body) => body.match(/<loc>\s*([^<\s]+)\s*<\/loc>/gi) ?? []
const isHtml = (r) => r.type.includes('text/html') || /^\s*<(!doctype|html)/i.test(r.body)
const isIndex = (body) => /<sitemapindex/i.test(body)

const rows = []
const failures = []

for (const site of sites) {
  const problems = []

  // ---- robots.txt -------------------------------------------------------
  const robots = await getStable(`${site.url}/robots.txt`)
  if (robots.status !== 200) problems.push(`robots.txt → ${robots.status}`)
  else if (isHtml(robots)) problems.push('robots.txt served the page HTML')
  else if (!/user-agent\s*:/i.test(robots.body)) problems.push('robots.txt has no User-agent line')
  const robotsVerdict = problems.length ? `FAIL (${problems[0]})` : 'ok'

  // ---- sitemap.xml, following an index to its children --------------------
  const sm = await getStable(`${site.url}/sitemap.xml`)
  let urls = 0
  let shape = '—'

  if (sm.status !== 200) {
    problems.push(`sitemap.xml → ${sm.status}`)
  } else if (isHtml(sm)) {
    problems.push('sitemap.xml served the page HTML (static fallback)')
  } else if (isIndex(sm.body)) {
    const children = locs(sm.body).map((m) => m.replace(/<\/?loc>/gi, '').trim())
    shape = `index of ${children.length}`
    if (!children.length) problems.push('sitemap index declares no children')
    for (const child of children) {
      const c = await getStable(child)
      if (c.status !== 200) problems.push(`child ${child.replace(site.url, '')} → ${c.status}`)
      else if (isHtml(c)) problems.push(`child ${child.replace(site.url, '')} served the page HTML`)
      else urls += locs(c.body).length
    }
  } else {
    urls = locs(sm.body).length
    shape = 'flat'
    if (!urls) problems.push('sitemap contains no <loc> entries')
  }

  if (urls === 0 && !problems.length) problems.push('sitemap declared zero URLs')

  rows.push({
    site: site.slug,
    robots: robotsVerdict,
    sitemap: `${shape}${urls ? ` · ${urls} URLs` : ''}`,
    verdict: problems.length ? 'FAIL' : 'PASS',
  })

  for (const p of problems) failures.push(`${site.slug}: ${p}`)
}

const pad = (s, n) => String(s).padEnd(n)
console.log('')
console.log(`crawl surface — ${new Date().toISOString().slice(0, 10)}`)
console.log('')
console.log(`| ${pad('site', 20)} | ${pad('robots.txt', 34)} | ${pad('sitemap.xml', 26)} | verdict |`)
console.log(`|${'-'.repeat(22)}|${'-'.repeat(36)}|${'-'.repeat(28)}|---------|`)
for (const r of rows) {
  console.log(`| ${pad(r.site, 20)} | ${pad(r.robots, 34)} | ${pad(r.sitemap, 26)} | ${r.verdict} |`)
}

if (failures.length) {
  console.log('')
  for (const f of failures) {
    console.log(`  ✗ ${f}`)
    if (isActions) console.log(`::error::${f}`)
  }
  console.log(`\n${failures.length} crawl-surface defect(s). A 200 that returns the page HTML is not a file.\n`)
  process.exit(1)
}

console.log(`\nAll ${rows.length} sites serve robots.txt as text and a sitemap that resolves to real URLs.\n`)
