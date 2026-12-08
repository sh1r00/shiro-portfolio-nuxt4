import { caseStudies } from '~/data/caseStudies'
import snapshot from '~/data/portfolio.snapshot.json'

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

export type PortfolioRow = {
  id: number
  title: string
  url: string
  thumbnail: string | null
  kind: string
  sortOrder: number
}

/** The database's view of one project, as exported by `npm run sync:portfolio`. */
export function projectRowFor(title: string): PortfolioRow | undefined {
  return (snapshot.items as PortfolioRow[]).find((row) => norm(row.title) === norm(title))
}

/**
 * The canonical URL for a project.
 *
 * A project that has a case study gets /work/<slug> — a real page with content. One that does not
 * (YieldGrid today) keeps the numeric URL, which server/middleware/work-routes.ts answers with the
 * UA split: tags for crawlers, a 302 to the card for humans.
 */
export function projectPath(work: { id: number | string, title: string }): string {
  const match = caseStudies.find((c) => norm(c.title) === norm(work.title))
  return match ? `/work/${match.slug}` : `/work/${work.id}`
}

/** Absolute og:image for a project, falling back to the site card when it has no screenshot. */
export function projectImage(title: string, siteUrl: string): string {
  const thumb = projectRowFor(title)?.thumbnail
  if (!thumb) return `${siteUrl}/img/og-home.png`
  return /^https?:\/\//.test(thumb) ? thumb : `${siteUrl}${thumb}`
}
