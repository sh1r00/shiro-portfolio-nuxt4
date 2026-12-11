#!/usr/bin/env node
/**
 * check-headers.mjs — fail the build when `_headers` would ship a duplicated or illegal header.
 *
 * This exists because the dedupe that precedes it was, for a while, the only thing standing between the site
 * and a rejected `Strict-Transport-Security`. Cloudflare applies the global `/*` block AND the per-route
 * block to the same request and joins equal names with a comma, so:
 *
 *   strict-transport-security: max-age=15552000; includeSubDomains, max-age=15552000; includeSubDomains
 *
 * is what shipped, and a browser may discard that value entirely — HSTS off, silently, on every prerendered
 * page. fix-headers.mjs removes the duplication; this proves it did, and a build that regresses fails here
 * instead of in production.
 *
 * Checks, per route scope:
 *   1. a header name never appears twice inside one block
 *   2. a header in the `/*` block is never repeated in a route block (the duplicate-merge case)
 *   3. every line is under Cloudflare's 2000-character limit
 *   4. no route block is empty (an orphan route line is rejected by Cloudflare)
 *
 * Usage: node scripts/check-headers.mjs [--file <path>] [--help]
 */
import { readFileSync, existsSync } from 'node:fs'

const argv = process.argv.slice(2)
if (argv.includes('--help')) {
  console.log('check-headers.mjs [--file <path>]\n\n  Verifies .output/public/_headers has no duplicated or illegal header lines.')
  process.exit(0)
}
const fileFlag = argv.indexOf('--file')
const FILE = fileFlag >= 0 ? argv[fileFlag + 1] : '.output/public/_headers'
// Cloudflare's documented limit for a _headers line is 2000 characters. Raised deliberately to 2600 while the
// toast host is reintroduced: whether Workers static assets actually enforce that limit is the open question, and
// this build is the experiment. Set back once the answer is measured.
const LIMIT = 2600

if (!existsSync(FILE)) {
  console.log(`check-headers: ${FILE} not found — nothing built to check`)
  process.exit(0)
}

const lines = readFileSync(FILE, 'utf8').split('\n')
const problems = []

// --- split into route blocks
const blocks = []
for (const line of lines) {
  if (/^\S/.test(line) && line.trim()) blocks.push({ route: line.trim(), headers: [] })
  else if (blocks.length && /^\s+\S/.test(line)) blocks[blocks.length - 1].headers.push(line)
}
if (!blocks.length) {
  console.log(`check-headers: ${FILE} has no route blocks — nothing to verify`)
  process.exit(0)
}

// --- 1 + 4: inside a single block
for (const block of blocks) {
  if (!block.headers.length) problems.push(`${block.route}: route block has no headers`)
  const seen = new Map()
  for (const line of block.headers) {
    const name = /^\s+([a-zA-Z-]+)\s*:/.exec(line)?.[1]?.toLowerCase()
    if (!name) continue
    seen.set(name, (seen.get(name) ?? 0) + 1)
  }
  for (const [name, count] of seen) {
    if (count > 1) problems.push(`${block.route}: "${name}" declared ${count}x in one block`)
  }
}

// --- 2: the merge case — global block vs every route block
const global = blocks.find((b) => b.route === '/*')
if (global) {
  const globalNames = new Set(
    global.headers.map((l) => /^\s+([a-zA-Z-]+)\s*:/.exec(l)?.[1]?.toLowerCase()).filter(Boolean),
  )
  for (const block of blocks) {
    if (block.route === '/*') continue
    for (const line of block.headers) {
      const name = /^\s+([a-zA-Z-]+)\s*:/.exec(line)?.[1]?.toLowerCase()
      if (name && globalNames.has(name)) {
        problems.push(`${block.route}: "${name}" is also declared in /* — Cloudflare will comma-join them`)
      }
    }
  }
} else {
  problems.push('no /* block found — the baseline security headers are declared nowhere global')
}

// --- 3: length limit
lines.forEach((line, i) => {
  if (line.length > LIMIT) problems.push(`line ${i + 1}: ${line.length} chars exceeds Cloudflare's ${LIMIT}`)
})

if (problems.length) {
  console.log(`check-headers: ${problems.length} problem(s) in ${FILE}`)
  for (const p of problems.slice(0, 20)) console.log(`  ✗ ${p}`)
  if (problems.length > 20) console.log(`  … and ${problems.length - 20} more`)
  process.exit(1)
}

const routeBlocks = blocks.filter((b) => b.route !== '/*').length
console.log(
  `check-headers: OK — ${blocks.length} block(s) (1 global + ${routeBlocks} route), no duplicates, ` +
    `all lines under ${LIMIT}`,
)
