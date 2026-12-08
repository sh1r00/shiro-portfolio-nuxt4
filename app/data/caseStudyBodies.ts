/**
 * Long-form, blog-style bodies for each case study (rendered as markdown via
 * \`renderMarkdown\`). Kept separate from the structured \`caseStudies.ts\` data so
 * the narrative prose and code snippets can be as long as they need to be.
 *
 * The renderer (\`app/utils/renderMarkdown.ts\`) supports headings, paragraphs,
 * fenced code blocks, inline code, bold, links, and unordered lists. It does
 * NOT render images, so these bodies intentionally contain no image markdown.
 */
export const caseStudyBodies: Record<string, string> = {
  'kphone-marketing': `
kPhone Marketing is an AI campaign generator that carries one idea through keyword research → audience personas → content → an editable campaign, then charges per generation with a credit balance. The interesting engineering here was never the AI — the model call is a single function. The interesting part was the *plumbing* that keeps a multi-locale, monetized, split-stack app honest when the incentives are stacked against you.

The app started as a client-rendered SPA on Netlify, with a **separate Hapi.js backend**, a MongoDB Atlas store, and a pay-per-generation credit model backed by Stripe credit packs. The first milestone was a working research → content pipeline, and from there every feature that followed — i18n, auth, billing — was bolted onto that skeleton.

## The split-stack gotcha that shipped a broken build

The frontend is Nuxt 4; the API is a **separate Hapi.js sub-package** with its own \`package.json\` and \`"type": "commonjs"\`. The very first Render deploy shipped clean, then a later one 500'd on \`bcryptjs\`:

\`\`\`bash
Error: Cannot find module 'bcryptjs'
\`\`\`

The root \`package.json\` listed the dependency, but Render builds from the **sub-package**. Backend dependencies that only lived in the root manifest were silently dropped on the deploy host. The fix was mechanical but easy to get wrong twice:

\`\`\`jsonc
// hapi-server/package.json — backend deps live HERE, not the root
{
  "type": "commonjs",
  "engines": { "node": ">=20" },
  "dependencies": {
    "@hapi/hapi": "^21",
    "bcryptjs": "^2.4.3",
    "joi": "^17",
    "mongodb": "^6",
    "stripe": "^16",
    "@sentry/node": "^8"
  }
}
\`\`\`

The deeper lesson is that a monorepo-in-spirit-but-not-in-tooling has no single source of truth for "what runs where". The root manifest and the sub-package manifest drift, and the drift only surfaces as a 500 in production.

## The campaign pipeline, end to end

The actual product flow is a sequence of gated steps, each one spending from the user's credit balance and each one feeding the next. The backend routes are thin Hapi handlers that validate, debit, call the model, and persist:

\`\`\`js
// hapi-server/src/routes/campaign.js (CommonJS, trimmed)
const Joi = require('joi')

const campaignPayload = Joi.object({
  idea: Joi.string().min(3).max(200).required(),
  step: Joi.string().valid('keywords', 'personas', 'content', 'campaign').required(),
  locale: Joi.string().valid('en', 'es', 'am').default('en'),
})

async function runGeneration(request, h) {
  const { idea, step } = request.payload
  const credits = await getCredits(request.auth.credentials.id)
  if (credits < COST[step]) return h.response({ error: 'insufficient_credits' }).code(402)

  const result = await generate({ idea, step, locale: request.payload.locale })
  await debitCredits(request.auth.credentials.id, COST[step])
  await saveStep(request.auth.credentials.id, step, result)
  return result
}
\`\`\`

What surprised me was how little of the code is "AI". The model call is a thin wrapper over OpenAI with a few prompt templates; roughly three-quarters of the backend is auth, validation, credit accounting, and persistence — the unglamorous parts that decide whether people actually get billed correctly and stay logged in.

## hreflang that looked correct but did nothing

Three locales (en/es/am) with \`prefix_except_default\`. Setting \`baseUrl\` plus locale \`language\`/\`iso\` in config produced **zero** \`hreflang\` links — the config alone emits nothing. You also have to merge \`useLocaleHead({ seo: true })\` in \`app.vue\`:

\`\`\`ts
const { locale } = useI18n()
const i18nHead = useLocaleHead({ dir: true, lang: true, seo: true })
useHead(() => ({
  htmlAttrs: { lang: locale.value },
  link: (i18nHead.value?.link ?? []) as any[],
  meta: (i18nHead.value?.meta ?? []) as any[],
}))
\`\`\`

Then a related crash: non-default locale pages (\`/es/\`, \`/am/\`) threw an infinite redirect in the navigation guard. Root cause was a stack of \`detectBrowserLanguage\` left truthy **plus** hand-added \`/es → /es/\` redirect routeRules. The definitive fix is \`detectBrowserLanguage: false\` and ISR-only routeRules, no hand-written redirects.

## A validation bug that blocked sign-ups

Individual accounts sent \`workspaceName: ""\`, and the Joi schema rejected empty strings on a field that should only matter for workspace accounts:

\`\`\`js
workspaceName: Joi.string().allow('').min(2).max(100).optional(),
\`\`\`

One line, but it silently blocked an entire account tier. The same class of bug showed up in the credit accounting — a race between "check balance" and "debit balance" that could let a user run one generation on an empty balance. The fix was a single atomic update with a \`$gte\` guard on the balance rather than read-then-write.

## What I'd do differently

I'd start with the Hapi backend and the Nuxt frontend in a real monorepo workspace from day one, so dependency placement stops being a deploy-time lottery. I'd also add a smoke test that boots the API on Render's Node version and makes one authenticated, credit-consuming request — the current test coverage is thin exactly where the money moves. And I'd treat \`detectBrowserLanguage: false\` as a launch gate instead of discovering it through a redirect loop.

## Key takeaways

- The expensive bugs are the silent ones — verify output with counts (\`grep -c\`), not presence checks.
- \`ssr: false\` is one-way: opt app routes out, never content routes in.
- Keep manifests for split stacks in one place, or the deploy host will pick the wrong one for you.
- Billing logic needs atomic, conditional writes — read-then-write is a race, not a safeguard.
`,
  'shop-tulu': `
Shop Tulu is a storefront: a front page, a product search, and the pages a shop needs to be trusted — about, services, returns, contact, terms, privacy. It is fast in the way that matters least and heavy in the way that matters most, and the numbers below say exactly where.

**The short version**

- The server answered in **0.147 seconds** — genuinely quick, roughly four times faster than the analysis site.
- The page still took **1.63 MB** to finish, and **82% of that was images**.
- One hero image was **6,000 pixels wide** and carried no size attributes.
- The layout shifted **0.0885** while loading — just under the 0.1 line where shift counts as a failure.
- The sitemap listed **one URL**, although the site has eight customer-facing pages.
- Every subpage — about, help, privacy — returned the **same page title**, and each began with a **308 redirect** to its trailing-slash form.
- Two security headers are sent twice.

## What the site does

Someone lands on Shop Tulu to buy something. They arrive from a search, a link or an ad, on a phone, on a connection worse than the one in this test. A storefront is judged in the first seconds: does it appear, does it stop moving, and can I find the thing I came for.

The site is a Nuxt application deployed to Cloudflare Pages. The server-side work is quick; the browser-side work decides whether a shopper stays.

## What I measured

Measured against the live storefront on **2026-12-08**, with a real browser pass rather than a build log.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.127s – 0.167s, median **0.147s** | The server answers almost immediately |
| Page source | **4,712 bytes** | A small shell; most of the page is built in the browser |
| Requests | 38 | Files the browser had to fetch |
| Total transfer | **1,630 KB** | The real weight of the visit |
| Of which images | **1,338 KB (82%)** | Four out of every five bytes are pictures |
| Of which JavaScript | 235 KB | Application code |
| Of which CSS | 54 KB | Styling |
| Finished loading | 587 ms | When the last resource landed |
| Layout shift (CLS) | **0.0885** | How much the page moved while loading |
| Largest contentful paint | not captured | The measurement failed on this build — stated, not estimated |
| Images missing alt text | **0 of 10** | Every image is described for screen readers |
| Sitemap | **1 URL** | Search engines are told about the homepage only |

## The heaviest thing on the page is a picture nobody sized

The hero image is six thousand pixels wide — a photograph sized for a billboard, delivered to a phone. It is also the only image on the page with no \`width\` and \`height\` attributes, while every other image has them.

Those two facts are the same fact. Without dimensions the browser cannot reserve space before the picture arrives, so the page renders, then jumps when the image lands. That jump is the 0.0885 — and it sits 0.0115 from failing outright.

The fix is two attributes and a smaller source file. The site already sizes its product thumbnails correctly; the hero is the exception, which is how these things usually happen.

## The sitemap tells search engines about one page

Eight pages exist and sit in the navigation: search, help, services, returns, contact, about, terms, privacy. The sitemap lists the homepage and nothing else.

Worse than the omission is what a crawler finds when it does follow a link. Each subpage answers with a **308 redirect** to its trailing-slash form, then serves about 958 characters of text under the title **"Shop Tulu — Your Online Store"** — the same title as the homepage and as every other page.

Nothing is broken for a human: the redirect is instant and the navigation works. But "About" and "Privacy" arrive at a search engine looking like near-identical pages with identical titles, unlisted in the sitemap. For a shop whose acquisition depends on search, that is three cheap fixes standing between it and being found.

A sitemap is the difference between "search engines may find these" and "search engines have been told these exist" — and a distinct title per page is the difference between being indexed and being indistinguishable.

## What is genuinely strong

The accessibility baseline is complete: ten images, ten descriptions, none missing.

The security posture is real rather than decorative: a content policy restricting scripts, fonts, forms and frames; HTTPS enforced with a six-month memory; framing denied; cross-origin opener locked to same-origin. And a 0.147-second server response is the kind of number that usually costs money to reach.

## What it cost

Serving a small shell and building the page in the browser is what makes the first byte so fast — the server does almost nothing. The bill arrives later, in 235 KB of JavaScript and a page that finishes nearly six hundred milliseconds after it started.

That is a legitimate trade for an interactive shop. It only becomes a problem when the images above it are unoptimised, because then the browser is doing two expensive things at once.

## What is still wrong

- A 6,000-pixel hero image served without dimensions. Fix: resize, add \`width\`/\`height\`, let the layout reserve the space.
- A sitemap with one URL. Fix: generate it from the route table, the way this site does.
- The same \`<title>\` on every route, and a 308 on every subpage. Fix: one title per page, and serve the canonical form directly.
- \`X-Frame-Options\` and \`Referrer-Policy\` are each sent twice, and the HTTPS header carries its value duplicated. Harmless today, but it means two layers both set security headers and neither knows about the other — the kind of duplication that becomes a contradiction later.
- Largest Contentful Paint could not be captured on this build. Rather than quote a number from a different tool and call it the same thing, this page says so.

## If you are not technical

The shop answers the door instantly, then spends most of its effort carrying in the furniture. Nearly all of the weight is photographs — one of them is a billboard-sized picture delivered to a phone — and because that picture never said how big it was, the page shuffles itself around while it loads.

None of this is broken. It is a shop that works, carrying a suitcase it does not need. Lighter pictures, and a note saying how big they are, would make it feel immediate.
`,
  'credit-wiz': `
Credit Wiz is a loan lead-gen frontend: a hero, a benefit list, and a third-party loan form, with a Nuxt/Leaflet locator for finding providers and \`vue-i18n\` on the content side. It is, in the truest sense, a site that lives or dies on one thing — whether the form actually submits and whether crawlers can find the pages.

The stack is Nuxt with \`@nuxt/content\` for guides, \`@nuxt/image\` for media, Leaflet for the map, \`vue-i18n\` for localization, and \`nuxt-security\` + PWA for hardening. What it was missing, at the time, was \`@nuxtjs/seo\` — and for a locator/guides site, that gap is the top-ranking problem.

## A CSP that silently killed the form

The site ships a strict \`nuxt-security\` CSP. It correctly allowed \`formrequests.com\` in \`script-src\`, \`connect-src\`, and \`frame-src\` — but the form's submission was blocked by a single directive:

\`\`\`ts
'form-action': ["'self'"], // ← blocked POSTs to formrequests.com
\`\`\`

The form loader injects a form whose action posts to the third party, so \`form-action: 'self'\` prevented the submit. The fix:

\`\`\`ts
'form-action': ["'self'", 'https://formrequests.com'],
\`\`\`

This is the kind of bug that is invisible until a real lead tries to convert. Everything else on the page works, the network tab shows the script loading, and only the final POST is silently dropped by the browser. A lead-gen site with a blocked form is functionally a brochure.

## The token trap that broke the aesthetic layer

The project uses \`tailwind-material-colors\`, which **bakes static colors into Tailwind utility classes** — there is no \`--color-primary-container\` variable at runtime. A first zeitgeist pass referenced \`rgb(var(--color-primary-container))\`, which silently computed to \`transparent\`:

\`\`\`ts
// WRONG — no such variable exists at runtime
boxShadow: '0 0 2rem rgb(var(--color-primary-container) / 0.6)'

// RIGHT — use the literal hex baked into the utility classes
boxShadow: '0 0 2rem #3048c4'
\`\`\`

The glow, the spotlight, the accent — all of it vanished into a transparent nothing because the token lookup failed. The fix was to use the literal hex from \`tailwind.config.js\` everywhere a glow or accent is needed, and to skip tilt/parallax on the working loan form entirely, since those \`transform\`s break a form's stacking context (the field dropdowns render behind siblings and stop receiving clicks).

## A map that wanted to hurt first paint

Leaflet is heavy and SSR-hostile — pulling the map bundle into the main chunk inflates both the JS budget and the first paint. The locator was split into a client-only component that lazy-loads:

\`\`\`vue
<script setup lang="ts">
// Client-only Leaflet boundary — the map chunk is fetched on demand,
// not during first paint.
const MapLocator = defineAsyncComponent(() =>
  import('~/components/molecules/MLocatorMap.vue'),
)
</script>

<template>
  <ClientOnly>
    <MapLocator />
    <template #fallback>
      <div class="aspect-video animate-pulse rounded-xl bg-surface" aria-hidden="true" />
    </template>
  </ClientOnly>
</template>
\`\`\`

Tiles stay client-rendered, the component never runs on the server, and the map only costs a visitor who actually scrolls to it.

## vue-i18n is not @nuxtjs/i18n

One detail worth naming: this project uses \`vue-i18n\` directly rather than \`@nuxtjs/i18n\`. That works fine for string translation, but it means there is no automatic per-locale \`hreflang\`, no locale-prefixed routing, and no SEO integration out of the box. On a locator/guides site that wants to rank in multiple languages, that gap compounds with the missing SEO module.

## What I'd do differently

I'd add \`@nuxtjs/seo\` (or a hand-rolled sitemap plus JSON-LD \`LocalBusiness\`) as the very next change, and I'd write a Cypress/Playwright test that fills and submits the loan form and asserts the third-party POST actually fires — a test that would have caught the \`form-action\` bug in CI instead of in production.

## Key takeaways

- A lead-gen site lives or dies on its form actually submitting — a CSP that blocks it is worse than no CSP at all.
- When a token scheme bakes static colors, there is no runtime CSS variable — use the literal hex.
- Keep the map out of the critical path; lazy-load it behind a client-only boundary.
- For any locator/guides site, the SEO module is not a nice-to-have — it is the product.
`,
  'money-conversion': `
The Money Conversion SPA is a Nuxt 4 utility app — a converter, an income calculator, and a handful of curated resources — that grew the full i18n/SEO/PWA/security treatment. It is small, focused, and exactly the kind of project where a temptation shows up: because there is so little content, it is easy to invent some to make it feel alive.

This case study is really about a decision I made twice, in opposite directions: first to fake a "live" feed to make the app feel dynamic, and then to rip the fake out and replace it with something real.

## The live feed that was 100% fake

The original "live activity feed" was a seed array of invented events (\`Someone in New York just explored…\`) plus a \`setInterval\` that fabricated a new one every few seconds. Nothing real backed it — every entry was fiction, and the interval just made the fiction feel urgent.

The fix was to replace fabrication with a **real market feed**: a free CoinGecko endpoint, passed through a server-side filter, so the feed only ever shows genuine movement:

\`\`\`ts
// app/utils/marketFilter.ts — the "backend filter"
export function significantMovers(snapshots, minAbs24hPct = 1) {
  return snapshots
    .filter((s) => Math.abs(s.change_24h_pct) >= minAbs24hPct)
    .sort((a, b) => Math.abs(b.change_24h_pct) - Math.abs(a.change_24h_pct))
}
\`\`\`

The filter's rules, each with a justification: top-N by market cap with stablecoins excluded (pegged assets never move — pure noise), keep only rendered metrics, a significance threshold so \`BTC +0.02%\` never shows, idempotent upserts, a freshness TTL, numeric sanitization, and the DB as the cache so the browser never hammers the upstream.

## Gamification that returned nothing

The daily check-in incremented a \`localStorage\` counter and showed a toast — no unlock, no benefit. It was gamification theater: a number that went up for no reason. It was removed entirely. Visit tracking (\`markVisit\`) moved to the layout so the "welcome back" greeting still works honestly, but there is no fake streak, no fake badge, and no invented reward.

## The honest version of a thin app

A utility SPA is thin on content, but that is a product constraint, not a license to fabricate. The app now ships the handful of SEO content pages that a converter can legitimately support — rate tables and a "how FX works" explainer — which both help discoverability and give the search engine something real to index:

\`\`\`ts
export default defineNuxtConfig({
  modules: ['@nuxtjs/seo', '@nuxtjs/i18n', '@vite-pwa/nuxt', 'nuxt-security'],
  site: { url: 'https://trading-bot-dxt.pages.dev', name: 'Money Conversion' },
})
\`\`\`

The i18n is full lockstep (en/es/am), PWA and security headers are in place, and \`@nuxtjs/seo\` generates the sitemap, robots, and llms.txt that a utility app needs to be found at all.

## What I'd do differently

I would not have shipped the fake feed in the first place — not because it was malicious, but because it created the exact trust problem a finance-adjacent tool must never have. If I were rebuilding it, I'd wire the real data source before writing a single line of the feed UI, and I'd gate any "live" element behind an actual backend signal rather than a \`setInterval\`.

## Key takeaways

- A utility SPA can be real — replace every spoofed number with either a genuine data source or nothing.
- Fake "social proof" is a liability the moment anyone inspects it; honesty is a feature.
- Even a converter should ship a handful of SEO content pages to be discoverable.
- A \`setInterval\` is not a data source — it is a countdown to a credibility problem.
`,
  'mehari-global': `
Mehari Global Solutions is a BPO company site built on Nuxt 4 with \`@nuxtjs/i18n\` (en/am), PWA, and \`nuxt-security\`, backed by a SQLite admin panel for the copy. It is a corporate presence, which means the stakes are different from a tool or a game: here the product is trust, and every inconsistency is a small erosion of it.

This one centered on a rebrand and a localization gap, and the two together taught me more about "identity" in a codebase than any feature work has.

## A brand rename across the whole surface

The company rebranded **Mahari → Mehari**. On the visible surface that is a text swap. Under the hood it is an app-identity change: the Android/iOS bundle id \`com.mahariglobalsolutions.meti\`, the contact email domain, and the Render service name all carried the old spelling, and each has downstream consequences — app-store identity, DNS, and a new Render service on blue-green deploy.

\`\`\`ts
// The rename touches more than a string in a JSON file:
// - bundle id com.mahariglobalsolutions.meti → com.mehariglobalsolutions.meti
// - contact@mahariglobal… → contact@mehariglobal…
// - Render service "mahariglobal" → "mehariglobal" (new blue-green deploy)
\`\`\`

A rename that is only done in the UI leaves the old name alive in places users and app stores actually see, and those are the places a rebrand either sticks or leaks.

## The logo name that was hardcoded English

The header rendered the company name as a hardcoded string, so the Amharic locale still showed Latin "Mahari Global Solutions LLC". The fix localizes the brand name the same way as any other string:

\`\`\`json
{ "brand": { "name": "Mehari Global Solutions LLC" } }
\`\`\`

\`\`\`json
{ "brand": { "name": "መሃሪ ግሎባል ሶሉሽንስ LLC" } }
\`\`\`

\`\`\`vue
<div class="font-display">{{ t('brand.name') }}</div>
\`\`\`

The tagline had the inverse bug — it was *already* i18n'd, but a DB-backed \`info.tagline\` (a single English value) overrode the localized key, so Amharic visitors still saw English. The header now reads the locale key directly, and the DB value is only used where a single-language override is genuinely intended.

## Render as the host

The site deploys on Render (\`.onrender.com\`). That is fine for an API, but a marketing/corporate site pays for it in cold-start latency and weaker edge caching compared to a static/edge host. The architectural split that makes sense here is the same one the other projects landed on: Cloudflare Pages/Workers for the public site, Render only for the API.

## What I'd do differently

I'd have treated the rename as a migration with a checklist — search every \`bundle\`/domain/service identifier for the old string, not just the visible text — and I'd have made the brand name a locale key from the first line of code so the "hardcoded English logo" bug could never exist. I'd also move the public site off Render onto an edge host, keeping Render only for anything stateful.

## Key takeaways

- A corporate site lives and dies on SEO + trust — the localized brand name is table stakes.
- A rebrand is a migration, not a find-and-replace; identifiers (bundle ids, domains, service names) outlive visible text.
- One source of truth for copy: a DB value that overrides a locale key is a localization bug waiting to surface.
- Missing \`@nuxtjs/seo\` (no sitemap/canonical) is the top remaining fix for a site whose whole job is being found.
`,
  'skilled-trades': `
The Skilled Trades Marketplace connects customers with trade professionals — listings, profiles, and the core flows — with a Vitest unit suite backing the important paths. It is the least flashy project in the folder and, in a real sense, the most important one to get right.

Unlike the marketing sites, this one has accounts, listings, and (eventually) payments. That means the attack surface is orders of magnitude larger, and the mistakes are no longer about rankings — they are about real people's data and money.

## Why the test suite matters first

The one thing this project has that the others lack is a first-class unit suite. That is not a nice-to-have in a marketplace — it is the difference between confidently shipping a change to the listing flow and shipping it on faith:

\`\`\`ts
// tests/unit/listing.spec.ts
import { describe, it, expect } from 'vitest'
import { validateListing } from '~/server/utils/validate'

describe('validateListing', () => {
  it('rejects a listing with a missing trade category', () => {
    expect(validateListing({ title: 'Plumber' })).toEqual({
      valid: false,
      reason: 'category_required',
    })
  })

  it('normalizes a phone number to E.164', () => {
    expect(validateListing({ category: 'plumbing', phone: '(555) 123-4567' }).phone)
      .toBe('+15551234567')
  })
})
\`\`\`

A marketplace has a long tail of these small, critical rules — category whitelists, phone/email normalization, price bounds — and each one is a silent data-quality or security bug if it is only exercised by hand.

## The security surface a marketplace owns

The checklist that matters here is the one the marketing sites never had to think about. Auth, authorization on every listing mutation (IDOR is the classic marketplace bug — "edit listing 123" must check ownership, not just login), and least-privilege database roles:

\`\`\`sql
-- Row-level security: a pro can only read/write their own listings
ALTER TABLE listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY listing_owner ON listings
  USING (owner_id = current_setting('app.user_id')::uuid)
  WITH CHECK (owner_id = current_setting('app.user_id')::uuid);
\`\`\`

The open item is wiring \`nuxt-security\` plus row-level security end-to-end and confirming least-privilege database roles. A marketplace's attack surface — auth, IDOR on listings, payment flows — is exactly where a missed ownership check costs real users, not just rankings.

## The stack details that still need re-verification

One honest caveat this project carried from its first pass: the dependency scan returned no matched modules, so the stack details need a re-verification before any security claim is made. That is a small, unglamorous task, but it is the prerequisite to every security conclusion above. A security posture built on an unverified dependency list is a posture built on sand.

## What I'd do differently

I'd re-verify the dependency graph first and document exactly what is running, then wire RLS and ownership checks before building any more product surface. The unit suite is the right instinct — the gap is that it does not yet cover the authorization paths, which is where a marketplace actually fails.

## Key takeaways

- A marketplace is the highest-security-stakes project in the folder — audit it first.
- Authorization is not authentication: every mutation must check ownership, or you have IDOR.
- A unit suite is the foundation; make it cover authorization, not just happy-path validation.
- Never trust a security claim that predates a verified dependency list.
`,
  'dice-arena': `
Dice Arena is a browser game: pick a fighter from a roster of nine, each with its own element, stat spread and speciality, then take it into a turn-based duel. The landing page is the shop window, and it is where this study concentrates, because the numbers there are unusual.

**The short version**

- The page took **three seconds** to finish loading, and was not interactive until **2.85 seconds**.
- It only transferred **414 KB** — so the wait was not download. It was the browser working.
- **355 KB of that 414 KB is JavaScript** — 86% of everything the user waits for.
- Layout shift was **0.0056**, which is excellent: almost nothing moved.
- The response carried **no content security policy, no forced-HTTPS header, no cache directive and no sitemap**.
- The cause was not a decision: the deployed site was **11 days behind the repository**, where all four had already been built.

## What the site does

Someone arrives, sees nine characters with visible numbers — health, attack, speed — and taps one. The appeal is legible in one screen: this is a duel, these are the fighters, pick yours. That is a good landing page for a game, because it answers the only question a new player has before investing time: what will I be doing?

The site is a Nuxt application on Cloudflare Workers. The roster is drawn without a single image file: no photographs, no character artwork, no canvas on first paint. Everything on that screen is markup and styling.

## What I measured

Measured against the live game on **2026-12-08**. The four header rows marked "absent → present" were re-measured after the fix described below; everything else is the pre-fix state.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.205s – 0.542s, median **0.423s** | The server's answer time |
| Page source | 29,317 bytes | The HTML itself |
| Became interactive | **2,852 ms** | When the page could respond to a tap |
| Finished loading | **3,021 ms** | When the last resource landed |
| Requests | 30 | Files fetched |
| Total transfer | **414 KB** | Genuinely light |
| Of which JavaScript | **355 KB (86%)** | Almost everything the user waits for |
| Of which CSS | 49 KB | Styling |
| Of which images | **0 KB** | The roster is drawn, not photographed |
| Layout shift (CLS) | **0.0056** | Excellent — nothing jumps |
| Content security policy | absent → **present** | Now denies everything unless explicitly allowed |
| Forced HTTPS header | absent → **present** | Browsers told to always use HTTPS, for six months |
| Cache directive | absent → **present** | HTML is \`private, max-age=0, must-revalidate\` |
| Sitemap | **404 → 200** | Search engines are told what exists |

The four "absent" rows were measured before the fix and are kept here rather than quietly removed — a case study that erases its own findings is not a case study.

## Three seconds for 414 kilobytes

This is the interesting one, because the usual advice does not apply. The page is not heavy — 414 KB is less than a quarter of the storefront's weight. It is slow because of what the browser has to *do* with what it downloaded.

Almost all of it is JavaScript. Twenty-nine kilobytes of HTML arrive quickly, then the browser parses 355 KB of code and runs it before the page will respond. The gap between the server answering (0.423s) and the page becoming interactive (2.852s) is roughly two and a half seconds of computation, not transfer.

For a game that is defensible — an interactive roster needs code. What is not defensible is spending it before showing the roster: the nine characters are static content, and static content does not need to wait for a game engine.

## The gap was a deployment, not a decision

Four things were missing from the response: a content security policy, a forced-HTTPS directive, any cache instruction, and a sitemap.

The instinct is to read that as sloppiness. It was not. The repository already contained all four: the content policy was written and committed on 2026-11-21, a sitemap followed, and the cache directive was the only genuinely missing piece. The deployed version dated from 2026-11-10 — eleven days before the security work — and had simply never been replaced.

That is the more useful finding, because it applies to almost every project: the security posture people see is whatever was last deployed, not what is in the code. A repo can be in good shape and the site can still be unhardened, indefinitely, with nobody noticing because nothing errors.

Deploying the current build and adding the missing cache directive closed all four. The cache directive is deliberately \`private, max-age=0, must-revalidate\` rather than something cacheable: the content policy carries a per-request nonce, and a shared copy would hand one visitor's nonce to the next.

## What is genuinely strong

Layout stability is close to ideal: 0.0056 means the page essentially never moves. That is rare, and it is the number users feel most without knowing its name.

The page is also light in the way that matters for data plans and slow connections — 414 KB is a modest visit, and drawing the characters rather than shipping artwork keeps it that way.

## What it cost

Rendering the roster in markup is what keeps the transfer small and the layout stable. The price is paid in JavaScript: everything is assembled at runtime, which is why 86% of the weight is code and why interactivity waits for it.

That trade is reasonable for a game. It becomes a problem when the same runtime is also carrying the landing page's static content — nine names and nine stat lines that could have arrived as HTML.

## What is still wrong

- **Three seconds to interactive for 414 KB.** Fix: render the roster as HTML, defer the game engine until a character is chosen.
- **Social sign-in is not configured in production.** Verified while checking the deploy: \`/api/auth/providers\` returns an empty list, and the Worker holds only one secret. The code supports Google and Discord; the deployment has neither configured.
- **Deployment drift.** The site was eleven days behind its repository without anyone noticing. Fix: a deploy step that runs on push, so "what is live" and "what is in main" cannot silently diverge.
- Videos and audio were not measured. If the duel loads media, none of the numbers above describe it — this study covers the landing page only.

## If you are not technical

The page is small but takes three seconds to wake up. It is not waiting on the network; it is waiting on itself — like a shop that unlocks the door instantly and then spends three seconds turning on the lights before it will serve you.

The good news is that nothing jumps around while it loads, which is more than most sites manage.

And the paperwork was not lost — it had been written and never sent. The instructions to the browser were sitting in the code the whole time; the live site was simply eleven days out of date. Deploying it was the fix.
`,
  'yieldgrid-research': `
YieldGrid Research is a betting-analysis site. It shows live market prices, four free calculators and a closing-line-value tracker, and its editorial rule is that it publishes the method instead of picks — no tipsters, no "sure things".

That rule is the reason this case study exists. If a site is going to tell readers how to judge a market, the site itself should be judged the same way: with numbers taken from the outside, not from memory.

**The short version**

- The homepage took **0.69 seconds** to start answering, with caching explicitly switched off.
- The cause was one response header telling every cache to keep nothing.
- The security setup was already strong, and verifiable in a single command.
- A directory URL answered with a redirect before it answered with a page — invisible in a browser, obvious in a terminal.
- Three of those findings are still open, and this page says so.

## What the site does

Someone opens YieldGrid to answer a question about a match: what are the prices, what does the implied margin look like once the bookmaker's cut is removed, and is the price moving in a way that suggests money is arriving on one side. The site answers that with live data and four calculators rather than an opinion.

The audience is split. Some readers are quantitative and want the method. Most are not, and need the result in one line. A site that serves only the first group is a spreadsheet with a colour scheme.

## What I measured

Everything below was taken against the live site on **2026-12-08**, not from the build. I checked the response five times in a row so I would not quote a lucky run.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.31s – 0.82s, median 0.69s | How long before anything starts arriving |
| Homepage size | 122,717 bytes | The page's own weight, before images |
| Homepage caching | no-store | Every visitor gets a freshly built page; no cache may keep a copy |
| Tool page caching | s-maxage=30 | Tool pages may be kept for 30 seconds at the edge |
| Security headers | CSP default-src 'none' | The page may only load what is explicitly allowed |
| Sitemap | 302 URLs, HTTP 200 | Search engines can discover every page |
| Directory URL | 307 redirect | /methodology/ bounces to /methodology before rendering |

## The interesting defect is invisible in a browser

A directory URL on this site answers with a redirect before it answers with content. Nobody would notice, because the browser follows it in milliseconds and the page simply appears.

It shows up only when you ask the server directly — which is exactly what you do before putting that URL in a sitemap, an email or a sales deck. I had written the fix for this into a different project a week earlier, then found it still present here. That is the whole argument for measuring instead of remembering.

## Caching is a per-page decision, and the homepage made the wrong one

The tool pages carry a sensible edge policy: thirty seconds of shared caching, plus a two-minute window where a stale copy is served while a fresh one is fetched. The homepage opts out entirely.

No-store tells every cache in the chain to keep nothing, so each visit builds 122,717 bytes from scratch — and a 0.69-second median is the honest cost of that choice. It is a single header, and it sits on the page most likely to be opened from a link somebody shared, which is the page where caching would have mattered most.

## What is genuinely strong

The security posture is not a default, it is a set of decisions: a content policy that denies everything and allowlists exactly what runs, a year of forced HTTPS including subdomains, cross-origin isolation pinned to same-origin, framing denied outright.

That combination is rare on a small research site and — unlike most security claims — it is verifiable in one command, which is the only kind worth making. The crawl surface is equally explicit: 302 URLs in the sitemap and a robots file, both served from the apex.

## What it cost

Per-page caching means the same site can be instant on a calculator and uncacheable on the front page. That is not a bug, it is a decision — but it only holds if someone keeps deciding, per route, instead of setting one global default and forgetting it.

Denying everything in the content policy also means every third-party script needs an explicit entry. That is more work per integration, and it is why several scripts are inline rather than external: inlining avoided a second allowlist entry at the cost of a larger HTML document.

## What is still wrong

- The homepage still sends no-store. This is the single largest performance win available and it is one line.
- The directory URL still redirects. Cheap to fix, embarrassing to leave.
- Seven of the eight script tags are inline. That is a trade-off with the content policy, not a free win, and it deserves a decision rather than an accident.

Publishing the open list is the point. A case study that shows only finished work is a brochure — and this site's own rule is to show the method.

## If you are not technical

Think of the homepage as a restaurant that cooks every dish from scratch while the customer waits, even when the same dish was cooked two minutes ago and is still warm. The fix is a note on the counter saying "you may keep this for thirty seconds". The site already writes that note for its calculators and forgot it on the front page.

Nothing is broken and nothing is unsafe. It is simply slower than it needs to be, and slower exactly where a new visitor first arrives.
`,
}
