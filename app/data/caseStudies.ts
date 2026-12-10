import raw from './case-studies.json'

// The prose lives in case-studies.json, not here.
//
// Why: every claim on a project card also appears in that project's case study, and when the two lived in
// different files they drifted — a card still advertising a sitemap that had been fixed, a "heaviest page"
// superlative that was never true, a CLS figure contradicted by the table two files away. On 2026-12-10 a
// sweep re-measured all eight studies and had to correct several numbers twice for exactly this reason.
// Data in JSON, one entry per project, hand-edited; this file only gives it a type and two lookups.

export interface CaseStudyProblem {
  problem: string
  fix: string
}

export interface CaseStudy {
  slug: string
  title: string
  url: string
  host: string
  stack: string
  summary: string
  baseStart: string
  weaknesses: string[]
  fixes: string[]
  problems: CaseStudyProblem[]
  lessons: string[]
}

export const caseStudies: CaseStudy[] = raw as CaseStudy[]

export function caseStudyBySlug(slug: string) {
  return caseStudies.find((cs) => cs.slug === slug)
}

export function caseStudyForHost(hostname: string) {
  return caseStudies.find((cs) => hostname?.toLowerCase() === cs.host)
}
