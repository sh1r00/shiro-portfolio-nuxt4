// Shared figure extraction for the claims tests.
//
// A "figure" here means a number a reader would take as a measurement or a count, in any of the shapes these
// files actually use:
//   0.142 · 0.0035 · 18.736      decimals (and decimals glued to a unit, "0.142s")
//   5,600 · 12,547               thousands-separated
//   439ms · 27 URLs · 46 requests· 888 characters
//   302-URL
//   2026-12-10                   dates, kept whole
//   302 · 888                    bare three-or-more digit counts
//
// Two deliberate exclusions: a bare one- or two-digit number with no unit ("5", "11 months") is too common to
// prove anything and would let the suite pass by coincidence; and the comparison is on the numeric core, so
// "46 requests" on a card and "| Requests | 46 |" in a study count as the same claim.
export const FIGURE_PATTERNS = [
  /\b\d+\.\d{1,}/g, // one or more decimals; no trailing boundary, so "0.142s" counts as "0.142"
  /\b\d{1,3}(?:,\d{3})+\b/g,
  /\b\d+(?:\.\d+)?\s?(?:KB|MB|GB|ms|s|seconds?|URLs?|requests?|pages?|characters?)\b/g,
  /\b\d+(?:\.\d+)?\s?-\s?URLs?\b/g,
  /\b\d{4}-\d{2}-\d{2}\b/g,
  /\b\d{3,}\b/g, // bare counts: 302 pages, 888 characters
]

export const norm = (s: string) => s.replace(/\*\*|`/g, '').replace(/[\s,]/g, '').toLowerCase()

export function figures(text: string): string[] {
  const out = new Set<string>()
  for (const re of FIGURE_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const raw = m[0].trim()
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        out.add(raw)
        continue
      }
      const core = raw.match(/^\d[\d,]*(?:\.\d+)?/)?.[0]
      if (!core) continue
      if (!core.includes('.') && core.replace(/\D/g, '').length < 2) continue
      out.add(core)
    }
  }
  return [...out]
}

/** Figures in `claimed` that do not appear in `truth`. */
export function missingFrom(claimed: string, truth: string): string[] {
  const haystack = norm(truth)
  return figures(claimed).filter((f) => !haystack.includes(norm(f)))
}
