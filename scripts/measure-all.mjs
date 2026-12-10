#!/usr/bin/env node
/**
 * measure-all.mjs — run the case-study probe over every live project and print one table.
 *
 *   npm run measure                 # all case studies
 *   npm run measure -- shop-tulu    # just one
 *
 * Why this is a wrapper and not part of measure-site.mjs: that script is also kept in the
 * `case-study-authoring` skill, so keeping the copy verbatim means fixes flow in both directions. This
 * file only discovers URLs, shells out, and formats.
 *
 * The table is deliberately the exact skeleton of the "What I measured" section: time to first byte,
 * page source, requests, bytes split, interactive, layout shift, headers, sitemap. If a number is not
 * in this table it does not belong in a case study, and if it is in the table it carries its date.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const OUT = join(ROOT, '.measure')
const only = process.argv[2]

// URLs come from the same file the site renders from, so a new case study is measured by existing.
// (It used to be parsed out of caseStudies.ts with a regex; since the prose moved to JSON there is nothing
// to parse — the data is already data.)
const studies = JSON.parse(readFileSync(join(ROOT, 'app', 'data', 'case-studies.json'), 'utf8'))
const sites = studies
  .map(({ slug, url }) => ({ slug, url }))
  .filter((s) => s.url && (!only || s.slug === only))

if (!sites.length) {
  console.error(only ? `No case study with slug "${only}"` : 'No case studies with a url found')
  process.exit(1)
}

mkdirSync(OUT, { recursive: true })

const results = []
for (const site of sites) {
  process.stderr.write(`measuring ${site.slug} … `)
  try {
    const raw = execFileSync('node', [join(ROOT, 'scripts', 'measure-site.mjs'), site.url], {
      encoding: 'utf8',
      timeout: 180_000,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const json = JSON.parse(raw)
    writeFileSync(join(OUT, `${site.slug}.json`), `${JSON.stringify(json, null, 2)}\n`)
    results.push({ ...site, m: json })
    process.stderr.write('ok\n')
  } catch (error) {
    const reason = error.status === 'ETIMEDOUT' ? 'timeout' : (error.message || 'failed').slice(0, 60)
    results.push({ ...site, error: reason })
    process.stderr.write(`failed (${reason})\n`)
  }
}

const kb = (n) => (n == null ? '—' : `${Math.round(n)} KB`)
const sec = (n) => (n == null ? '—' : `${(n / 1000).toFixed(2)} s`)
const pct = (a, b) => (a == null || !b ? '—' : `${Math.round((a / b) * 100)}%`)
const yes = (v) => (v ? 'yes' : '**no**')
const header = (h, name) => Boolean(h && (h[name] || h[name.toLowerCase()]))
const lines = []

lines.push('| Project | TTFB (median) | Page source | Requests | Total | Of which images | Interactive | Layout shift | CSP | HSTS | Sitemap |')
lines.push('|---|---|---|---|---|---|---|---|---|---|---|')
for (const r of results) {
  if (r.error) {
    lines.push(`| ${r.slug} | could not measure: ${r.error} | | | | | | | | | |`)
    continue
  }
  const b = r.m.browser || {}
  const s = r.m.server || {}
  lines.push([
    r.slug,
    s.ttfbMedian == null ? '—' : `${s.ttfbMedian} s`,
    kb((s.htmlBytes ?? 0) / 1024),
    b.requests ?? '—',
    b.weightUnstable ? `${kb(b.totalKB)} ⚠ ${kb(b.totalKBRange[0])}–${kb(b.totalKBRange[1])} across runs` : kb(b.totalKB),
    `${kb(b.imgKB)} (${pct(b.imgKB, b.totalKB)})`,
    sec(b.domContentLoadedMs),
    b.cls == null ? '—' : b.cls,
    yes(header(r.m.headers, 'content-security-policy')),
    yes(header(r.m.headers, 'strict-transport-security')),
    // A 404 sitemap and a sitemap with zero entries are different defects; printing "0" for both hides
    // the one that matters. This number goes straight into a published table.
    (r.m.crawl?.['/sitemap.xml'] === 200 ? (r.m.crawl?.sitemapUrls ?? 0) : '**none**'),
  ].join(' | ').replace(/^/, '| ').replace(/$/, ' |'))
}

const measuredAt = results.find((r) => r.m)?.m.measuredAt ?? new Date().toISOString().slice(0, 10)
console.log(`\nMeasured ${measuredAt}\n`)
console.log(lines.join('\n'))
console.log(`\nFull JSON per site: .measure/<slug>.json\n`)
