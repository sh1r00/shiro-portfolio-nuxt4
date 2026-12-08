kPhone Marketing is an AI campaign generator that carries one idea through keyword research → audience personas → content → an editable campaign, then charges per generation with a credit balance. The interesting engineering here was never the AI — the model call is a single function. The interesting part was the *plumbing* that keeps a multi-locale, monetized, split-stack app honest when the incentives are stacked against you.

The app started as a client-rendered SPA on Netlify, with a **separate Hapi.js backend**, a MongoDB Atlas store, and a pay-per-generation credit model backed by Stripe credit packs. The first milestone was a working research → content pipeline, and from there every feature that followed — i18n, auth, billing — was bolted onto that skeleton.

## The split-stack gotcha that shipped a broken build

The frontend is Nuxt 4; the API is a **separate Hapi.js sub-package** with its own `package.json` and `"type": "commonjs"`. The very first Render deploy shipped clean, then a later one 500'd on `bcryptjs`:

```bash
Error: Cannot find module 'bcryptjs'
```

The root `package.json` listed the dependency, but Render builds from the **sub-package**. Backend dependencies that only lived in the root manifest were silently dropped on the deploy host. The fix was mechanical but easy to get wrong twice:

```jsonc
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
```

The deeper lesson is that a monorepo-in-spirit-but-not-in-tooling has no single source of truth for "what runs where". The root manifest and the sub-package manifest drift, and the drift only surfaces as a 500 in production.

## The campaign pipeline, end to end

The actual product flow is a sequence of gated steps, each one spending from the user's credit balance and each one feeding the next. The backend routes are thin Hapi handlers that validate, debit, call the model, and persist:

```js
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
```

What surprised me was how little of the code is "AI". The model call is a thin wrapper over OpenAI with a few prompt templates; roughly three-quarters of the backend is auth, validation, credit accounting, and persistence — the unglamorous parts that decide whether people actually get billed correctly and stay logged in.

## hreflang that looked correct but did nothing

Three locales (en/es/am) with `prefix_except_default`. Setting `baseUrl` plus locale `language`/`iso` in config produced **zero** `hreflang` links — the config alone emits nothing. You also have to merge `useLocaleHead({ seo: true })` in `app.vue`:

```ts
const { locale } = useI18n()
const i18nHead = useLocaleHead({ dir: true, lang: true, seo: true })
useHead(() => ({
  htmlAttrs: { lang: locale.value },
  link: (i18nHead.value?.link ?? []) as any[],
  meta: (i18nHead.value?.meta ?? []) as any[],
}))
```

Then a related crash: non-default locale pages (`/es/`, `/am/`) threw an infinite redirect in the navigation guard. Root cause was a stack of `detectBrowserLanguage` left truthy **plus** hand-added `/es → /es/` redirect routeRules. The definitive fix is `detectBrowserLanguage: false` and ISR-only routeRules, no hand-written redirects.

## A validation bug that blocked sign-ups

Individual accounts sent `workspaceName: ""`, and the Joi schema rejected empty strings on a field that should only matter for workspace accounts:

```js
workspaceName: Joi.string().allow('').min(2).max(100).optional(),
```

One line, but it silently blocked an entire account tier. The same class of bug showed up in the credit accounting — a race between "check balance" and "debit balance" that could let a user run one generation on an empty balance. The fix was a single atomic update with a `$gte` guard on the balance rather than read-then-write.

## What I'd do differently

I'd start with the Hapi backend and the Nuxt frontend in a real monorepo workspace from day one, so dependency placement stops being a deploy-time lottery. I'd also add a smoke test that boots the API on Render's Node version and makes one authenticated, credit-consuming request — the current test coverage is thin exactly where the money moves. And I'd treat `detectBrowserLanguage: false` as a launch gate instead of discovering it through a redirect loop.

## Key takeaways

- The expensive bugs are the silent ones — verify output with counts (`grep -c`), not presence checks.
- `ssr: false` is one-way: opt app routes out, never content routes in.
- Keep manifests for split stacks in one place, or the deploy host will pick the wrong one for you.
- Billing logic needs atomic, conditional writes — read-then-write is a race, not a safeguard.
