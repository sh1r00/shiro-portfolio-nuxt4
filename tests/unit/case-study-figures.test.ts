import { describe, it, expect } from 'vitest'
import { caseStudies } from '../../app/data/caseStudies'
import { caseStudyBodies } from '../../app/data/caseStudyBodies'

// A project card and its case study are two files that state the same numbers. They drifted: a card kept
// advertising a sitemap that had been fixed, another carried a CLS figure its own table contradicted, a third
// called itself "the heaviest page of the eight" when it was nowhere near. Every one of those was found by a
// human reading two files side by side, hours after publishing.
//
// The rule this test enforces is the one /hire already lives under: a number on the card must appear in the
// study it links to. Not "must be true" — nothing automated can decide that — but "must not exist in only one
// of the two places", which is the shape every drift takes.
//
// The comparison is unit- and spacing-insensitive ("0.142s" == "**0.142 s**"), and covers the figure shapes
// that have actually drifted here: decimals, thousands-separated bytes, numbers with units, and dates.
const FIGURE_PATTERNS = [
  /\b\d+\.\d{2,}\b/g, // 0.142 · 0.0035 · 18.736
  /\b\d{1,3}(?:,\d{3})+\b/g, // 5,600 · 12,547
  /\b\d+(?:\.\d+)?\s?(?:KB|MB|GB|ms|seconds?|URLs?|requests?|pages?|characters?)\b/g, // 439ms · 27 URLs
  /\b\d+(?:\.\d+)?\s?-\s?URLs?\b/g, // 302-URL sitemap
  /\b\d{4}-\d{2}-\d{2}\b/g, // 2026-12-10
]

// Commas and whitespace go from both sides: "5,600 KB", "5600KB" and "**5,600 KB**" are one claim, and the
// card table and the study table phrase the same number differently ("46 requests" vs "| Requests | 46 |").
const norm = (s: string) => s.replace(/\*\*|`/g, '').replace(/[\s,]/g, '').toLowerCase()

// The comparison is on the NUMBER, not its phrasing. A figure is kept when its numeric core is distinctive
// enough to mean something (a decimal, or at least two digits) — a bare "5" appears everywhere and would make
// this test pass by coincidence, which is the same failure as a check that never fires.
function figures(text: string): string[] {
  const out = new Set<string>()
  for (const re of FIGURE_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const raw = m[0].trim()
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) { out.add(raw); continue } // keep dates whole
      const core = raw.match(/^\d[\d,]*(?:\.\d+)?/)?.[0]
      if (!core) continue
      const digits = core.replace(/\D/g, '')
      if (!core.includes('.') && digits.length < 2) continue
      out.add(core)
    }
  }
  return [...out]
}

// Everything a visitor reads on the card.
function cardText(cs: (typeof caseStudies)[number]): string {
  return [
    cs.summary,
    cs.baseStart,
    ...cs.weaknesses,
    ...cs.fixes,
    ...cs.lessons,
    ...cs.problems.flatMap((p) => [p.problem, p.fix]),
  ].join('\n')
}

describe('card figures appear in their study', () => {
  it('has a body and a card for every study', () => {
    expect(caseStudies.length).toBeGreaterThan(0)
    for (const cs of caseStudies) expect(caseStudyBodies[cs.slug], `no body for ${cs.slug}`).toBeTruthy()
  })

  it('never states a figure on the card that the study does not contain', () => {
    const problems: string[] = []

    for (const cs of caseStudies) {
      const study = norm(caseStudyBodies[cs.slug])
      const missing = figures(cardText(cs)).filter((f) => !study.includes(norm(f)))
      if (missing.length) {
        problems.push(`${cs.slug}: card claims ${missing.map((m) => `"${m}"`).join(', ')} — not in the study`)
      }
    }

    expect(problems, `\n${problems.join('\n')}\n\nA figure that exists in one file and not the other is how a published claim goes stale.\n`).toEqual([])
  })

  it('found figures at all, so a silent extraction failure cannot pass this suite', () => {
    const total = caseStudies.reduce((n, cs) => n + figures(cardText(cs)).length, 0)
    // If the patterns stop matching (a data format change), this test would otherwise pass vacuously.
    expect(total).toBeGreaterThan(20)
  })
})
