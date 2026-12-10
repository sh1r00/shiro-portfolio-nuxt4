#!/usr/bin/env node
/**
 * measure-diff.mjs — after `npm run measure`, which studies no longer match their own numbers?
 *
 * The 2026-12-10 sweep was twenty-five agent turns: run the probe, open eight markdown files, open the card JSON,
 * compare figures by eye, decide which had drifted. The measuring is mechanical, the comparison is mechanical,
 * and only the rewriting needs a person. This does the first two.
 *
 *   npm run measure      # refresh .measure/*.json from the live sites
 *   npm run measure:diff # which published figures no longer match what was just measured
 *
 * It is a report, not a gate: it exits 0 even when it finds drift, because drift is the normal state of a live
 * site and the point is to see it, not to block a build. Use --strict when you want a non-zero exit.
 *
 * Figures are compared whitespace- and comma-insensitively ("5,600 KB" == "5600KB"), because a table row and a
 * sentence phrase the same number differently. A missing figure is reported as missing, never inferred.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = process.cwd()
const STRICT = process.argv.includes('--strict')
const only = (() => {
  const i = process.argv.indexOf('--only')
  return i >= 0 ? process.argv[i + 1] : null
})()

const norm = (s) => String(s).replace(/[*`]/g, '').replace(/[\s,]/g, '').toLowerCase()
const nf = (n, d) => (n == null ? null : Number(n).toFixed(d))

function readJSON(path, fallback = null) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return fallback
  }
}

const studies = readJSON(resolve(ROOT, 'app/data/case-studies.json'), [])
const bodies = readJSON(resolve(ROOT, 'app/data/content.generated.json'), { caseStudies: {} })?.caseStudies || {}
if (!studies.length) {
  console.error('measure-diff: app/data/case-studies.json is missing or empty')
  process.exit(1)
}

const measureDir = resolve(ROOT, '.measure')
if (!existsSync(measureDir)) {
  console.error('measure-diff: no .measure/ directory — run `npm run measure` first')
  process.exit(1)
}

const cardText = (cs) =>
  [cs.summary, cs.baseStart, ...(cs.weaknesses || []), ...(cs.fixes || []), ...(cs.lessons || []), ...(cs.problems || []).flatMap((p) => [p.problem, p.fix])].join('\n')

// The five numbers every study quotes, in the shape a reader sees them.
function claims(m) {
  const out = []
  if (m?.server?.ttfbMedian != null) out.push({ key: 'ttfb', label: 'time to first byte', form: nf(m.server.ttfbMedian, 3) })
  if (m?.browser?.totalKB != null) out.push({ key: 'weight', label: 'page weight', form: Number(m.browser.totalKB).toLocaleString('en-US') })
  if (m?.browser?.requests != null) out.push({ key: 'requests', label: 'requests', form: String(m.browser.requests) })
  if (m?.browser?.cls != null) {
    // A CLS that rounds to zero is published as "0" or "nothing moves", never "0.0000".
    const cls = nf(m.browser.cls, 4)
    out.push({ key: 'cls', label: 'layout shift', form: cls === '0.0000' ? '0' : cls })
  }
  if (m?.crawl?.sitemapUrls != null) out.push({ key: 'sitemap', label: 'sitemap URLs', form: String(m.crawl.sitemapUrls) })
  return out
}

const rows = []
let driftStudies = 0
let measuredStamps = new Set()

for (const cs of studies) {
  if (only && cs.slug !== only) continue
  const m = readJSON(resolve(measureDir, `${cs.slug}.json`))
  const body = norm(bodies[cs.slug] || '')
  const card = norm(cardText(cs))

  if (!m) {
    rows.push({ slug: cs.slug, metric: '—', measured: 'no .measure file', inStudy: '?', inCard: '?' })
    continue
  }
  measuredStamps.add(m.measuredAt || 'unknown')

  const studyDate = (cs.baseStart || '').match(/\d{4}-\d{2}-\d{2}/)?.[0] || null
  const staleDate = studyDate && m.measuredAt && studyDate !== m.measuredAt

  let missing = 0
  for (const c of claims(m)) {
    // Time to first byte is the one figure that legitimately moves between runs (±15% is normal for the same
    // site an hour apart), so it is compared against the study's own quote with a tolerance instead of by
    // presence — otherwise this report would flag all eight studies on every run and be ignored within a week.
    if (c.key === 'ttfb') {
      const quoted = Number((bodies[cs.slug] || '').match(/first byte[^0-9]{0,60}?(\d+\.\d+)/)?.[1])
      if (!Number.isFinite(quoted)) {
        rows.push({ slug: cs.slug, metric: c.label, measured: c.form, inStudy: 'not quoted', inCard: '—' })
        continue
      }
      const delta = (Number(c.form) - quoted) / quoted
      const moved = Math.abs(delta) > 0.15
      if (moved) missing++
      rows.push({
        slug: cs.slug,
        metric: c.label,
        measured: `${c.form} (quotes ${quoted.toFixed(3)}, ${delta > 0 ? '+' : ''}${(delta * 100).toFixed(0)}%)`,
        inStudy: moved ? 'MOVED' : 'ok',
        inCard: '—',
      })
      continue
    }
    // A sitemap that is an index has no URL count of its own; the crawl gate follows the children.
    if (c.key === 'sitemap' && c.form === '0') {
      rows.push({ slug: cs.slug, metric: c.label, measured: 'index', inStudy: 'n/a', inCard: 'n/a' })
      continue
    }
    const inStudy = body.includes(norm(c.form))
    const inCard = card.includes(norm(c.form))
    if (!inStudy) missing++
    rows.push({ slug: cs.slug, metric: c.label, measured: c.form, inStudy: inStudy ? 'yes' : 'NO', inCard: inCard ? 'yes' : '—' })
  }
  if (staleDate) rows.push({ slug: cs.slug, metric: 'measured date', measured: m.measuredAt, inStudy: studyDate ? `says ${studyDate}` : 'undated', inCard: '—', staleDate: true })
  if (missing) driftStudies++
}

const pad = (s, n) => String(s ?? '').padEnd(n)
console.log('')
console.log(`measure-diff — ${studies.length} studies · .measure from ${[...measuredStamps].join(', ') || 'unknown'}`)
console.log('')
console.log(`| ${pad('study', 22)} | ${pad('metric', 17)} | ${pad('measured', 30)} | study | card |`)
console.log(`|${'-'.repeat(24)}|${'-'.repeat(19)}|${'-'.repeat(30)}|---------|------|`)
for (const r of rows) {
  const flag = ['NO', 'MOVED'].includes(r.inStudy) || r.staleDate ? ' ←' : ''
  console.log(`| ${pad(r.slug, 22)} | ${pad(r.metric, 17)} | ${pad(r.measured, 12)} | ${pad(r.inStudy, 7)} | ${pad(r.inCard, 4)} |${flag}`)
}

const stale = rows.filter((r) => r.staleDate)
console.log('')
if (driftStudies) console.log(`  ${driftStudies} study/studies quote a figure that no longer matches the measurement.`)
if (stale.length) console.log(`  ${new Set(stale.map((r) => r.slug)).size} study/studies carry a measurement date older than .measure.`)
if (!driftStudies && !stale.length) console.log('  every published figure still matches the live measurement.')

if (STRICT && (driftStudies || stale.length)) process.exitCode = 1
