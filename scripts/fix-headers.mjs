#!/usr/bin/env node
/**
 * fix-headers.mjs — stop `_headers` from declaring the same header twice.
 *
 * nuxt-security writes a `/*` block carrying the seven baseline security headers, then repeats all of them in
 * a block per prerendered route (which also carries that page's CSP hash list). Cloudflare applies both to a
 * match, joins them with a comma, and the live response showed:
 *
 *   strict-transport-security: max-age=15552000; includeSubDomains, max-age=15552000; includeSubDomains
 *
 * A browser is entitled to reject that value outright, which would remove HSTS protection entirely — the
 * duplicate is not just untidy, it is the one case that breaks.
 *
 * So the global block stays the single source for the headers it declares, and each per-route block keeps only
 * what is genuinely per-page: the CSP (its hash list differs per page), the content type, and any cache
 * directive. Headers that exist ONLY in a route block are left alone — they have no duplicate to remove.
 *
 * First attempt stripped those headers everywhere, which removed them from prerendered pages that are served
 * from the asset layer and never see the runtime: the pages went out with no HSTS, no XFO, no nosniff. Hence
 * "dedupe against the global block", never "delete because the runtime must do it".
 *
 * Idempotent. Prints what it removed so a no-op is visible as a zero.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const FILE = '.output/public/_headers'

if (!existsSync(FILE)) {
  console.log(`fix-headers: ${FILE} not found — nothing to do (no prerendered pages?)`)
  process.exit(0)
}

const lines = readFileSync(FILE, 'utf8').split('\n')

// split into blocks: a route line (no leading space) followed by its indented header lines
const blocks = []
for (const line of lines) {
  if (/^\S/.test(line) && line.trim()) blocks.push({ route: line.trim(), headerLines: [] })
  else if (blocks.length && /^\s+\S/.test(line)) blocks[blocks.length - 1].headerLines.push(line)
  else blocks.length && blocks[blocks.length - 1].headerLines.push(line)
}

const globalBlock = blocks.find((b) => b.route === '/*')
if (!globalBlock) {
  console.log('fix-headers: no /* block found — nothing to dedupe against, file left untouched')
  process.exit(0)
}

const globalHeaders = new Set(
  globalBlock.headerLines
    .map((l) => /^\s+([a-zA-Z-]+)\s*:/.exec(l)?.[1]?.toLowerCase())
    .filter(Boolean),
)

let removed = 0
let touched = 0
const out = []
for (const block of blocks) {
  if (block.route === '/*') {
    out.push(block.route, ...block.headerLines)
    continue
  }
  const kept = []
  let dropped = 0
  for (const line of block.headerLines) {
    const name = /^\s+([a-zA-Z-]+)\s*:/.exec(line)?.[1]?.toLowerCase()
    if (name && globalHeaders.has(name)) {
      removed += 1
      dropped += 1
      continue
    }
    kept.push(line)
  }
  if (dropped) touched += 1
  // a block that lost everything would leave an orphan route line, which Cloudflare rejects
  if (kept.length) out.push(block.route, ...kept)
  else removed += 1
}

writeFileSync(FILE, out.join('\n'), 'utf8')

const longest = Math.max(...out.map((l) => l.length))
console.log(
  `fix-headers: ${removed} duplicated line(s) removed across ${touched} route block(s) · ` +
    `global block declares ${globalHeaders.size} header(s) · longest line ${longest}/2000`,
)
