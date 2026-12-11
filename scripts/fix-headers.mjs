#!/usr/bin/env node
/**
 * fix-headers.mjs — one source of truth for the security headers on prerendered pages.
 *
 * nuxt-security writes a `_headers` block per prerendered route (it has to: those pages have no nonce, so
 * their CSP is a hash list written into the file). The Worker then serves the same page and nuxt-security
 * adds its headers at runtime as well — so every prerendered page carried each header twice.
 *
 * Mostly that is untidy. One case is not: Cloudflare joins duplicate headers with a comma, and the live
 * response showed `strict-transport-security: max-age=15552000; includeSubDomains, max-age=15552000;
 * includeSubDomains` — a value browsers are entitled to reject, which would silently remove HSTS protection.
 *
 * The Worker demonstrably serves these pages (the response carries `origin-agent-cluster: ?1`, which only the
 * runtime sets), so the runtime is the source of truth for those headers and `_headers` keeps only what the
 * runtime does not provide: the per-page CSP hashes, the cache directives, and the content type.
 *
 * Idempotent. Prints what it removed, so a silent no-op is visible as a zero.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const FILE = '.output/public/_headers'

// Headers the runtime always sends; keeping them in `_headers` only duplicates (or corrupts) them.
const RUNTIME_OWNED = new Set([
  'strict-transport-security',
  'x-frame-options',
  'x-content-type-options',
  'x-download-options',
  'x-permitted-cross-domain-policies',
  'x-xss-protection',
  'referrer-policy',
  'permissions-policy',
  'cross-origin-embedder-policy',
  'cross-origin-opener-policy',
  'cross-origin-resource-policy',
  'origin-agent-cluster',
  'access-control-allow-origin',
  'x-dns-prefetch-control',
])

if (!existsSync(FILE)) {
  console.log(`fix-headers: ${FILE} not found — nothing to do (no prerendered pages?)`)
  process.exit(0)
}

const lines = readFileSync(FILE, 'utf8').split('\n')
const out = []
let removed = 0
let keptRoutes = 0

for (const line of lines) {
  const header = /^\s+([a-zA-Z-]+)\s*:/.exec(line)
  if (header && RUNTIME_OWNED.has(header[1].toLowerCase())) {
    removed += 1
    continue
  }
  if (/^\S/.test(line) && line.trim()) keptRoutes += 1
  out.push(line)
}

// collapse any block that lost every header (a route line followed by nothing)
const cleaned = []
for (let i = 0; i < out.length; i += 1) {
  const line = out[i]
  if (/^\S/.test(line) && line.trim()) {
    const next = out[i + 1]
    if (!next || !/^\s+\S/.test(next)) continue // orphan route line — drop it
  }
  cleaned.push(line)
}

writeFileSync(FILE, cleaned.join('\n'), 'utf8')

const longest = Math.max(...cleaned.map((l) => l.length))
console.log(
  `fix-headers: ${removed} duplicated header line(s) removed · ${keptRoutes} route block(s) seen · ` +
    `longest line now ${longest}/2000`,
)
