import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { caseStudies } from '../../app/data/caseStudies'
import snapshot from '../../app/data/portfolio.snapshot.json'

// The database owns a project's thumbnail; `npm run sync:portfolio` exports it to
// app/data/portfolio.snapshot.json so prerendered pages can use it without a database at build time.
// These tests guard the seam: a stale snapshot, a missing file, or a case study with no row.
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

describe('portfolio snapshot', () => {
  it('has a row for every case study', () => {
    for (const cs of caseStudies) {
      const row = snapshot.items.find((item) => norm(item.title) === norm(cs.title))
      expect(row, `no portfolio_items row matches case study "${cs.title}" — run npm run sync:portfolio`).toBeTruthy()
    }
  })

  it('every thumbnail it references exists under public/', () => {
    for (const item of snapshot.items) {
      if (!item.thumbnail) continue
      const path = resolve(process.cwd(), 'public', item.thumbnail.replace(/^\//, ''))
      expect(existsSync(path), `${item.title} -> ${item.thumbnail} does not exist`).toBe(true)
    }
  })

  it('was generated recently enough to trust', () => {
    const generated = Date.parse(snapshot.generatedAt)
    expect(Number.isNaN(generated)).toBe(false)
    // A snapshot older than a year means the sync step has been skipped; the data may still be
    // correct, but it should not pass silently forever.
    const ageDays = (Date.now() - generated) / 86_400_000
    expect(ageDays).toBeLessThan(365)
  })
})

describe('case studies', () => {
  it('slugs are unique and URL-safe', () => {
    const slugs = caseStudies.map((c) => c.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9-]+$/)
  })

  it('have the fields the project page renders', () => {
    for (const cs of caseStudies) {
      expect(cs.title.length).toBeGreaterThan(0)
      expect(cs.summary.length).toBeGreaterThan(40)
      expect(cs.url).toMatch(/^https:\/\//)
      expect(Array.isArray(cs.problems)).toBe(true)
    }
  })
})
