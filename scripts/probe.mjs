#!/usr/bin/env node
/**
 * probe.mjs — "is this string on the live page?" without another curl loop.
 *
 * Every verification in these sessions was a shell loop: fetch a URL with a cache-buster, grep for a phrase,
 * read the count, repeat for the next page. Two things went wrong with that often enough to be worth fixing:
 * `grep -c` counts LINES, not matches, so on minified HTML it reported "1" for a link that appeared 7 times
 * (a past session shipped that false negative); and reading six loops' output is six chances to miss a MISSING.
 *
 *   node scripts/probe.mjs https://example.com/work/shop-tulu --expect "Fixed on 10 December 2026" --expect "307"
 *   node scripts/probe.mjs https://example.com/ --absent "netlify.app" --status 200
 *   node scripts/probe.mjs --batch probes.json
 *
 * Batch file: [{ "url": "...", "expect": ["..."], "absent": ["..."], "status": 200, "min": { "needle": 3 } }]
 *
 * Exits 1 if any expectation fails, so it can gate a pipeline.
 */
import { readFileSync } from 'node:fs'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const HELP = `probe.mjs — check what the LIVE page actually says

  probe.mjs <url> [--expect <text>]... [--absent <text>]... [--min "<text>=<n>"]... [--status <code>]
  probe.mjs --batch <file.json> [--json]

Options
  --expect <text>      must appear at least once
  --absent <text>      must not appear
  --min "<text>=<n>"   must appear at least n times (counts occurrences, never lines)
  --status <code>      expected HTTP status after redirects (default: any < 400)
  --no-cache-bust      skip the ?cb= cache-buster
  --json               machine-readable output
`

const argv = process.argv.slice(2)
const has = (f) => argv.includes(f)
const all = (f) => {
  const out = []
  argv.forEach((a, i) => {
    if (a === f && argv[i + 1] && !argv[i + 1].startsWith('--')) out.push(argv[i + 1])
  })
  return out
}
const one = (f, d = null) => all(f)[0] ?? d

/** Count overlapping-safe occurrences without regex or line semantics. */
const count = (haystack, needle) => {
  if (!needle) return 0
  let n = 0
  let i = haystack.indexOf(needle)
  while (i !== -1) {
    n++
    i = haystack.indexOf(needle, i + needle.length)
  }
  return n
}

const bust = (url) => {
  if (has('--no-cache-bust')) return url
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}cb=${Date.now().toString(36)}`
}

async function fetchPage(url, timeout = 25_000) {
  try {
    const res = await fetch(bust(url), {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeout),
      headers: { 'user-agent': UA, 'cache-control': 'no-cache' },
    })
    return { url, status: res.status, finalUrl: res.url, body: await res.text().catch(() => '') }
  } catch (e) {
    return { url, status: 0, finalUrl: url, body: '', error: String(e.message).slice(0, 60) }
  }
}

function checkOne(page, spec) {
  const failures = []
  const lines = []

  const wantStatus = spec.status
  if (wantStatus != null) {
    if (page.status !== wantStatus) failures.push(`status ${page.status}, expected ${wantStatus}`)
    else lines.push(`status ${page.status}`)
  } else if (page.status >= 400 || page.status === 0) {
    failures.push(page.status === 0 ? `no response (${page.error || 'timeout'})` : `status ${page.status}`)
  }

  for (const needle of spec.expect || []) {
    const n = count(page.body, needle)
    if (n === 0) failures.push(`missing: "${needle}"`)
    else lines.push(`"${needle}" ×${n}`)
  }
  for (const needle of spec.absent || []) {
    const n = count(page.body, needle)
    if (n > 0) failures.push(`present but should be absent: "${needle}" ×${n}`)
    else lines.push(`"${needle}" absent ✓`)
  }
  for (const [needle, min] of Object.entries(spec.min || {})) {
    const n = count(page.body, needle)
    if (n < min) failures.push(`"${needle}" ×${n}, expected ≥${min}`)
    else lines.push(`"${needle}" ×${n} (≥${min})`)
  }

  return { url: spec.url, status: page.status, bytes: page.body.length, failures, lines }
}

async function main() {
  if (!argv.length || has('--help')) return console.log(HELP)

  let specs
  if (has('--batch')) {
    const file = one('--batch')
    const raw = JSON.parse(readFileSync(file, 'utf8'))
    specs = Array.isArray(raw) ? raw : [raw]
  } else {
    const url = argv.find((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')))
    if (!url) throw new Error('probe.mjs needs a URL or --batch <file>')
    const min = {}
    for (const pair of all('--min')) {
      const i = pair.lastIndexOf('=')
      if (i < 1) throw new Error(`--min needs "<text>=<n>", got "${pair}"`)
      min[pair.slice(0, i)] = Number(pair.slice(i + 1))
    }
    specs = [{ url, expect: all('--expect'), absent: all('--absent'), min, status: one('--status') ? Number(one('--status')) : undefined }]
  }

  const results = []
  for (const spec of specs) {
    const page = await fetchPage(spec.url)
    results.push(checkOne(page, spec))
  }

  if (has('--json')) {
    console.log(JSON.stringify(results, null, 1))
  } else {
    for (const r of results) {
      const mark = r.failures.length ? 'FAIL' : 'ok  '
      console.log(`\n${mark} ${r.url}`)
      console.log(`      ${r.status} · ${r.bytes} bytes`)
      for (const l of r.lines) console.log(`      ✓ ${l}`)
      for (const f of r.failures) console.log(`      ✗ ${f}`)
    }
  }

  const failed = results.filter((r) => r.failures.length)
  if (failed.length) {
    console.log(`\n${failed.length}/${results.length} probe(s) failed\n`)
    // exitCode, not process.exit(): on Windows, exiting while undici is still closing its handles trips a
    // libuv assertion and the process dies with 127 instead of the 1 the caller checks.
    process.exitCode = 1
    return
  }
  console.log(`\n${results.length}/${results.length} probe(s) passed\n`)
}

main().catch((e) => {
  console.error(`probe.mjs: ${e.message}`)
  process.exitCode = 1
})
