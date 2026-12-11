#!/usr/bin/env node
/**
 * audit-toast-host.mjs — can every kind of page actually show a toast?
 *
 * A toast written to the store with nothing rendering it is the silent failure this whole thread started with: the
 * contact form told the visitor nothing and the console stayed empty. The host lives in a client plugin precisely so
 * that this cannot depend on which page you are on, and this checks that claim on a route of each kind — including
 * a prerendered /work/* page, whose CSP limit made a layout-mounted host impossible.
 *
 * Method: push a toast straight into the Pinia store (the same call `toast.error()` makes) and assert the rendered
 * live region contains that text. Then dismiss it and assert it disappears.
 *
 * Usage: node scripts/audit-toast-host.mjs [base-url]
 */
import { chromium } from 'playwright'

const BASE = (process.argv.slice(2).find((a) => !a.startsWith('-')) || 'https://shiro-portfolio.rasisg.workers.dev').replace(/\/$/, '')
const ROUTES = [
  { path: '/', kind: 'homepage (SSR)' },
  { path: '/work/shop-tulu', kind: 'case study (prerendered)' },
  { path: '/hire', kind: 'hire (prerendered)' },
  { path: '/agent-skills', kind: 'agent skills (prerendered)' },
  { path: '/blog', kind: 'blog index (prerendered)' },
]

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
let failures = 0

console.log(`\ntoast host — ${BASE}\n`)

for (const route of ROUTES) {
  await page.goto(BASE + route.path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(250)

  const pushed = await page.evaluate(() => {
    const app = document.querySelector('#__nuxt')?.__vue_app__
    const pinia = app?.config?.globalProperties?.$pinia
    const state = pinia?.state?.value
    const key = state ? Object.keys(state).find((k) => Array.isArray(state[k]?.toasts)) : null
    if (!key) return { error: 'no toast store' }
    state[key].toasts.push({ id: 90001, message: 'audit toast', type: 'error', duration: 0 })
    return { ok: true }
  })
  await page.waitForTimeout(350)

  const host = page.locator('[data-toast-host]')
  const hostCount = await host.count()
  const text = ((await host.textContent().catch(() => '')) || '').trim()
  const rendered = text.includes('audit toast')

  // and it must be dismissible
  let dismissed = false
  if (rendered) {
    await host.locator('button[aria-label="Dismiss"]').first().click({ timeout: 3000 }).catch(() => {})
    await page.waitForTimeout(300)
    dismissed = !(((await host.textContent().catch(() => '')) || '').includes('audit toast'))
  }

  const ok = pushed.ok && hostCount > 0 && rendered && dismissed
  if (!ok) failures += 1
  console.log(
    `  ${ok ? '✓' : '✗'} ${route.kind.padEnd(28)} ${route.path.padEnd(20)} ` +
      (pushed.error ? pushed.error : `host=${hostCount} rendered=${rendered} dismissed=${dismissed}`),
  )
}

await browser.close()
console.log(`\n${failures === 0 ? 'every route can show a toast' : `${failures} route(s) where a toast would vanish`}`)
process.exitCode = failures ? 1 : 0
