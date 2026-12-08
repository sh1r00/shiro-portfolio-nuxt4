Mehari Global Solutions is a BPO company site built on Nuxt 4 with `@nuxtjs/i18n` (en/am), PWA, and `nuxt-security`, backed by a SQLite admin panel for the copy. It is a corporate presence, which means the stakes are different from a tool or a game: here the product is trust, and every inconsistency is a small erosion of it.

This one centered on a rebrand and a localization gap, and the two together taught me more about "identity" in a codebase than any feature work has.

## A brand rename across the whole surface

The company rebranded **Mahari → Mehari**. On the visible surface that is a text swap. Under the hood it is an app-identity change: the Android/iOS bundle id `com.mahariglobalsolutions.meti`, the contact email domain, and the Render service name all carried the old spelling, and each has downstream consequences — app-store identity, DNS, and a new Render service on blue-green deploy.

```ts
// The rename touches more than a string in a JSON file:
// - bundle id com.mahariglobalsolutions.meti → com.mehariglobalsolutions.meti
// - contact@mahariglobal… → contact@mehariglobal…
// - Render service "mahariglobal" → "mehariglobal" (new blue-green deploy)
```

A rename that is only done in the UI leaves the old name alive in places users and app stores actually see, and those are the places a rebrand either sticks or leaks.

## The logo name that was hardcoded English

The header rendered the company name as a hardcoded string, so the Amharic locale still showed Latin "Mahari Global Solutions LLC". The fix localizes the brand name the same way as any other string:

```json
{ "brand": { "name": "Mehari Global Solutions LLC" } }
```

```json
{ "brand": { "name": "መሃሪ ግሎባል ሶሉሽንስ LLC" } }
```

```vue
<div class="font-display">{{ t('brand.name') }}</div>
```

The tagline had the inverse bug — it was *already* i18n'd, but a DB-backed `info.tagline` (a single English value) overrode the localized key, so Amharic visitors still saw English. The header now reads the locale key directly, and the DB value is only used where a single-language override is genuinely intended.

## Render as the host

The site deploys on Render (`.onrender.com`). That is fine for an API, but a marketing/corporate site pays for it in cold-start latency and weaker edge caching compared to a static/edge host. The architectural split that makes sense here is the same one the other projects landed on: Cloudflare Pages/Workers for the public site, Render only for the API.

## What I'd do differently

I'd have treated the rename as a migration with a checklist — search every `bundle`/domain/service identifier for the old string, not just the visible text — and I'd have made the brand name a locale key from the first line of code so the "hardcoded English logo" bug could never exist. I'd also move the public site off Render onto an edge host, keeping Render only for anything stateful.

## Key takeaways

- A corporate site lives and dies on SEO + trust — the localized brand name is table stakes.
- A rebrand is a migration, not a find-and-replace; identifiers (bundle ids, domains, service names) outlive visible text.
- One source of truth for copy: a DB value that overrides a locale key is a localization bug waiting to surface.
- Missing `@nuxtjs/seo` (no sitemap/canonical) is the top remaining fix for a site whose whole job is being found.
