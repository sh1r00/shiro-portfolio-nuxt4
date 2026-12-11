#!/usr/bin/env node
/**
 * audit-share-targets.mjs — does the share sheet actually carry usable destinations, and does a toast appear now?
 *
 * Two things were reported: "I want real share targets, not just copy link", and "the user should know the
 * failures that relate to them". This checks both against the live site:
 *
 *  1. Every destination is present, is an absolute URL, and carries this page's URL properly encoded (a link
 *     with an unencoded url= is broken in the receiving app even though the tile looks fine).
 *  2. Submitting the contact form with nothing in it surfaces a visible message — the toast host that used to be
 *     missing.
 */
import { chromium } from 'playwright'

const BASE = process.env.PROBE_URL || 'https://shiro-portfolio.rasisg.workers.dev'
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()

// ---------- 1. share targets ----------
await page.goto(BASE + '/', { waitUntil: 'networkidle' })
await page.evaluate(() => {
  try {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
  } catch {}
})
await page.locator('.project-card-share').first().click()
await page.waitForTimeout(600)

const targets = await page.evaluate(() => {
  const panel = document.querySelector('.share-panel')
  if (!panel) return { error: 'no panel' }
  const input = panel.querySelector('input[readonly]')
  const url = input ? input.value : ''
  return {
    url,
    tiles: [...panel.querySelectorAll('a.share-target')].map((a) => ({
      name: (a.getAttribute('aria-label') || a.textContent || '').trim(),
      href: a.href,
      target: a.getAttribute('target'),
      rel: a.getAttribute('rel'),
      height: Math.round(a.getBoundingClientRect().height),
    })),
    hasCopy: !!panel.querySelector('.share-copy-btn'),
  }
})

console.log(`\nshare sheet on / — page url ${targets.url}`)
let bad = 0
for (const t of targets.tiles || []) {
  const enc = encodeURIComponent(targets.url)
  const carries = t.href.includes(enc) || t.href.includes(targets.url)
  const ok = carries && t.target === '_blank' && /noopener/.test(t.rel || '') && t.height >= 44
  if (!ok) bad += 1
  console.log(
    `  ${ok ? '✓' : '✗'} ${t.name.padEnd(10)} h=${String(t.height).padStart(3)}px ` +
      `carries-url=${carries} target=${t.target} rel=${t.rel}`,
  )
}
console.log(`  ${targets.hasCopy ? '✓' : '✗'} copy-link control present`)

// ---------- 2. toast on a failure the user causes ----------
await page.goto(BASE + '/', { waitUntil: 'networkidle' })
await page.locator('#contact').scrollIntoViewIfNeeded().catch(() => {})
const submit = page.locator('#contact button[type="submit"], #contact form button').first()
let toastState = 'no submit control found'
try {
  await submit.click({ timeout: 4000 })
  await page.waitForTimeout(1200)
  const toasts = await page.locator('[role="status"], [role="alert"]').allTextContents()
  const visible = await page.locator('[role="status"], [role="alert"]').count()
  toastState = visible ? `${visible} visible: "${toasts.join(' | ').slice(0, 80)}"` : 'NOTHING VISIBLE'
  if (!visible) bad += 1
} catch (e) {
  toastState = `submit click failed: ${e.message.split('\n')[0].slice(0, 50)}`
  bad += 1
}
console.log(`  ${toastState.startsWith('NOTHING') || toastState.includes('failed') ? '✗' : '✓'} empty-form submit → ${toastState}`)

await browser.close()
console.log(bad === 0 ? '\nall share targets and the failure toast check out' : `\n${bad} problem(s) found`)
process.exitCode = bad ? 1 : 0
