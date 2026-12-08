import { describe, it, expect } from 'vitest'
import { caseStudies } from '../../app/data/caseStudies'
import { caseStudyBodies } from '../../app/data/caseStudyBodies'
import { renderMarkdown } from '../../app/utils/renderMarkdown'

// The bodies are template literals in a TypeScript file, so a single unescaped backtick — or a `${`
// — turns the prose into code. That failure is invisible to `tsc` and to `vue-tsc`: the file parses
// as valid JavaScript and only explodes when the page is rendered, which in this repo means every
// /work/<slug> route 500s *during prerender*, where `failOnError: false` still reports a green build.
//
// Importing the module here is the cheap gate: if the literal is broken, this file cannot load.
describe('case study bodies', () => {
  it('imports without breaking the template literals', () => {
    expect(Object.keys(caseStudyBodies).length).toBeGreaterThan(0)
  })

  it('has a body for every case study', () => {
    for (const study of caseStudies) {
      expect(caseStudyBodies[study.slug], `missing body for ${study.slug}`).toBeTruthy()
    }
  })

  it('renders every body to HTML without throwing', () => {
    for (const study of caseStudies) {
      const html = renderMarkdown(caseStudyBodies[study.slug])
      expect(html.length, `${study.slug} produced an empty body`).toBeGreaterThan(400)
    }
  })

  it('leaks no unrendered markdown tables or interpolation', () => {
    for (const study of caseStudies) {
      const html = renderMarkdown(caseStudyBodies[study.slug])
      expect(html, `${study.slug} has raw table pipes`).not.toContain('|---')
      expect(html, `${study.slug} has an unresolved template expression`).not.toContain('${')
    }
  })

  it('renders ordered and unordered lists', () => {
    expect(renderMarkdown('1. first\n2. second')).toContain('<ol>')
    expect(renderMarkdown('- first\n- second')).toContain('<ul>')
  })

  it('renders pipe tables as real tables', () => {
    const withTable = caseStudies
      .map((s) => [s.slug, caseStudyBodies[s.slug]] as const)
      .filter(([, body]) => /^\|.*\|$/m.test(body))
    expect(withTable.length).toBeGreaterThan(0)
    for (const [slug, body] of withTable) {
      expect(renderMarkdown(body), `${slug} table did not render`).toContain('<table>')
    }
  })
})
