// Capture fresh screenshots of every live project into public/img/.
//
//   node scripts/capture-screenshots.mjs
//   SHOT_OUT=/tmp/shots node scripts/capture-screenshots.mjs    # prove it works without touching the repo
//
// Why this file was rewritten: it carried its own hardcoded list of URLs and three of them pointed at Netlify
// copies of sites that had long since moved (shop-tulu.netlify.app, credit-wizard-sh1r00-229.netlify.app,
// trading-bot-sh1r00-332.netlify.app). Two of those still answered 200 with an *older build* of the same site,
// and the third had gone 404 — so the script happily captured a stale page for two projects, wrote nothing for
// a third, and still printed "done" and exited 0. A screenshot tool that reports success while producing
// nothing is worse than no tool: it makes stale thumbnails look verified.
//
// Three changes, each fixing one of those:
//   1. URLs come from app/data/case-studies.json, the same file the site renders from, so a moved site is
//      fixed in one place. (This also picks up yieldgrid-research, which the old list silently omitted.)
//   2. A capture only counts if the page answered < 400, has a title, and wrote a PNG of plausible size.
//   3. Any failure is printed, counted, and the process exits 1 — the run cannot claim success having
//      captured nothing.
//
// File names are contractual: public/img/<slug>.png is referenced by the portfolio snapshot and by the hero
// and carousel components, so the two legacy names are kept via SLUG_ALIAS rather than renamed.
import { mkdirSync, statSync, existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const OUT = process.env.SHOT_OUT || 'public/img'
const MIN_BYTES = 20_000

// Legacy file names that the components and the database snapshot still point at. Anything not listed here
// uses its case-study slug unchanged.
// Every name the snapshot and the components actually ask for, checked against public/img:
//   - credit-wiz is published as credit-wizard.png
//   - money-conversion is published as trading-bot.png
//   - mehari-global is published as meti-site.png
const SLUG_ALIAS = {
  'credit-wiz': 'credit-wizard',
  'money-conversion': 'trading-bot',
  'mehari-global': 'meti-site',
}

const studies = JSON.parse(readFileSync('app/data/case-studies.json', 'utf8'))
const projects = studies
  .filter((s) => s.url)
  .map((s) => ({ file: SLUG_ALIAS[s.slug] ?? s.slug, url: s.url, name: s.title }))

mkdirSync(OUT, { recursive: true })

// Use the system Edge/Chrome (no Playwright browser download needed).
const browser = await chromium.launch({ channel: 'msedge' })

// Identify the capture as a probe. The portfolio's collector drops beacons whose user-agent carries
// `hermes-verify`; without it a capture run counts as a visit on all eight sites. Found the hard way: three
// runs of this script wrote 8 site reports and 8 path rows into the live dashboard on 2026-12-10, after the
// measurement probe had already been taught the same lesson.
const uaProbe = await browser.newPage()
await uaProbe.goto('about:blank')
const realUa = await uaProbe.evaluate(() => navigator.userAgent).catch(() => 'Mozilla/5.0')
await uaProbe.close()

const context = await browser.newContext({
  userAgent: `${realUa} hermes-verify`,
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
})
const page = await context.newPage()

const failures = []
for (const p of projects) {
  const path = `${OUT}/${p.file}.png`
  try {
    // One retry for a sleeping host: meti-site runs on Render and answers 503 while its instance boots.
    // That is a cold start, not a stale URL — and a screenshot tool that cannot tell the two apart sends
    // people to edit the wrong file.
    let res = await page.goto(p.url, { waitUntil: 'networkidle', timeout: 45_000 }).catch(() => null)
    let status = res?.status() ?? 0
    if (status === 0 || status >= 500) {
      console.log(`···  ${p.file.padEnd(20)} ${status || 'no response'} — retrying once in 15 s`)
      await page.waitForTimeout(15_000)
      res = await page.goto(p.url, { waitUntil: 'networkidle', timeout: 45_000 }).catch(() => null)
      status = res?.status() ?? 0
    }
    if (status >= 400) throw new Error(`HTTP ${status} — the site is not serving this URL`)
    await page.waitForTimeout(1800)

    const title = (await page.title()).trim()
    if (!title) throw new Error('page has no title — probably an error or empty page')

    await page.screenshot({ path })

    if (!existsSync(path)) throw new Error('screenshot was not written')
    const bytes = statSync(path).size
    if (bytes < MIN_BYTES) throw new Error(`screenshot is only ${bytes} bytes — too small to be a page`)

    console.log(`OK   ${p.file.padEnd(20)} ${status}  ${String(bytes).padStart(8)} B  ${title.slice(0, 46)}`)
  } catch (e) {
    const msg = String(e.message).split('\n')[0]
    failures.push(`${p.file}: ${msg}`)
    console.error(`FAIL ${p.file.padEnd(20)} ${msg}`)
  }
}

await browser.close()

console.log(`\n${projects.length - failures.length}/${projects.length} captured into ${OUT}`)
if (failures.length) {
  for (const f of failures) console.error(`  ✗ ${f}`)
  console.error('\nScreenshots are stale for those projects. Fix the URL in app/data/case-studies.json.\n')
  process.exit(1)
}
