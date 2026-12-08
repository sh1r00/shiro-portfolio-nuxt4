import { caseStudies } from '~/data/caseStudies'

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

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
