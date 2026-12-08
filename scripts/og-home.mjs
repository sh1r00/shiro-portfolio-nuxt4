#!/usr/bin/env node
/**
 * og-home.mjs — the homepage Open Graph image is a real screenshot of the site.
 *
 *   PORT=3211 npm run dev
 *   npm run og:home
 *
 * 1200×630 is the size every platform accepts for og:image / summary_large_image.
 * The file is committed; regeneration is manual, so CI never needs a browser.
 */
import { chromium } from 'playwright'

const BASE = (process.env.AUDIT_BASE || 'http://localhost:3211').replace(/\/$/, '')
const OUT = 'public/img/og-home.png'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 60000 })
// the hero runs a reveal animation; give it time to land on its resting state
await page.waitForTimeout(1500)
await page.screenshot({ path: OUT })
await browser.close()

console.log(`wrote ${OUT} (1200×630) from ${BASE}/`)
