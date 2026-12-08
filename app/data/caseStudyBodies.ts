import content from './content.generated.json'

// Case-study bodies are markdown files under app/data/case-studies/, compiled into JSON by
// `npm run content` (wired into prebuild and predev).
//
// They used to be template literals in this module, which cost a whole afternoon: one unescaped
// backtick closed the literal, the prose became code, every /work/<slug> page returned 500 at render
// time, tsc passed, and prerender.failOnError: false reported a green build while all eight pages
// were missing from the output. Markdown files cannot fail that way.
export const caseStudyBodies: Record<string, string> = content.caseStudies
