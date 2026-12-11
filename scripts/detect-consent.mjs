#!/usr/bin/env node
/**
 * detect-consent.mjs — which portfolio project sites currently put a consent dialog on screen?
 *
 * A thumbnail captured while one of these was open advertises the site with a modal across it, which is how the
 * YieldGrid card shipped. Detection is objective: a visible fixed/sticky box of real size whose text talks about
 * cookies or consent, before anything is clicked.
 */
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'

const snapshot = JSON.parse(readFileSync('app/data/portfolio.snapshot.json', 'utf8'))
const list = Array.isArray(snapshot)
  ? snapshot
  : snapshot.projects || snapshot.works || Object.values(snapshot).find(Array.isArray) || []

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
const page = await ctx.newPage()

const flagged = []
for (const project of list) {
  const url = project.url || project.href
  const title = project.title || project.name || url
  if (!url || !/^https?:/.test(url)) continue
  let verdict = 'clean'
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 })
    await page.waitForTimeout(1200)
    const hit = await page.evaluate(() => {
      const COOKIE = /cookie|consent|privacy|gdpr|accept all|necessary only/i
      for (const el of document.querySelectorAll('div,aside,section,dialog,[role="dialog"]')) {
        const r = el.getBoundingClientRect()
        if (r.width < 200 || r.height < 80) continue
        const cs = getComputedStyle(el)
        const fixed = cs.position === 'fixed' || cs.position === 'sticky'
        if (!fixed) continue
        const text = (el.textContent || '').trim()
        if (text.length > 40 && COOKIE.test(text)) {
          return { covers: Math.round(((r.width * r.height) / (innerWidth * innerHeight)) * 100), text: text.slice(0, 50) }
        }
      }
      return null
    })
    if (hit) {
      verdict = `CONSENT OVERLAY (~${hit.covers}% of viewport): "${hit.text.replace(/\s+/g, ' ')}"`
      flagged.push(title)
    }
  } catch (e) {
    verdict = `unreachable: ${e.message.split('\n')[0].slice(0, 40)}`
  }
  console.log(`  ${verdict === 'clean' ? '✓' : '✗'} ${String(title).padEnd(28)} ${verdict}`)
}

await browser.close()
console.log(`\n${flagged.length ? `at risk: ${flagged.join(', ')}` : 'no project site shows a consent overlay on load'}`)
