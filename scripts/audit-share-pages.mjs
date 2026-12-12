#!/usr/bin/env node
/**
 * audit-share-pages.mjs — the same share test on every page that has a share control.
 *
 * The homepage card and the /agent-skills pack card use different components, and for a while they used different
 * share implementations — so a fix on one page said nothing about the other. This walks both, forces the
 * worst case (a `navigator.share` that never settles, plus no clipboard) and requires a visible response from
 * each: a panel, a toast, or an inline field. Silence is a failure.
 */
import { errors } from 'playwright'
import { launch } from './lib/browser.mjs'
const BASE = process.env.PROBE_URL || 'https://shiro-portfolio.rasisg.workers.dev'
const PAGES = [
  { path: '/', label: 'homepage cards', selector: '.project-card-share' },
  { path: '/agent-skills', label: 'agent-skill packs', selector: '.pack-share' },
]

const browser = await launch()
let failures = 0

for (const target of PAGES) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 80)))
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 80)}`))

  await page.goto(BASE + target.path, { waitUntil: 'networkidle' })

  const controls = await page.locator(target.selector).count()
  if (!controls) {
    console.log(`  ✗ ${target.label.padEnd(20)} no controls matched ${target.selector}`)
    failures += 1
    await ctx.close()
    continue
  }

  // worst case: the sheet never settles and the clipboard is unavailable
  await page.evaluate(() => {
    try {
      Object.defineProperty(navigator, 'share', { configurable: true, value: () => new Promise(() => {}) })
    } catch {}
    try {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
    } catch {}
  })

  const first = page.locator(target.selector).first()
  await first.scrollIntoViewIfNeeded()
  let response = 'NOTHING'
  try {
    await first.click({ timeout: 5000 })
    await page.waitForTimeout(2200) // past the 1500 ms race
    const panel = await page.locator('.project-card-share-panel, [role="dialog"], input[readonly]').count()
    const toast = await page.locator('[role="status"], [role="alert"]').count()
    response = panel + toast > 0 ? `responded (panel=${panel} toast=${toast})` : 'NOTHING'
  } catch (e) {
    response = `click failed: ${e.message.split('\n')[0].slice(0, 50)}`
  }

  const ok = response.startsWith('responded')
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${target.label.padEnd(20)} ${controls} control(s) · ${response}${errors.length ? ` · console: ${errors.join(' | ')}` : ''}`)
  await ctx.close()
}

await browser.close()
console.log(`\n${failures === 0 ? 'all share controls respond' : `${failures} page(s) with a silent share control`}`)
process.exitCode = failures ? 1 : 0
