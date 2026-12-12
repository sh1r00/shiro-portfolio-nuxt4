#!/usr/bin/env node
/**
 * button-audit.mjs — does every control on the homepage actually do something, at phone size and at desktop?
 *
 * The report was "none of the shared buttons work or aren't clickable". Desktop Chromium disagreed, which means
 * the failure is either viewport-specific (touch, small screen, hover-only effects) or control-specific. So this
 * drives real Chromium twice — a 390x844 touch device and a 1280x800 desktop — and taps each control, asserting
 * an observable consequence rather than trusting that a click "landed".
 *
 * Playwright is already a dependency (the measurement scripts use it), so this adds no install surface.
 *
 * Usage: node scripts/button-audit.mjs [url]
 */
import { devices } from 'playwright'
import { launch } from './lib/browser.mjs'

const PAGE_URL = argvUrl()

function argvUrl() {
  const a = process.argv.slice(2).filter((x) => !x.startsWith('-'))
  return a[0] || 'https://shiro-portfolio.rasisg.workers.dev/'
}

const results = []

function record(viewport, control, ok, detail) {
  results.push({ viewport, control, ok, detail })
}

async function audit(page, label, { touch }) {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle' })

  const tap = async (locator) => {
    if (touch) await locator.tap({ timeout: 4000 })
    else await locator.click({ timeout: 4000 })
  }

  // 1. hero CTA — View My Work
  try {
    const cta = page.locator('a:has-text("View My Work")').first()
    await tap(cta)
    await page.waitForTimeout(600)
    const hash = new URL(page.url()).hash
    record(label, 'hero → "View My Work"', hash.includes('work'), `url hash now "${hash || '(none)'}"`)
  } catch (e) {
    record(label, 'hero → "View My Work"', false, e.message.split('\n')[0].slice(0, 90))
  }

  // 2. hero CTA — Get In Touch
  try {
    const cta = page.locator('a:has-text("Get In Touch")').first()
    await tap(cta)
    await page.waitForTimeout(600)
    const hash = new URL(page.url()).hash
    record(label, 'hero → "Get In Touch"', hash.includes('contact'), `url hash now "${hash || '(none)'}"`)
  } catch (e) {
    record(label, 'hero → "Get In Touch"', false, e.message.split('\n')[0].slice(0, 90))
  }

  await page.goto(PAGE_URL, { waitUntil: 'networkidle' })

  // 3. dark mode toggle
  try {
    const before = await page.evaluate(() => document.documentElement.getAttribute('class') || '')
    const btn = page.locator('button[aria-label*="Dark" i], button:has-text("Dark")').first()
    await tap(btn)
    await page.waitForTimeout(500)
    const after = await page.evaluate(
      () => (document.documentElement.getAttribute('class') || '') + (document.documentElement.getAttribute('data-theme') || ''),
    )
    record(label, 'dark-mode toggle', after !== before || /dark/.test(after), `html state "${after.slice(0, 40)}"`)
  } catch (e) {
    record(label, 'dark-mode toggle', false, e.message.split('\n')[0].slice(0, 90))
  }

  // 4. language switch → Español
  try {
    const before = await page.evaluate(() => document.documentElement.lang)
    const btn = page.locator('button[aria-label*="Español"], button:has-text("Español")').first()
    await tap(btn)
    await page.waitForTimeout(1200)
    const after = await page.evaluate(() => document.documentElement.lang)
    record(label, 'language → Español', after !== before, `html lang "${before}" → "${after}"`)
  } catch (e) {
    record(label, 'language → Español', false, e.message.split('\n')[0].slice(0, 90))
  }

  await page.goto(PAGE_URL, { waitUntil: 'networkidle' })

  // 5. carousel next
  try {
    const status = page.locator('[aria-live]').first()
    const before = (await status.textContent())?.trim()
    await tap(page.locator('button[aria-label*="Next screenshot"]').first())
    await page.waitForTimeout(700)
    const after = (await status.textContent())?.trim()
    record(label, 'carousel → next', before !== after, `"${before}" → "${after}"`)
  } catch (e) {
    record(label, 'carousel → next', false, e.message.split('\n')[0].slice(0, 90))
  }

  // 6. "View more" expander
  try {
    const counter = page.locator('.expandable-count').first()
    const before = (await counter.textContent())?.trim()
    await tap(page.locator('button:has-text("View more")').first())
    await page.waitForTimeout(700)
    const after = (await counter.textContent())?.trim()
    record(label, '"View more"', before !== after, `counter "${before}" → "${after}"`)
  } catch (e) {
    record(label, '"View more"', false, e.message.split('\n')[0].slice(0, 90))
  }

  // 7. share control — must produce something visible on every platform
  try {
    await page.evaluate(() => {
      // simulate the locked-down case so the fallback path is exercised, not the happy one
      try {
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
      } catch {}
      try {
        Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
      } catch {}
    })
    const share = page.locator('.project-card-share').first()
    await tap(share)
    await page.waitForTimeout(500)
    const panel = await page.locator('.project-card-share-panel').count()
    const toast = await page.locator('[role="status"], [role="alert"]').count()
    record(label, 'share (no clipboard, no sheet)', panel > 0 || toast > 0, `panel=${panel} toast=${toast}`)
  } catch (e) {
    record(label, 'share (no clipboard, no sheet)', false, e.message.split('\n')[0].slice(0, 90))
  }

  // 8. mobile nav menu (only where it exists)
  if (touch) {
    try {
      const menu = page.locator('button[aria-label*="navigation menu" i]').first()
      const before = await menu.getAttribute('aria-expanded')
      await tap(menu)
      await page.waitForTimeout(500)
      const after = await menu.getAttribute('aria-expanded')
      record(label, 'mobile nav toggle', before !== after, `aria-expanded "${before}" → "${after}"`)
    } catch (e) {
      record(label, 'mobile nav toggle', false, e.message.split('\n')[0].slice(0, 90))
    }
  }
}

const browser = await launch()

// phone, with touch
const phone = await browser.newContext({ ...devices['iPhone 13'] })
await audit(await phone.newPage(), 'phone 390x844', { touch: true })
await phone.close()

// desktop
const desk = await browser.newContext({ viewport: { width: 1280, height: 800 } })
await audit(await desk.newPage(), 'desktop 1280x800', { touch: false })
await desk.close()

await browser.close()

console.log(`\nbutton-audit: ${PAGE_URL}\n`)
const pad = (s, n) => String(s).padEnd(n)
for (const r of results) {
  console.log(`  ${r.ok ? '✓' : '✗'} ${pad(r.viewport, 18)} ${pad(r.control, 34)} ${r.detail}`)
}
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} controls did something observable`)
if (failed.length) {
  console.log(`\nFAILED:`)
  for (const f of failed) console.log(`  · [${f.viewport}] ${f.control} — ${f.detail}`)
}
process.exitCode = failed.length ? 1 : 0
