import { run } from '../../utils/db'

// Beacon collector for sites that cannot run a nightly job.
//
// The original design was a midnight push: each sibling summarises its own day and posts the total. That needs
// a server, a database and a scheduler on every sibling — which three of them do not have (they are static
// generations on Cloudflare Pages / Vercel). So the living total is collected continuously instead: one
// request per pageview, incremented straight into the day's row. "At midnight" then costs nothing, because the
// running total is already current at midnight.
//
// Rules:
//   1. The site is identified by its Origin header, not by anything in the body. A payload cannot claim to be
//      somebody else's site.
//   2. There is no secret. A key shipped in a browser is not a secret, it is a suggestion. What protects this
//      endpoint is an allowlist of origins (ANALYTICS_BEACON_ORIGINS), plus the fact that it can only add
//      counts to a row that already belongs to that origin.
//   3. Fails closed: with no allowlist configured it answers 503 rather than accepting writes from anywhere.
//   4. No cookies, no IP storage, no user id. A pageview is counted and forgotten — the visitor count for a
//      beacon site stays 0 rather than becoming an invented number.

export default defineEventHandler(async (event) => {
  const allow = (process.env.ANALYTICS_BEACON_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)

  if (!allow.length) {
    throw createError({ statusCode: 503, statusMessage: 'Beacon collection is not configured' })
  }

  // The deploy guard must load real pages to observe a beacon, which would otherwise count as a visit on every
  // run and quietly inflate every site's numbers. It identifies itself in the user-agent and is dropped here —
  // after the allowlist check, so a forged UA still cannot write for a host it does not control.
  const isHarness = String(getHeader(event, 'user-agent') || '').includes('hermes-verify')

  const origin = String(getHeader(event, 'origin') || '').toLowerCase()
  const referer = String(getHeader(event, 'referer') || '')
  let host = ''
  try {
    host = new URL(origin || referer).host.toLowerCase()
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Origin or referer required' })
  }

  if (!allow.includes(host)) {
    throw createError({ statusCode: 403, statusMessage: 'Origin not allowed' })
  }

  if (isHarness) {
    setResponseStatus(event, 204)
    return null
  }

  let body: { path?: unknown } = {}
  try {
    const raw = await readBody(event)
    // text/plain carries a JSON string because navigator.sendBeacon cannot send application/json cross-origin
    // without a preflight, and it cannot perform one. Accept an object or a stringified object.
    body = typeof raw === 'string' ? JSON.parse(raw) : (raw ?? {})
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid JSON body' })
  }

  // Path is a label, not a URL: strip query strings (they carry tokens) and clamp the length so one crafted
  // request cannot fill the table with a megabyte of text.
  const rawPath = typeof body.path === 'string' ? body.path : '/'
  const path = (rawPath.split('?')[0] || '/').slice(0, 120)

  const day = new Date().toISOString().slice(0, 10)
  const now = new Date().toISOString()
  const name = host

  // Two upserts: the day's totals, and the per-path counter.
  await run(
    event,
    `INSERT INTO analytics_site_reports (site_key, site_name, day, pageviews, visitors, paths, referrers, devices, countries, vitals, received_at, mode)
     VALUES (?, ?, ?, 1, 0, '[]', '[]', '[]', '[]', '{}', ?, 'beacon')
     ON CONFLICT (site_key, day) DO UPDATE SET
       pageviews = pageviews + 1,
       received_at = excluded.received_at,
       mode = 'beacon'`,
    [host, name, day, now],
  )

  await run(
    event,
    `INSERT INTO analytics_site_paths (site_key, day, path, hits)
     VALUES (?, ?, ?, 1)
     ON CONFLICT (site_key, day, path) DO UPDATE SET hits = hits + 1`,
    [host, day, path],
  )

  // 204: the browser has nothing to do with the answer, and a body would be bytes nobody reads.
  setResponseStatus(event, 204)
  return null
})
