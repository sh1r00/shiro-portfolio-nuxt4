import { requireAdmin } from '../../utils/requireAdmin'
import { all, get } from '../../utils/db'

// Aggregate read for the admin dashboard. Deliberately returns aggregates only — the dashboard is
// for "how is the site doing", not for looking up individuals.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)

  const now = Date.now()
  const day = 86_400_000
  const since7 = now - 7 * day
  const since30 = now - 30 * day

  const [pageviews7, pageviews30, uniques, topPaths, referrers, countries, devices, vitals] = await Promise.all([
    get<{ n: number }>(event, "SELECT COUNT(*) AS n FROM analytics_events WHERE kind = 'pageview' AND created_at >= ?", [since7]),
    get<{ n: number }>(event, "SELECT COUNT(*) AS n FROM analytics_events WHERE kind = 'pageview' AND created_at >= ?", [since30]),
    all<{ consented: number, n: number }>(
      event,
      "SELECT consented, COUNT(DISTINCT visitor) AS n FROM analytics_events WHERE created_at >= ? GROUP BY consented",
      [since30],
    ),
    all<{ path: string, n: number }>(
      event,
      "SELECT path, COUNT(*) AS n FROM analytics_events WHERE kind = 'pageview' AND created_at >= ? GROUP BY path ORDER BY n DESC LIMIT 10",
      [since30],
    ),
    all<{ referrer_host: string, n: number }>(
      event,
      "SELECT referrer_host, COUNT(*) AS n FROM analytics_events WHERE kind = 'pageview' AND referrer_host != '' AND created_at >= ? GROUP BY referrer_host ORDER BY n DESC LIMIT 10",
      [since30],
    ),
    all<{ country: string, n: number }>(
      event,
      "SELECT country, COUNT(*) AS n FROM analytics_events WHERE kind = 'pageview' AND country != '' AND created_at >= ? GROUP BY country ORDER BY n DESC LIMIT 10",
      [since30],
    ),
    all<{ device: string, n: number }>(
      event,
      "SELECT device, COUNT(*) AS n FROM analytics_events WHERE kind = 'pageview' AND created_at >= ? GROUP BY device ORDER BY n DESC",
      [since30],
    ),
    all<{ metric: string, avg: number, max: number, n: number }>(
      event,
      `SELECT metric, COUNT(*) AS n, AVG(value) AS avg, MAX(value) AS max
         FROM analytics_events
        WHERE kind = 'vital' AND created_at >= ? AND value IS NOT NULL
        GROUP BY metric`,
      [since30],
    ),
  ])

  // Federated sites. Names come from the ingest endpoint (derived from the reporting origin); this layer
  // only groups them. `stale` is computed here rather than in the view so the rule is stated once: a
  // report older than seven days is stale: a site that has not reported in a week is broken, and a dashboard
  // showing last week's number as today's is a lie.
  const siteRows = await all<{
    site_name: string
    site_key: string
    last_day: string
    pageviews: number
    visitors: number
    days: number
    mode: string
  }>(
    event,
    `SELECT site_name,
            site_key,
            MAX(day) AS last_day,
            SUM(pageviews) AS pageviews,
            SUM(visitors) AS visitors,
            COUNT(*) AS days,
            -- how this site's most recent day arrived, so the UI can say what these numbers can and cannot
            -- know. Correlated on site_key: a global MAX(day) would mislabel every site except the newest one.
            (SELECT r2.mode FROM analytics_site_reports r2
              WHERE r2.site_key = analytics_site_reports.site_key
              ORDER BY r2.day DESC LIMIT 1) AS mode
       FROM analytics_site_reports
      WHERE day >= ?
      GROUP BY site_name, site_key
      ORDER BY pageviews DESC`,
    [new Date(since30).toISOString().slice(0, 10)],
  )

  // Detail for the most recent report per site. The ingest stores paths/referrers/vitals already, so the
  // read is a projection rather than a second write path.
  const detailRows = await all<{
    site_key: string
    day: string
    paths: string
    referrers: string
    devices: string
    countries: string
    vitals: string
  }>(
    event,
    `SELECT site_key, day, paths, referrers, devices, countries, vitals
       FROM analytics_site_reports
      WHERE day >= ?
      ORDER BY day DESC`,
    [new Date(since30).toISOString().slice(0, 10)],
  )

  const parseList = (raw: string) => {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.slice(0, 5) : []
    } catch {
      return []
    }
  }

  const latestBySite = new Map<string, Record<string, unknown>>()
  for (const row of detailRows) {
    if (latestBySite.has(row.site_key)) continue // rows are newest-first
    latestBySite.set(row.site_key, {
      day: row.day,
      paths: parseList(row.paths),
      referrers: parseList(row.referrers),
      devices: parseList(row.devices),
      countries: parseList(row.countries),
      vitals: (() => {
        try { return JSON.parse(row.vitals) } catch { return {} }
      })(),
    })
  }

  // Sites that report by beacon (no nightly job) keep their paths in analytics_site_paths, one row per path per
  // day. Merge those over the JSON list so the admin tab shows the same shape whichever way a site reported.
  const pathRows = await all(
    event,
    "SELECT site_key, day, path, hits FROM analytics_site_paths WHERE day >= ? ORDER BY day DESC, hits DESC",
    [new Date(now - 30 * day).toISOString().slice(0, 10)],
  )
  const beaconPaths = new Map<string, Array<{ label: string, count: number }>>()
  for (const row of pathRows) {
    if (!beaconPaths.has(row.site_key)) beaconPaths.set(row.site_key, [])
    const list = beaconPaths.get(row.site_key)!
    if (list.length < 20) list.push({ label: row.path, count: Number(row.hits) || 0 })
  }
  for (const [key, list] of beaconPaths) {
    const latest = latestBySite.get(key)
    if (latest && list.length) latest.paths = list
    else if (!latest) latestBySite.set(key, { day: null, paths: list, referrers: [], devices: [], countries: [], vitals: {} })
  }

  const STALE_DAYS = 7
  const staleBefore = new Date(now - STALE_DAYS * day).toISOString().slice(0, 10)
  const sites = siteRows.map((row) => ({
    name: row.site_name,
    key: row.site_key,
    lastDay: row.last_day,
    pageviews: Number(row.pageviews) || 0,
    visitors: Number(row.visitors) || 0,
    days: Number(row.days) || 0,
    // 'beacon' rows are counted per pageview in the browser: they can know pageviews and paths, never visitors.
    mode: row.mode === 'beacon' ? 'beacon' : 'report',
    stale: row.last_day < staleBefore,
    latest: latestBySite.get(row.site_key) ?? null,
  }))

  setHeader(event, 'Cache-Control', 'private, no-store')
  return {
    sites,
    window: { since7, since30, now },
    pageviews7: pageviews7?.n ?? 0,
    pageviews30: pageviews30?.n ?? 0,
    // one row per consent state: 0 = anonymous daily hash, 1 = consented cookie
    uniques: {
      consented: uniques.find((u) => Number(u.consented) === 1)?.n ?? 0,
      anonymous: uniques.find((u) => Number(u.consented) === 0)?.n ?? 0,
    },
    topPaths,
    referrers,
    countries,
    devices,
    // Average and maximum, not p75: SQLite has no percentile function and inventing one from MAX
    // would be a lie. The UI labels these as average and worst.
    vitals,
  }
})
