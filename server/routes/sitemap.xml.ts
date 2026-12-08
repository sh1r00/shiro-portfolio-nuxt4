import { all } from '../utils/db'
import { caseStudies } from '~/data/caseStudies'

// One list, three locales. Slugs come from the same module the blog renders from, and live project
// ids from the same table the works section reads — so adding a project or a case study updates the
// sitemap without a second list to forget.
const ORIGIN = 'https://shiro-portfolio-nuxt4.rasisg.workers.dev'
const LOCALES = ['en', 'es', 'am'] as const

function pathFor(path: string, locale: string): string {
  if (locale === 'en') return path
  return path === '/' ? `/${locale}` : `/${locale}${path}`
}

export default defineEventHandler(async (event) => {
  let workIds: number[] = []
  try {
    const rows = await all<{ id: number }>(
      event,
      `SELECT id FROM portfolio_items WHERE kind = 'live' ORDER BY sort_order ASC`,
    )
    workIds = rows.map((r) => r.id)
  } catch {
    // A DB hiccup must not take the sitemap down with it — static routes still ship.
    workIds = []
  }

  const paths = [
    '/',
    '/agent-skills',
    '/blog',
    ...caseStudies.map((c) => `/blog/${c.slug}`),
    ...workIds.map((id) => `/work/${id}`),
  ]

  const urls = paths.flatMap((path) =>
    LOCALES.map((locale) => {
      const alternates = LOCALES
        .map((other) => `    <xhtml:link rel="alternate" hreflang="${other}" href="${ORIGIN}${pathFor(path, other)}"/>`)
        .join('\n')
      return `  <url>\n    <loc>${ORIGIN}${pathFor(path, locale)}</loc>\n${alternates}\n  </url>`
    }),
  ).join('\n')

  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`
})
