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

  // The data now lives in case-studies.json and is cast to the interface, so TypeScript can no longer catch a
  // missing field at the seam — this test is the gate that replaced the compiler. It asserts the contract the
  // project page renders against, not current values.
  it('have the fields the project page renders', () => {
    for (const cs of caseStudies) {
      for (const field of ['slug', 'title', 'url', 'host', 'stack', 'summary', 'baseStart'] as const) {
        expect(String(cs[field] ?? '').trim().length, `${cs.slug}: ${field} is empty`).toBeGreaterThan(0)
      }
      expect(cs.url, `${cs.slug}: url must be absolute`).toMatch(/^https:\/\//)
      expect(new URL(cs.url).host, `${cs.slug}: host field disagrees with its url`).toBe(cs.host)
      expect(cs.summary.length, `${cs.slug}: summary is too short to say anything`).toBeGreaterThan(40)
    }
  })

  it('never leaves a rendered section empty', () => {
    for (const cs of caseStudies) {
      for (const field of ['weaknesses', 'fixes', 'lessons'] as const) {
        expect(Array.isArray(cs[field]), `${cs.slug}: ${field} must be an array`).toBe(true)
        expect(cs[field].length, `${cs.slug}: ${field} is empty`).toBeGreaterThan(0)
        for (const line of cs[field]) expect(line.trim().length, `${cs.slug}: blank entry in ${field}`).toBeGreaterThan(0)
      }
      expect(cs.problems.length, `${cs.slug}: problems is empty`).toBeGreaterThan(0)
      for (const p of cs.problems) {
        expect(p.problem.trim().length, `${cs.slug}: a problem has no description`).toBeGreaterThan(0)
        expect(p.fix.trim().length, `${cs.slug}: problem "${p.problem.slice(0, 30)}…" has no fix`).toBeGreaterThan(0)
      }
    }
  })

  // Every card states when its numbers were taken. An undated measurement is the thing that decays into a
  // stale claim without anyone noticing.
  it('dates the measurement line on every card', () => {
    for (const cs of caseStudies) {
      expect(cs.baseStart, `${cs.slug}: baseStart carries no date`).toMatch(/\d{4}-\d{2}-\d{2}/)
    }
  })
})
