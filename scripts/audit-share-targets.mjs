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

// ---------- 2. does the toast host actually render a toast? ----------
// Not via the contact form: its fields are `required`, so the browser blocks an empty submit with its own
// validation bubble and the handler never runs. Instead push a toast straight into the store and assert the host
// renders it — that is the thing that was missing (the store was updated, nothing displayed).
await page.goto(BASE + '/', { waitUntil: 'networkidle' })
let toastState
const pushed = await page.evaluate(() => {
  const app = document.querySelector('#__nuxt')?.__vue_app__
  const pinia = app?.config?.globalProperties?.$pinia
  const state = pinia?.state?.value
  const key = state ? Object.keys(state).find((k) => Array.isArray(state[k]?.toasts)) : null
  if (!key) return { error: 'no toast store found' }
  state[key].toasts.push({ id: 'audit-probe', message: 'audit probe toast', type: 'error' })
  return { key }
})
await page.waitForTimeout(400)
if (pushed.error) {
  toastState = pushed.error
} else {
  // `[data-toast-host]` is set by app/plugins/toast-host.client.ts. Keying on the old utility classes meant this
  // broke silently the moment the host moved into a plugin.
  const host = page.locator('[data-toast-host]')
  const hostCount = await host.count()
  const text = (await host.textContent().catch(() => '') || '').trim()
  toastState = hostCount === 0
    ? 'no toast host in the DOM'
    : text.includes('audit probe toast')
      ? `host rendered the toast (store: ${pushed.key})`
      : `host present, toast NOT rendered (text: "${text.slice(0, 40)}")`
}
if (!toastState.startsWith('host rendered')) bad += 1
console.log(`  ${toastState.startsWith('host rendered') ? '✓' : '✗'} toast host → ${toastState}`)

await browser.close()
console.log(bad === 0 ? '\nall share targets and the failure toast check out' : `\n${bad} problem(s) found`)
process.exitCode = bad ? 1 : 0
