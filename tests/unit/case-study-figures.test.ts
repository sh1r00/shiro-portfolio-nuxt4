import { describe, it, expect } from 'vitest'
import { caseStudies } from '../../app/data/caseStudies'
import { caseStudyBodies } from '../../app/data/caseStudyBodies'
import { hireProof } from '../../app/data/hireProof'
import { figures, missingFrom } from './figure-text'

// A project card and its case study are two files that state the same numbers, and they drifted: a card kept
// advertising a sitemap that had been fixed, another carried a CLS figure its own table contradicted, a third
// called itself "the heaviest page of the eight" when it was nowhere near. Every one of those was found by a
// human reading two files side by side, hours after publishing.
//
// The rule: a number stated anywhere a visitor reads it must also exist in the study it refers to. Not "must be
// true" — nothing automated can decide that — but "must not exist in only one of the two places", which is the
// shape every drift takes.
//
// It cannot catch a number that is wrong in both places. That is what `npm run measure` and the dated
// measurement line on each card are for.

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

describe('project cards', () => {
  it('have a body for every study', () => {
    expect(caseStudies.length).toBeGreaterThan(0)
    for (const cs of caseStudies) expect(caseStudyBodies[cs.slug], `no body for ${cs.slug}`).toBeTruthy()
  })

  it('never state a figure their study does not contain', () => {
    const problems = caseStudies
      .map((cs) => {
        const missing = missingFrom(cardText(cs), caseStudyBodies[cs.slug])
        return missing.length
          ? `${cs.slug}: card claims ${missing.map((m) => `"${m}"`).join(', ')} — not in the study`
          : null
      })
      .filter((x): x is string => Boolean(x))

    expect(problems, `\n${problems.join('\n')}\n\nA figure that exists in one file and not the other is how a published claim goes stale.\n`).toEqual([])
  })

  it('were actually parsed, so a broken extractor cannot pass this suite', () => {
    const total = caseStudies.reduce((n, cs) => n + figures(cardText(cs)).length, 0)
    expect(total).toBeGreaterThan(20)
  })
})

describe('/hire proof', () => {
  // The recruiter page is the most exposed surface of all: four cards, each with one headline number, read by
  // someone deciding whether to talk to me. hireProof.ts says every number there appears in the matching case
  // study — this is the assertion that keeps that true.
  it('quotes no figure its study does not contain', () => {
    expect(hireProof.length).toBeGreaterThan(0)

    const problems = hireProof
      .map((p) => {
        const body = caseStudyBodies[p.slug]
        expect(body, `/hire links to ${p.slug}, which has no case study body`).toBeTruthy()
        const claimed = `${p.metric} . ${p.metricLabel}`
        const missing = missingFrom(claimed, body ?? '')
        return missing.length
          ? `/hire → ${p.slug}: claims ${missing.map((m) => `"${m}"`).join(', ')} — not in the study`
          : null
      })
      .filter((x): x is string => Boolean(x))

    expect(problems, `\n${problems.join('\n')}\n\n/hire may only quote numbers a visitor can verify in the study.\n`).toEqual([])
  })

  it('quotes at least one figure per card, so the check is not vacuous', () => {
    for (const p of hireProof) {
      const claimed = figures(`${p.metric} . ${p.metricLabel}`)
      expect(claimed.length, `/hire card for ${p.slug} states no checkable figure ("${p.metric}")`).toBeGreaterThan(0)
    }
  })

  it('links to studies that exist', () => {
    const slugs = new Set(caseStudies.map((c) => c.slug))
    for (const p of hireProof) expect(slugs.has(p.slug), `/hire links to unknown study ${p.slug}`).toBe(true)
  })
})
