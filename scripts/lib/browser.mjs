// One browser launch for every audit.
//
// The audits used to call chromium.launch() directly, which requires the exact Chromium build that this repo's
// Playwright version pins. That build lives in a machine-wide cache shared with every other project, and Playwright
// prunes "unused" builds when another repo installs its own — so installing browsers for TradingBot deleted the build
// these audits needed and all seven went red at once. That is an environment coupling, not a code defect.
//
// So: try the bundled browser first (fast, hermetic), then fall back to the system Chrome, then Edge. The audits only
// need a real engine with layout and JS — any of the three is honest for what they measure.

import { chromium } from 'playwright'

export async function launch(overrides = {}) {
  const attempts = [
    { label: 'bundled chromium', opts: {} },
    { label: 'system chrome', opts: { channel: 'chrome' } },
    { label: 'system edge', opts: { channel: 'msedge' } },
  ]
  let lastError
  for (const { label, opts } of attempts) {
    try {
      const browser = await chromium.launch({ ...opts, ...overrides })
      if (process.env.AUDIT_VERBOSE) console.log(`  browser: ${label}`)
      return browser
    } catch (error) {
      lastError = error
    }
  }
  console.error('  no browser could be launched:')
  console.error(`    ${lastError?.message?.split('\n')[0] || lastError}`)
  console.error('    fix: npx playwright install chromium   (or install Chrome/Edge)')
  process.exit(2)
}
