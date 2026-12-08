#!/usr/bin/env node
/**
 * render-resume.mjs — rebuild every resume PDF from its HTML source.
 *
 *   npm run render:resume
 *
 * Why it lives in the repo and not next to the PDFs: ESM module resolution follows THIS FILE's
 * location, not the working directory, so a copy in D:/Documents/resumes cannot see Playwright.
 * (A junction also failed — MSYS mangles the target path.) The sources stay in the resumes folder;
 * this only reads them and writes the PDFs back.
 *
 * Browser is system Chrome (`channel: 'chrome'`), so there is no 150 MB Chromium download.
 *
 * Three documents, three jobs:
 *   -print     hand-out / attachment: 1 page, QR, mark. 8.5pt, tight margins.
 *   RMikael-Resume-2026       email / detailed: 2 pages.
 *   -1page     ATS / job portals: 1 page, no image, no QR — parsers cannot read either.
 */
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'

const DIR = 'D:/Documents/resumes'

const jobs = [
  ['RMikael-Resume-2026-print.html', 'RMikael-Resume-2026-print.pdf', { top: '10mm', right: '11mm', bottom: '9mm', left: '11mm' }],
  ['RMikael-Resume-2026.html', 'RMikael-Resume-2026.pdf', { top: '13mm', right: '14mm', bottom: '12mm', left: '14mm' }],
  ['RMikael-Resume-2026-1page.html', 'RMikael-Resume-2026-1page.pdf', { top: '12mm', right: '14mm', bottom: '12mm', left: '14mm' }],
  ['Resume-TODO.html', 'Resume-TODO.pdf', { top: '16mm', right: '16mm', bottom: '15mm', left: '16mm' }],
]

const browser = await chromium.launch({ channel: 'chrome' })
for (const [src, out, margin] of jobs) {
  const input = `${DIR}/${src}`
  if (!existsSync(input)) {
    console.log(`skip (missing source): ${src}`)
    continue
  }
  const page = await browser.newPage()
  await page.goto(`file:///${input}`, { waitUntil: 'load' })
  await page.emulateMedia({ media: 'print' })
  await page.pdf({ path: `${DIR}/${out}`, format: 'Letter', printBackground: true, margin })
  const px = await page.evaluate(() => document.body.scrollHeight)
  console.log(`${out}  (content ${px}px)`)
  await page.close()
}
await browser.close()
