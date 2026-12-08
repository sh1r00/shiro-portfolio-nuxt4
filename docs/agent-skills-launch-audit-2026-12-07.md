# Agent-skills launch + portfolio audit — 2026-12-07

Scope: the new `/agent-skills` landing page and the home page it was embedded into.
Method: Playwright driving system Chrome at **390×844** and **1440×900**, light **and** dark, against
the Nuxt dev server (SSR markup is identical to production; **performance numbers are not** — see §5).
Every count below is printed with its denominator.

## 1. What was measured

| Check | Instrument | Denominator |
|---|---|---|
| Contrast (WCAG 1.4.3) | per text node: `getComputedStyle` colour + nearest opaque background, relative-luminance ratio | **218 nodes** home · **122** landing, × light/dark × 2 widths |
| Tap targets (WCAG 2.5.8 AA = 24×24) | `getBoundingClientRect` on every `a`/`button` | 55–63 visible home · 14–21 landing |
| Alt text | `document.images` | **24 images** (home), 0 (landing) |
| Accessible names | text content / `aria-label` on every `a`/`button` | 63 home · 21 landing |
| Heading order | `h1…h6` sequence | 59 headings home · 18 landing |
| Horizontal overflow | `scrollWidth − innerWidth` | both widths, both pages |
| Meta / sharing | `<meta>`, `<link rel=canonical|alternate>`, JSON-LD | both pages |
| Vertical budget | `offsetHeight`, `getBoundingClientRect` | 390 and 1440 |
| Console | `page.on('console'|'pageerror')` | 4 page loads |

## 2. Results — what passes

- **0 console errors** on 4 page-loads (2 pages × 2 widths), light and dark.
- **0 missing or empty `alt`** across 24 images.
- **0 unnamed interactive elements** (63 home / 21 landing).
- **1 `h1` per page, 0 skipped heading levels** (59 and 18 headings).
- **0 horizontal overflow** at 390 px and 1440 px.
- Canonical **present** on both pages; **4 `hreflang`** alternates each.
- Skip link present; `<main>` singular; the 11 `<header>`/`<footer>` elements on each page are
  article-scoped (11 cards + the page chrome) — **not** a landmark defect. Checked before writing it up.
- **Landing page contrast: 0 failures of 122 nodes, light and dark.**
- Bundle: **439 kB JS / 80 kB CSS** raw, largest chunk 152 kB.

## 3. Findings (open unless stated)

| # | Finding | Measurement | Effort |
|---|---|---|---|
| 1 | **No shareable Open Graph card** — `useLocaleHead` emits `og:locale` + alternates (4 tags) and nothing else: **no `og:title`, `og:description`, `og:image`, `twitter:card`**. Corrected 2026-12-07 after the measurement script counted them: the original "0 og tags" was imprecise. | 0 card tags of 4 og tags | S |
| 2 | **No `sitemap.xml` and no `robots.txt`** — both 404 on the dev server; no SEO module in `nuxt.config.ts`. The new page is reachable only by nav. | HTTP 404 × 2 | S |
| 3 | **No structured data** — 0 `application/ld+json` blocks. A portfolio can carry `Person` + `ItemList`. | 0 | S |
| 4 | **The one CTA on the landing page does nothing** — `marketplaceUrl: "#"` renders a *disabled* "Coming soon" button. Until Agensi is live there is no conversion path. | 1 disabled button | S |
| 5 | **3 tap targets below WCAG 2.2 AA 24×24** — footer GitHub 20×20, Email 20×20, "Status" 42×20. (`Admin` is 24×30 and passes.) | 3 of 55–63 | S |
| 6 | **8 contrast failures on home** — the skill numerals `01`…`08` at **4.13:1** vs 4.5 required (11.2 px). | 8 of 218 | S |
| 7 | **English product copy inside `/es` and `/am` without `lang="en"`** — the page chrome is translated (verified: "Skills en venta", "Cómo están hechos" serve), the 11 blurbs stay English. A screen reader will read them with Spanish/Amharic phonetics. | 11 blurbs × 2 locales | S |
| 8 | **The section pushes Contact 17 screens down on mobile** — home is **15,421 px** tall; `#agent-skills` is **3,337 px** (22 % of the page); `#contact` starts at 14,367 px. Desktop: 11,851 px / 1,342 px / 10,781 px (12 screens). | mobile + desktop | M |
| 9 | **Nothing is prerendered** — `preset: 'cloudflare_module'`, `prerender.failOnError` set but **no routes list**; `.output/public` contains no `index.html`, so every route renders per request on a Worker. | 0 prerendered files | M |
| 10 | **No credibility bridge** between the products and the portfolio — the packs are the gates that ran on the projects above, and the page never says so. | copy decision | S |

## 4. False positives, named

- **Carousel captions read 1.09–1.15:1.** They sit in a `from-black/60` gradient over an `<img>`
  (`OScreenshotsCarousel.vue:112-120`). The measurement walks parents for an opaque
  `background-color`, finds the page surface, and reports a ratio that is not the one a reader sees.
  Six of the twelve dark-mode "failures" are this; the real ratio depends on the photo.
- **`footer: 12` / `header: 12`.** Article-scoped landmarks from the 11 cards, not page-level ones.

## 5. Not measured, and why

- **Lighthouse / LCP / TBT.** The build target is `cloudflare_module`; `.output/server/index.mjs`
  cannot run under Node (`ERR_UNSUPPORTED_ESM_URL_SCHEME: cloudflare:`), so there is no local
  production preview. Dev-server timings would be meaningless. Run Lighthouse against the deployed
  Worker after the next deploy.
- **Real device / screen reader.** Emulated viewports only; no VoiceOver/TalkBack pass.
- **Offline / PWA installability.** Not exercised.

## 6. What I would do, in order

1. **OG + Twitter card** (1,2) — the page exists to be shared; without it a link is naked.
2. **sitemap.xml + robots.txt** (2) — five lines of Nitro route; makes the page findable.
3. **Give the CTA somewhere to go** (4) — a mailto or "notify me" beats a disabled button.
4. **Trim the home section to 3–6 cards + "see all 11"** (8) — recovers ~2,000 px of mobile scroll.
5. **Move "Why buy a skill instead of a prompt" above the grid** (copy, no new component) — the
   argument should precede the catalogue.
6. **Tap targets + numerals** (5,6) — two token/padding changes.
7. **`lang="en"` on the blurb** (7) — one attribute, fixes pronunciation without pretending the
   product copy is translated.
8. **Prerender the marketing routes** (9) — cheapest TTFB win on Workers.

## 7. Status — what closed, and what the numbers say now

All eleven plan tasks landed. Final measurement, same instrument, same two viewports, light + dark:

| Check | Audit (before) | Now |
|---|---|---|
| OG/Twitter tags | 0 card tags (4 og:locale only) | **13** on both pages, `og:image` absolute |
| `sitemap.xml` / `robots.txt` | 404 / 404 | **200 / 200**, 30 URLs (10 paths x 3 locales) |
| JSON-LD | 0 | **1** per page (`Person`, `ItemList` of 11) |
| Disabled CTAs on the landing page | 1 | **0** — enquiry form + 12 mailto links |
| Tap targets < 24x24 | 4 home / 5 landing | **0 / 0** |
| Home contrast failures | 9 (8 real) | **1** — the carousel caption over a photo, i.e. the false positive in §4 |
| `#agent-skills` height, mobile | 3,337 px | **858 px** |
| Home page height, mobile | 15,421 px | **13,016 px** (Contact 14,367 -> 11,944) |
| Card tiers at 1440 | n/a | **395 / 292 / 230 px** (showcase > live > templates) |
| Prerendered pages | 0 | **9** (`/agent-skills`, `/blog`, 7 posts) |
| Console errors | 0 | **0** |

Findings and where each closed:

| # | Finding | Closed by |
|---|---|---|
| 1 | No shareable card | T1 `17ee449` — og:title/description/image + twitter:card, homepage image is a screenshot of the site |
| 2 | No sitemap / robots | T2 `156751d` |
| 3 | No structured data | T10 `9a8d1d7` |
| 4 | Disabled CTA | T3 `86abf61` — enquiry form composes a mailto; packs get "Email me about this pack" |
| 5 | 3 tap targets < 24x24 | T6 `883d4ab` |
| 6 | 8 numerals at 4.13:1 | T6 `883d4ab` |
| 7 | English copy without `lang` on /es + /am | T6 `883d4ab` (12 `lang="en"` in /es HTML) |
| 8 | Section pushes Contact 17 screens down | T4 `fa44a30` — 1 / 3 / 5 featured with the rest behind View more |
| 9 | Nothing prerendered | T8 `f6cc002` — 9 English static routes; `/` intentionally still SSR (DB-driven) |
| 10 | No credibility bridge | T9 `29bf4f0` — excerpt + "these are the gates that ran on the projects above" |

Additions beyond the original findings, from the user's answers:

- **Per-project sharing** (T7 `270d388`): `/work/<id>` carries that project's screenshot as `og:image`
  and hands the visitor to `/#work-<id>`, scrolled and ringed. The share control is a sibling of the
  card link, not a child — a button inside an anchor is invalid HTML.
- **Two CTAs** (T3): services enquiry now, notify-me parked in `TODO.md` until payments exist.

Corrections to this document, kept rather than deleted:

- §3 finding 1 originally said "no OG tags at all". There were 4 (`og:locale` + alternates from
  `useLocaleHead`). The finding was "no card tags". Caught by the measurement script in T0.
- §3 finding 2 and the plan said 9 case studies; there are **7**. The sitemap and prerender both read
  `app/data/caseStudies`, so neither inherited the miscount.
