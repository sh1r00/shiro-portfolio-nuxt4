Credit Wiz is a loan lead-gen frontend: a hero, a benefit list, and a third-party loan form, with a Nuxt/Leaflet locator for finding providers and `vue-i18n` on the content side. It is, in the truest sense, a site that lives or dies on one thing — whether the form actually submits and whether crawlers can find the pages.

The stack is Nuxt with `@nuxt/content` for guides, `@nuxt/image` for media, Leaflet for the map, `vue-i18n` for localization, and `nuxt-security` + PWA for hardening. What it was missing, at the time, was `@nuxtjs/seo` — and for a locator/guides site, that gap is the top-ranking problem.

## A CSP that silently killed the form

The site ships a strict `nuxt-security` CSP. It correctly allowed `formrequests.com` in `script-src`, `connect-src`, and `frame-src` — but the form's submission was blocked by a single directive:

```ts
'form-action': ["'self'"], // ← blocked POSTs to formrequests.com
```

The form loader injects a form whose action posts to the third party, so `form-action: 'self'` prevented the submit. The fix:

```ts
'form-action': ["'self'", 'https://formrequests.com'],
```

This is the kind of bug that is invisible until a real lead tries to convert. Everything else on the page works, the network tab shows the script loading, and only the final POST is silently dropped by the browser. A lead-gen site with a blocked form is functionally a brochure.

## The token trap that broke the aesthetic layer

The project uses `tailwind-material-colors`, which **bakes static colors into Tailwind utility classes** — there is no `--color-primary-container` variable at runtime. A first zeitgeist pass referenced `rgb(var(--color-primary-container))`, which silently computed to `transparent`:

```ts
// WRONG — no such variable exists at runtime
boxShadow: '0 0 2rem rgb(var(--color-primary-container) / 0.6)'

// RIGHT — use the literal hex baked into the utility classes
boxShadow: '0 0 2rem #3048c4'
```

The glow, the spotlight, the accent — all of it vanished into a transparent nothing because the token lookup failed. The fix was to use the literal hex from `tailwind.config.js` everywhere a glow or accent is needed, and to skip tilt/parallax on the working loan form entirely, since those `transform`s break a form's stacking context (the field dropdowns render behind siblings and stop receiving clicks).

## A map that wanted to hurt first paint

Leaflet is heavy and SSR-hostile — pulling the map bundle into the main chunk inflates both the JS budget and the first paint. The locator was split into a client-only component that lazy-loads:

```vue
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
```

Tiles stay client-rendered, the component never runs on the server, and the map only costs a visitor who actually scrolls to it.

## vue-i18n is not @nuxtjs/i18n

One detail worth naming: this project uses `vue-i18n` directly rather than `@nuxtjs/i18n`. That works fine for string translation, but it means there is no automatic per-locale `hreflang`, no locale-prefixed routing, and no SEO integration out of the box. On a locator/guides site that wants to rank in multiple languages, that gap compounds with the missing SEO module.

## What I'd do differently

I'd add `@nuxtjs/seo` (or a hand-rolled sitemap plus JSON-LD `LocalBusiness`) as the very next change, and I'd write a Cypress/Playwright test that fills and submits the loan form and asserts the third-party POST actually fires — a test that would have caught the `form-action` bug in CI instead of in production.

## Key takeaways

- A lead-gen site lives or dies on its form actually submitting — a CSP that blocks it is worse than no CSP at all.
- When a token scheme bakes static colors, there is no runtime CSS variable — use the literal hex.
- Keep the map out of the critical path; lazy-load it behind a client-only boundary.
- For any locator/guides site, the SEO module is not a nice-to-have — it is the product.
