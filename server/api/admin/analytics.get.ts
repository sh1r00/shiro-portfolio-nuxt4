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

  setHeader(event, 'cache-control', 'no-store')
  return {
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
