import { all } from '../../../utils/db'
import { caseStudyBySlug } from '~/data/caseStudies'

// Live vitals for one project.
//
// The URL is looked up in the database by the slug's title — never taken from the query string — so
// this endpoint cannot be used to make the server fetch an arbitrary host.
export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store')

  const slug = String(getRouterParam(event, 'slug') || '')
  const cs = caseStudyBySlug(slug)
  if (!cs) throw createError({ statusCode: 404, statusMessage: 'Unknown project' })

  const rows = await all<{ url: string }>(
    event,
    'SELECT url FROM portfolio_items WHERE title = ? LIMIT 1',
    [cs.title],
  )
  const url = rows[0]?.url
  if (!url) throw createError({ statusCode: 404, statusMessage: 'Project has no live URL' })

  const started = Date.now()
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    })
    return {
      ok: res.ok,
      status: res.status,
      ms: Date.now() - started,
      checkedAt: new Date().toISOString(),
      url,
    }
  } catch (e: any) {
    // A dead third party is information, not an error: report it as such and let the page say so.
    return {
      ok: false,
      status: 0,
      ms: Date.now() - started,
      checkedAt: new Date().toISOString(),
      url,
      reason: e?.name === 'TimeoutError' ? 'timeout' : 'unreachable',
    }
  }
})
