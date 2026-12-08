import { all } from '../utils/db'
import { caseStudyBySlug, caseStudies } from '~/data/caseStudies'

// URL policy for project pages, in one place:
//
//   /blog/<slug>   -> 301 /work/<slug>   (the case study moved to the project URL)
//   /work/<id>     -> 301 /work/<slug>   (legacy share links; only when a case study exists)
//   /work/<id>     -> 302 /#work-<id>    (no case study: humans land on the card)
//   /work/<id>     -> 200 card tags       (no case study: crawlers need the per-project OG tags)
//
// The last two are the UA split. It is only needed here: everywhere else the redirect target carries
// the same tags, so a plain 301 is safe for bots and humans alike.
const CRAWLER = /facebookexternalhit|Twitterbot|LinkedInBot|Slackbot|WhatsApp|TelegramBot|Discordbot|Pinterestbot|Googlebot|bingbot|DuckDuckBot|Applebot|AhrefsBot|SemrushBot|Embedly|Iframely/i

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

function slugForTitle(title: string): string | null {
  return caseStudies.find((c) => norm(c.title) === norm(title))?.slug ?? null
}

export default defineEventHandler(async (event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') return

  const { pathname } = getRequestURL(event)

  const blog = /^\/blog\/([a-z0-9-]+)\/?$/.exec(pathname)
  if (blog) {
    const slug = blog[1] ?? ''
    // Only redirect something that exists, so a typo still 404s instead of landing on a project.
    if (caseStudyBySlug(slug)) return sendRedirect(event, `/work/${slug}`, 301)
    return
  }

  const work = /^\/work\/(\d+)\/?$/.exec(pathname)
  if (!work) return

  const id = Number(work[1])

  let row: { title: string, thumbnail: string | null, url: string } | undefined
  try {
    const rows = await all<{ title: string, thumbnail: string | null, url: string }>(
      event,
      'SELECT title, thumbnail, url FROM portfolio_items WHERE id = ?',
      [id],
    )
    row = rows[0]
  } catch {
    // A DB hiccup must not turn a share link into a 500 — fall through to the card redirect.
  }

  if (!row) return

  const slug = slugForTitle(row.title)
  if (slug) return sendRedirect(event, `/work/${slug}`, 301)

  const ua = getRequestHeader(event, 'user-agent') || ''
  if (!CRAWLER.test(ua)) return sendRedirect(event, `/#work-${id}`, 302)

  // No case study, and a crawler is asking: answer with the tags this project's card needs.
  const siteUrl = (useRuntimeConfig(event).public.siteUrl as string) || ''
  const image = row.thumbnail
    ? (/^https?:\/\//.test(row.thumbnail) ? row.thumbnail : `${siteUrl}${row.thumbnail}`)
    : `${siteUrl}/img/og-home.png`
  const title = `${row.title} — shiro`

  setHeader(event, 'content-type', 'text/html; charset=utf-8')
  setHeader(event, 'x-robots-tag', 'noindex')

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${title}</title>
<meta name="description" content="${row.title} — a project by shiro.">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${row.title} — a project by shiro.">
<meta property="og:image" content="${image}">
<meta property="og:url" content="${siteUrl}/work/${id}">
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0;url=/#work-${id}">
</head><body><p><a href="${row.url}">${row.title}</a> · <a href="/#work-${id}">See it in the portfolio</a></p></body></html>`
})
