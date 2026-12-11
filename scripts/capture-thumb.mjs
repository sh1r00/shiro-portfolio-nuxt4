#!/usr/bin/env node
/**
 * capture-thumb.mjs — re-take a portfolio thumbnail from the live site.
 *
 * The YieldGrid thumbnail was captured with its cookie consent modal open, which covered the middle third of the
 * page — the portfolio was advertising a client's site with a dialog in the way. Every other thumbnail has the same
 * risk every time a site changes.
 *
 * This opens the URL, answers the consent dialog if one is present (the modal is *dismissed* rather than
 * force-hidden, so the capture is a state a real visitor can reach), waits for the page to settle, and writes a
 * 1280×800 PNG to match the other thumbnails.
 *
 * Usage:
 *   node scripts/capture-thumb.mjs <url> <out.png> [--wait 1500]
 *
 * Then regenerate the WebP ladder: npm run gen:images
 */
import { chromium } from 'playwright'

const args = process.argv.slice(2)
const positional = args.filter((a) => !a.startsWith('--'))
const waitFlag = args.indexOf('--wait')
const settle = waitFlag >= 0 ? Number(args[waitFlag + 1]) || 1500 : 1500

if (positional.length < 2) {
  console.log('usage: node scripts/capture-thumb.mjs <url> <out.png> [--wait 1500]')
  process.exit(1)
}
const [url, out] = positional

const browser = await chromium.launch()
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
  // A consent banner that respects Do Not Track or a prior choice may not appear at all; this makes the capture
  // deterministic without hiding anything the visitor would see.
  locale: 'en-US',
  timezoneId: 'America/New_York',
})
const page = await ctx.newPage()
await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 })
await page.waitForTimeout(settle)

// Answer consent if it is up. Ordered from the least-permissive choice that still closes the dialog.
const consentLabels = [/necessary only/i, /reject all/i, /decline/i, /accept all/i, /^accept$/i, /^ok$/i, /got it/i, /close/i]
let dismissed = 'no consent dialog found'
for (const label of consentLabels) {
  const button = page.getByRole('button', { name: label }).first()
  if ((await button.count()) === 0) continue
  try {
    await button.click({ timeout: 2500 })
  } catch {
    continue
  }
  // wait for the dialog to actually leave the screen before capturing
  await page
    .waitForFunction(
      (re) => ![...document.querySelectorAll('[role="dialog"], aside, [class*="consent" i]')].some((el) => {
        const r = el.getBoundingClientRect()
        return r.width > 200 && r.height > 80 && new RegExp(re, 'i').test(el.textContent || '')
      }),
      label.source,
      { timeout: 5000 },
    )
    .catch(() => {})
  dismissed = `clicked "${label.source}"`
  break
}

await page.waitForTimeout(600)
await page.screenshot({ path: out, type: 'png' })
const size = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))

await browser.close()
console.log(`capture: ${url}`)
console.log(`  consent: ${dismissed}`)
console.log(`  wrote ${out} at ${size.w}×${size.h}`)
console.log('  next: npm run gen:images')
