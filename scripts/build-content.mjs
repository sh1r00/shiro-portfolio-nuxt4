#!/usr/bin/env node
/**
 * build-content.mjs — compile the markdown sources into one JSON module.
 *
 * Why not `import body from './x.md?raw'`? That works in Vite but not in Nitro's Rollup pass, which
 * tries to open the literal filename "x.md?raw" and fails at build time. JSON imports work in both.
 *
 * Markdown stays the source of truth (editable, diffable, no escaping rules). This file is generated:
 * do not hand-edit `content.generated.json`.
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()

const DIRS = {
  blog: join(ROOT, 'app', 'data', 'blog'),
  caseStudies: join(ROOT, 'app', 'data', 'case-studies'),
  pages: join(ROOT, 'app', 'data', 'pages'),
}

const out = {}
for (const [key, dir] of Object.entries(DIRS)) {
  out[key] = {}
  if (!existsSync(dir)) continue
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
    const slug = file.replace(/\.md$/, '')
    const body = readFileSync(join(dir, file), 'utf8')
    if (!body.trim()) throw new Error(`${file} is empty`)
    out[key][slug] = body
  }
}

const target = join(ROOT, 'app', 'data', 'content.generated.json')
writeFileSync(target, `${JSON.stringify(out, null, 2)}\n`, 'utf8')

const counts = Object.entries(out).map(([k, v]) => `${k}: ${Object.keys(v).length}`).join(', ')
console.log(`content: ${counts} -> app/data/content.generated.json`)
