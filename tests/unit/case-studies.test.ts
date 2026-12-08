import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { caseStudies } from '../../app/data/caseStudies'

// CaseStudy.thumbnail duplicates portfolio_items.thumbnail, because /work/<slug> is prerendered and
// cannot read the database at build time. That duplication is a drift risk, so it gets a gate: the
// most common failure is a renamed or deleted image, and it fails here instead of silently shipping
// a card with the fallback image.
describe('case studies', () => {
  it('every thumbnail file exists under public/', () => {
    for (const cs of caseStudies) {
      const path = resolve(process.cwd(), 'public', cs.thumbnail.replace(/^\//, ''))
      expect(existsSync(path), `${cs.slug} points at ${cs.thumbnail}, which does not exist`).toBe(true)
    }
  })

  it('slugs are unique and URL-safe', () => {
    const slugs = caseStudies.map((c) => c.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9-]+$/)
  })

  it('every case study has the fields the project page renders', () => {
    for (const cs of caseStudies) {
      expect(cs.title.length).toBeGreaterThan(0)
      expect(cs.summary.length).toBeGreaterThan(40)
      expect(cs.url).toMatch(/^https:\/\//)
      expect(Array.isArray(cs.problems)).toBe(true)
    }
  })
})
