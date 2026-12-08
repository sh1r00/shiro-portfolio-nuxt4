import { run } from '../../utils/db'

// Ingest for federated analytics: a sibling site posts its daily summary here.
//
// Two rules shape this endpoint:
//   1. The site name is DERIVED from the payload's origin, never sent as a label. A hand-typed name is a
//      name that eventually disagrees with the sender (typos, renames, two spellings of one project).
//   2. The key identifies the SENDER, not the site — one shared secret per site, so revoking one does not
//      blind the others. Configured as ANALYTICS_INGEST_KEYS="host:key,host:key" and checked against the
//      derived host, so a leaked key cannot write rows for somebody else's site.
//
// Payload (all fields optional except origin/day; missing means zero, never a guess):
//   { origin: 'https://example.com', day: '2026-12-08', pageviews: 42, visitors: 30,
//     paths: [{path:'/x', count: 4}], referrers: [...], devices: [...], countries: [...],
//     vitals: { lcp: 1800, cls: 0.02, inp: 120 } }

const MAX_PATHS = 20
const MAX_SMALL = 10

function clampInt(value: unknown, max = 100_000_000): number {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.min(Math.round(n), max)
}

function listOf(value: unknown, limit: number): Array<{ label: string, count: number }> {
  if (!Array.isArray(value)) return []
  return value
    .filter((x) => x && typeof x === 'object')
    .map((x) => ({
      label: String((x as Record<string, unknown>).label ?? (x as Record<string, unknown>).path ?? '').slice(0, 120),
      count: clampInt((x as Record<string, unknown>).count),
    }))
    .filter((x) => x.label && x.count > 0)
    .slice(0, limit)
}

function hostOf(origin: string): string {
  try {
    return new URL(origin).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return ''
  }
}

// 'meti-site.onrender.com' -> 'Meti Site'. Deterministic, so the same site always lands in the same tab.
function nameFromHost(host: string): string {
  const bare = host.split(':')[0] ?? host
  const parts = bare.split('.').filter(Boolean)
  const meaningful = parts.length > 2 ? parts.slice(0, parts.length - 2) : [parts[0] ?? bare]
  const words = meaningful.join('-').split(/[-_]+/).filter(Boolean).slice(0, 3)
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || bare
}

export default defineEventHandler(async (event) => {
  const configured = (process.env.ANALYTICS_INGEST_KEYS || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!configured.length) {
    throw createError({ statusCode: 503, statusMessage: 'Ingest not configured' })
  }

  const body = await readBody<Record<string, unknown>>(event).catch(() => null)
  if (!body || typeof body !== 'object') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid JSON body' })
  }

  const origin = String(body.origin ?? '')
  const host = hostOf(origin)
  if (!host) throw createError({ statusCode: 400, statusMessage: 'origin must be an absolute URL' })

  const day = String(body.day ?? '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    throw createError({ statusCode: 400, statusMessage: 'day must be YYYY-MM-DD' })
  }

  const presented = getHeader(event, 'x-analytics-key') ?? ''
  const allowed = configured.some((entry) => {
    const [entryHost, key] = entry.split(':')
    return entryHost?.toLowerCase() === host && key === presented && presented.length >= 16
  })
  if (!allowed) {
    // Same shape as the admin API: a rejected write never reveals whether the site exists.
    throw createError({ statusCode: 401, statusMessage: 'Invalid key for this origin' })
  }

  const siteName = nameFromHost(host)
  const now = new Date().toISOString()

  await run(
    event,
    `INSERT INTO analytics_site_reports
       (site_key, site_name, day, pageviews, visitors, paths, referrers, devices, countries, vitals, received_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (site_key, day) DO UPDATE SET
       pageviews = excluded.pageviews,
       visitors = excluded.visitors,
       paths = excluded.paths,
       referrers = excluded.referrers,
       devices = excluded.devices,
       countries = excluded.countries,
       vitals = excluded.vitals,
       received_at = excluded.received_at`,
    [
      host,
      siteName,
      day,
      clampInt(body.pageviews),
      clampInt(body.visitors),
      JSON.stringify(listOf(body.paths, MAX_PATHS)),
      JSON.stringify(listOf(body.referrers, MAX_SMALL)),
      JSON.stringify(listOf(body.devices, MAX_SMALL)),
      JSON.stringify(listOf(body.countries, MAX_SMALL)),
      JSON.stringify(body.vitals && typeof body.vitals === 'object' ? body.vitals : {}),
      now,
    ],
  )

  return { ok: true, site: siteName, day }
})
