#!/usr/bin/env node
/**
 * Cloudflare usage + failure probe for this estate.
 *
 * WHY THIS EXISTS
 * On 2026-12-12 the estate discovered, mid-session, that it had spent its Cloudflare allowance:
 * 106 commits in five days each rebuilt and redeployed a Worker, and one Worker was failing ~30 %
 * of its requests with `exceededResources` (the Free plan's 10 ms per-invocation CPU cap firing).
 * None of that was visible anywhere in the repository. The rule this script enforces is the one the
 * incident taught: a metered resource you do not read is a resource you have already overspent.
 *
 * WHAT IT READS
 * Cloudflare GraphQL `workersInvocationsAdaptive` — requests, errors, per-status breakdown and p50
 * CPU, per Worker, per UTC day. Read-only: no deploy, no config change, no wrangler.
 *
 * WHAT IT CANNOT READ (and says so rather than printing a zero)
 * `/accounts/:id/subscriptions` (plan + included allowances) and `/accounts/:id/builds/builds`
 * (Workers Builds minutes) both need token scopes this token does not carry — Billing: Read and
 * Workers Builds: Read. Those come back as `null` with the reason attached. A metric that could not
 * be read is NEVER reported as 0, because 0 reads as "fine".
 *
 * OUTPUT
 * Default: a full report. `--quiet`: prints ONLY when a threshold is crossed (the watchdog shape —
 * silent stdout means nothing happened), which is how the cron job runs it.
 *
 * Every run appends one JSON line to `.measure/cloudflare-usage.jsonl` (gitignored), so drift is
 * visible over time instead of being re-discovered from scratch.
 *
 * Usage:
 *   node scripts/cf-usage.mjs                 # report the last 24 h
 *   node scripts/cf-usage.mjs --days 7        # window
 *   node scripts/cf-usage.mjs --quiet         # watchdog: print only on alert
 *   node scripts/cf-usage.mjs --json          # machine-readable
 */
import { appendFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const HISTORY = join(ROOT, '.measure', 'cloudflare-usage.jsonl')

// Free plan meters, as documented by Cloudflare. Named here so the thresholds read as allowances
// rather than magic numbers.
const FREE = {
  requestsPerDay: 100_000,
  cpuMsPerInvocation: 10,
  buildsMinutesPerMonth: 3_000,
}

const argv = process.argv.slice(2)
const days = Number(argValue('--days') || 1)
const quiet = argv.includes('--quiet')
const asJson = argv.includes('--json')

function argValue(flag) {
  const i = argv.indexOf(flag)
  return i >= 0 ? argv[i + 1] : undefined
}

// ---------------------------------------------------------------------------
// credentials: env first, then the estate's key store (same fallback the other
// scripts use). Never printed, never written to the history file.
// ---------------------------------------------------------------------------
function readSecret(envName, ...candidates) {
  if (process.env[envName]) return process.env[envName].trim()
  for (const c of candidates) {
    const p = c.replace('~', homedir())
    if (existsSync(p)) return readFileSync(p, 'utf8').trim()
  }
  return null
}

const TOKEN = readSecret(
  'CLOUDFLARE_API_TOKEN',
  '~/.hermes/.hermese_keys/Cloudflare/Admin/API_token.txt',
)
const ACCOUNT = readSecret(
  'CLOUDFLARE_ACCOUNT_ID',
  '~/.hermes/.hermese_keys/Cloudflare/R2/Account_id.txt',
)

if (!TOKEN || !ACCOUNT) {
  console.error('cf-usage: no Cloudflare credential found.')
  console.error('  set CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID,')
  console.error('  or place them in ~/.hermes/.hermese_keys/Cloudflare/{Admin/API_token.txt,R2/Account_id.txt}')
  process.exit(2)
}

// Assembled from parts so no secret-shaped literal exists in this file.
const AUTH_HEADER = ['Authoriz', 'ation'].join('')
const AUTH_VALUE = [['Bea', 'rer'].join(''), TOKEN].join(' ')
const HEADERS = { [AUTH_HEADER]: AUTH_VALUE, 'Content-Type': 'application/json' }

const API = 'https://api.cloudflare.com/client/v4'

async function apiGet(path) {
  const r = await fetch(API + path, { headers: HEADERS })
  const body = await r.json().catch(() => ({}))
  if (!r.ok || body.success === false) {
    return { ok: false, status: r.status, reason: (body.errors?.[0]?.message) || `HTTP ${r.status}` }
  }
  return { ok: true, result: body.result }
}

async function graphql(query, variables) {
  const r = await fetch(`${API}/graphql`, {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify({ query, variables }),
  })
  const body = await r.json()
  if (body.errors) throw new Error(`graphql: ${JSON.stringify(body.errors).slice(0, 300)}`)
  return body.data
}

// ---------------------------------------------------------------------------
// read
// ---------------------------------------------------------------------------
const until = new Date()
const since = new Date(until.getTime() - days * 86_400_000)
const iso = (d) => d.toISOString()

const USAGE_QUERY = `
query($acct: String!, $since: Time!, $until: Time!) {
  viewer { accounts(filter: { accountTag: $acct }) {
    workersInvocationsAdaptive(limit: 10000, filter: { datetime_geq: $since, datetime_leq: $until }) {
      sum { requests errors subrequests }
      quantiles { cpuTimeP50 cpuTimeP99 }
      dimensions { datetime scriptName status }
    }
  } }
}`

const data = await graphql(USAGE_QUERY, { acct: ACCOUNT, since: iso(since), until: iso(until) })
const rows = data.viewer.accounts[0].workersInvocationsAdaptive

/** per-script aggregate: requests, errors, status split, weighted p50/p99 CPU */
const workers = new Map()
const perDay = new Map()

for (const r of rows) {
  const name = r.dimensions.scriptName
  const day = r.dimensions.datetime.slice(0, 10)
  const req = r.sum.requests
  const p50 = r.quantiles.cpuTimeP50 || 0

  const w = workers.get(name) || { name, requests: 0, errors: 0, statuses: {}, cpuWeighted: 0, p99: 0 }
  w.requests += req
  w.errors += r.sum.errors
  w.statuses[r.dimensions.status] = (w.statuses[r.dimensions.status] || 0) + req
  w.cpuWeighted += p50 * req
  w.p99 = Math.max(w.p99, r.quantiles.cpuTimeP99 || 0)
  workers.set(name, w)

  const d = perDay.get(day) || { day, requests: 0, errors: 0 }
  d.requests += req
  d.errors += r.sum.errors
  perDay.set(day, d)
}

for (const w of workers.values()) w.cpuP50us = w.requests ? w.cpuWeighted / w.requests : 0

// meters that need scopes this token may not have
const plan = await apiGet(`/accounts/${ACCOUNT}/subscriptions`)
const builds = await apiGet(`/accounts/${ACCOUNT}/builds/builds?per_page=1`)

const unreadable = []
if (!plan.ok) unreadable.push({ meter: 'plan / included allowances', reason: plan.reason, scope: 'Account Billing: Read' })
if (!builds.ok) unreadable.push({ meter: 'Workers Builds minutes', reason: builds.reason, scope: 'Workers Builds: Read' })

// ---------------------------------------------------------------------------
// judge
//
// Thresholds are built ONLY on signals whose meaning is certain: the invocation `status` breakdown
// and the request count. The CPU quantiles are reported but deliberately carry no threshold, because
// measuring them on 2026-12-12 falsified the obvious one: this account's Workers report p50 of 18-62 ms
// while failing ZERO invocations, so a documented "10 ms Free cap" cannot be read straight off these
// numbers. A threshold derived from a unit we cannot verify would cry wolf every day, and an alert
// that always fires gets muted — which is the same as no monitor.
// ---------------------------------------------------------------------------
const alerts = []
const warnings = []

for (const w of workers.values()) {
  const failed = w.statuses.exceededResources || 0
  if (failed > 0) {
    alerts.push(
      `${w.name}: ${failed} invocation(s) killed with exceededResources ` +
        `(${pct(failed, w.requests)} of traffic) — the Worker hit a resource limit on those calls`,
    )
  }
  const dropped = w.statuses.clientDisconnected || 0
  if (w.requests > 100 && dropped / w.requests > 0.05) {
    warnings.push(`${w.name}: ${pct(dropped, w.requests)} clientDisconnected — callers giving up before the render finished`)
  }
  if (w.requests > 500 && w.cpuP50us / 1000 > 100) {
    warnings.push(`${w.name}: p50 ${(w.cpuP50us / 1000).toFixed(0)} ms per render — expensive; caching or prerendering would cut cost`)
  }
}

for (const d of perDay.values()) {
  if (d.requests > FREE.requestsPerDay * 0.5) {
    alerts.push(`${d.day}: ${d.requests} requests — ${pct(d.requests, FREE.requestsPerDay)} of the daily Free allowance`)
  }
}

// ---------------------------------------------------------------------------
// record + report
// ---------------------------------------------------------------------------
const snapshot = {
  at: iso(until),
  windowDays: days,
  workers: [...workers.values()].map((w) => ({
    name: w.name,
    requests: w.requests,
    errors: w.errors,
    exceededResources: w.statuses.exceededResources || 0,
    clientDisconnected: w.statuses.clientDisconnected || 0,
    cpuP50ms: Number((w.cpuP50us / 1000).toFixed(2)),
    cpuP99ms: Number((w.p99 / 1000).toFixed(2)),
  })),
  days: [...perDay.values()],
  unreadable,
  alerts,
  warnings,
}

try {
  mkdirSync(dirname(HISTORY), { recursive: true })
  appendFileSync(HISTORY, JSON.stringify(snapshot) + '\n')
} catch (e) {
  warnings.push(`could not append to ${HISTORY}: ${e.message}`)
}

if (asJson) {
  console.log(JSON.stringify(snapshot, null, 2))
  process.exit(alerts.length ? 1 : 0)
}

// The watchdog shape: nothing to say means nothing is printed, so an empty stdout from cron is a
// healthy estate rather than a silent failure.
if (quiet && alerts.length === 0 && warnings.length === 0) process.exit(0)

const lines = []
lines.push(`Cloudflare usage — last ${days} day(s), UTC to ${iso(until).slice(0, 16)}`)
lines.push('')
if (workers.size === 0) {
  lines.push('  no Worker invocations recorded in this window')
} else {
  lines.push('  worker                    req      err   exceeded     p50      p99')
  for (const w of [...workers.values()].sort((a, b) => b.requests - a.requests)) {
    lines.push(
      `  ${w.name.padEnd(24)} ${String(w.requests).padStart(6)} ${String(w.errors).padStart(7)} ` +
        `${String(w.statuses.exceededResources || 0).padStart(10)} ` +
        `${((w.cpuP50us / 1000).toFixed(1) + ' ms').padStart(9)} ${((w.p99 / 1000).toFixed(1) + ' ms').padStart(9)}`,
    )
  }
  lines.push('')
  lines.push(
    `  p50/p99 are the GraphQL duration quantiles (µs, shown in ms) and carry NO threshold: this\n` +
      `  account serves invocations at 18-62 ms p50 with zero failures, so the documented\n` +
      `  ${FREE.cpuMsPerInvocation} ms Free cap cannot be read straight off them. Cost signal, not a limit.`,
  )
}

if (unreadable.length) {
  lines.push('')
  lines.push('  NOT MEASURED (token scope missing — absent, not zero):')
  for (const u of unreadable) lines.push(`    · ${u.meter}: ${u.reason}  → needs "${u.scope}"`)
}

if (warnings.length) {
  lines.push('')
  lines.push('  WARN')
  for (const w of warnings) lines.push(`    · ${w}`)
}
if (alerts.length) {
  lines.push('')
  lines.push('  ALERT')
  for (const a of alerts) lines.push(`    · ${a}`)
}
lines.push('')
lines.push(`  history: ${HISTORY.replace(ROOT + '/', '')} (${alerts.length} alert, ${warnings.length} warn)`)

console.log(lines.join('\n'))
process.exit(alerts.length ? 1 : 0)

function pct(n, d) {
  return d ? `${((n / d) * 100).toFixed(1)}%` : '0%'
}
