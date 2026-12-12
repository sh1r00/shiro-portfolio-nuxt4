#!/usr/bin/env node
/**
 * probe-hybrid-desktop.mjs — the device class that reports touch AND a mouse.
 *
 * Chrome on a touchscreen laptop (or Windows "tablet mode" off) reports `pointer: coarse` while `hover: hover`
 * is also true. Sending those to `navigator.share()` is what produced "I click Share on desktop and nothing
 * happens, and then the card link doesn't work either": the sheet never settles, so the promise stays pending,
 * nothing is logged, and the interaction keeps the click.
 *
 * Two devices, both with the share API present:
 *   A. touch laptop  → hasTouch true, isMobile false (pointer coarse + hover hover) — must NOT use the sheet
 *   B. phone         → iPhone 13 (coarse + hover none) — may use the sheet
 *
 * Both must leave the page responsive: after the share click, the card link must still open.
 */
import { devices } from 'playwright'
import { launch } from './lib/browser.mjs'

const URL = process.env.PROBE_URL || 'https://shiro-portfolio.rasisg.workers.dev/'
const browser = await launch()

async function run(label, contextOptions) {
  const ctx = await browser.newContext(contextOptions)
  const page = await ctx.newPage()
  await page.goto(URL, { waitUntil: 'networkidle' })

  const env = await page.evaluate(() => ({
    coarse: matchMedia('(pointer: coarse)').matches,
    noHover: matchMedia('(hover: none)').matches,
    hasShare: typeof navigator.share === 'function',
  }))

  // make a pending-but-never-settling share() the worst case: the race must still hand control back
  await page.evaluate(() => {
    try {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: () => new Promise(() => {}), // never resolves — exactly the reported failure
      })
    } catch {}
    try {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
    } catch {}
  })

  await page.locator('.project-card-share').first().scrollIntoViewIfNeeded()
  await page.locator('.project-card-share').first().click({ timeout: 5000 })
  await page.waitForTimeout(2200) // longer than the 1500ms race
  // The panel is its own molecule (MSharePanel) and its classes moved when the share targets were added —
  // `.share-close` is the current one. A test naming a stale class reports a working control as dead.
  const panel = await page.locator('[role="dialog"].share-panel, .project-card-share-slot [role="dialog"]').count()

  // The panel legitimately covers the card, so close it before testing the link — otherwise the click is
  // obscured and the probe reports a dead link that is really a dialog doing its job.
  let closed = 'n/a'
  if (panel > 0) {
    try {
      await page.locator('.share-close').first().click({ timeout: 3000 })
      await page.waitForTimeout(300)
      closed = (await page.locator('.share-panel').count()) === 0 ? 'closed' : 'STILL OPEN'
    } catch (e) {
      closed = `close failed: ${e.message.split('\n')[0].slice(0, 40)}`
    }
  }

  // the page must still be interactive afterwards
  let stillWorks
  try {
    const popup = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null)
    await page.locator('.project-card-hit').first().click({ timeout: 5000 })
    const p = await popup
    stillWorks = p ? 'link opened' : 'LINK STILL DEAD'
  } catch (e) {
    stillWorks = `LINK STILL DEAD (${e.message.split('\n')[0].slice(0, 40)})`
  }

  console.log(
    `${label.padEnd(14)} coarse=${String(env.coarse).padEnd(5)} hover:none=${String(env.noHover).padEnd(5)} ` +
      `share=${String(env.hasShare).padEnd(5)} → panel=${panel} ${panel > 0 ? 'RESPONDED' : 'NOTHING'} · ` +
      `panel ${closed} · ${stillWorks}`,
  )
  await ctx.close()
}

await run('touch laptop', { viewport: { width: 1536, height: 900 }, hasTouch: true, isMobile: false })
await run('phone', { ...devices['iPhone 13'] })

await browser.close()
