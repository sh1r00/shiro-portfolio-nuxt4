import { caseStudies } from '~/data/caseStudies'

// One list, three locales. Slugs come from the same module the blog renders from, and live project
// ids from the same table the works section reads — so adding a project or a case study updates the
// sitemap without a second list to forget.
// The origin comes from runtime config, never a literal here: a second copy is how the sitemap and the
// canonical tags end up disagreeing after a domain change.
const LOCALES = ['en', 'es', 'am'] as const

function pathFor(path: string, locale: string): string {
  if (locale === 'en') return path
  return path === '/' ? `/${locale}` : `/${locale}${path}`
}

export default defineEventHandler(async (event) => {
  const origin = useRuntimeConfig(event).public.siteUrl as string
  // /work/<id> is deliberately absent: those pages are share hops that hand the visitor to the card
  // in the portfolio, and they carry `noindex`. Listing them while telling crawlers not to index them
  // is a contradiction — and their Open Graph tags work whether or not they are indexed.
  const paths = [
    '/',
    '/agent-skills',
    '/blog',
    ...caseStudies.map((c) => `/work/${c.slug}`),
  ]

  const urls = paths.flatMap((path) =>
    LOCALES.map((locale) => {
      const alternates = LOCALES
        .map((other) => `    <xhtml:link rel="alternate" hreflang="${other}" href="${origin}${pathFor(path, other)}"/>`)
        .join('\n')
      return `  <url>\n    <loc>${origin}${pathFor(path, locale)}</loc>\n${alternates}\n  </url>`
    }),
  ).join('\n')

  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`
})
