import { caseStudies } from '~/data/caseStudies'
import { blogPosts } from '~/data/blogPosts'

// Two kinds of page, and the sitemap now says which is which.
//
// LOCALISED pages have chrome translated into three languages, so each gets three URLs with hreflang
// alternates that are actually true.
//
// ENGLISH-ONLY pages — case studies, blog posts — have no translations. Emitting /es/ and /am/ copies
// of English prose would be three URLs competing for one document, and hreflang would be claiming
// translations that do not exist. They are listed once.
const LOCALES = ['en', 'es', 'am'] as const

function pathFor(path: string, locale: string): string {
  if (locale === 'en') return path
  return path === '/' ? `/${locale}` : `/${locale}${path}`
}

export default defineEventHandler(async (event) => {
  const origin = useRuntimeConfig(event).public.siteUrl as string

  const localised = ['/', '/agent-skills']

  // /work/<id> (numeric) is deliberately absent: those are share hops that carry `noindex`.
  const englishOnly = [
    '/case-studies',
    '/hire',
    '/method',
    '/blog',
    ...blogPosts.map((p) => `/blog/${p.slug}`),
    ...caseStudies.map((c) => `/work/${c.slug}`),
  ]

  const localisedUrls = localised.flatMap((path) =>
    LOCALES.map((locale) => {
      const alternates = LOCALES
        .map((other) => `    <xhtml:link rel="alternate" hreflang="${other}" href="${origin}${pathFor(path, other)}"/>`)
        .join('\n')
      return `  <url>\n    <loc>${origin}${pathFor(path, locale)}</loc>\n${alternates}\n  </url>`
    }),
  )

  const englishUrls = englishOnly.map((path) => `  <url>\n    <loc>${origin}${path}</loc>\n  </url>`)

  const urls = [...localisedUrls, ...englishUrls].join('\n')

  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`
})
