The Money Conversion SPA is a Nuxt 4 utility app — a converter, an income calculator, and a handful of curated resources — that grew the full i18n/SEO/PWA/security treatment. It is small, focused, and exactly the kind of project where a temptation shows up: because there is so little content, it is easy to invent some to make it feel alive.

This case study is really about a decision I made twice, in opposite directions: first to fake a "live" feed to make the app feel dynamic, and then to rip the fake out and replace it with something real.

## The live feed that was 100% fake

The original "live activity feed" was a seed array of invented events (`Someone in New York just explored…`) plus a `setInterval` that fabricated a new one every few seconds. Nothing real backed it — every entry was fiction, and the interval just made the fiction feel urgent.

The fix was to replace fabrication with a **real market feed**: a free CoinGecko endpoint, passed through a server-side filter, so the feed only ever shows genuine movement:

```ts
// app/utils/marketFilter.ts — the "backend filter"
export function significantMovers(snapshots, minAbs24hPct = 1) {
  return snapshots
    .filter((s) => Math.abs(s.change_24h_pct) >= minAbs24hPct)
    .sort((a, b) => Math.abs(b.change_24h_pct) - Math.abs(a.change_24h_pct))
}
```

The filter's rules, each with a justification: top-N by market cap with stablecoins excluded (pegged assets never move — pure noise), keep only rendered metrics, a significance threshold so `BTC +0.02%` never shows, idempotent upserts, a freshness TTL, numeric sanitization, and the DB as the cache so the browser never hammers the upstream.

## Gamification that returned nothing

The daily check-in incremented a `localStorage` counter and showed a toast — no unlock, no benefit. It was gamification theater: a number that went up for no reason. It was removed entirely. Visit tracking (`markVisit`) moved to the layout so the "welcome back" greeting still works honestly, but there is no fake streak, no fake badge, and no invented reward.

## The honest version of a thin app

A utility SPA is thin on content, but that is a product constraint, not a license to fabricate. The app now ships the handful of SEO content pages that a converter can legitimately support — rate tables and a "how FX works" explainer — which both help discoverability and give the search engine something real to index:

```ts
export default defineNuxtConfig({
  modules: ['@nuxtjs/seo', '@nuxtjs/i18n', '@vite-pwa/nuxt', 'nuxt-security'],
  site: { url: 'https://trading-bot-dxt.pages.dev', name: 'Money Conversion' },
})
```

The i18n is full lockstep (en/es/am), PWA and security headers are in place, and `@nuxtjs/seo` generates the sitemap, robots, and llms.txt that a utility app needs to be found at all.

## What I'd do differently

I would not have shipped the fake feed in the first place — not because it was malicious, but because it created the exact trust problem a finance-adjacent tool must never have. If I were rebuilding it, I'd wire the real data source before writing a single line of the feed UI, and I'd gate any "live" element behind an actual backend signal rather than a `setInterval`.

## Key takeaways

- A utility SPA can be real — replace every spoofed number with either a genuine data source or nothing.
- Fake "social proof" is a liability the moment anyone inspects it; honesty is a feature.
- Even a converter should ship a handful of SEO content pages to be discoverable.
- A `setInterval` is not a data source — it is a countdown to a credibility problem.
