# TODO — verified open work

> **Rule for this file:** nothing stays here on memory. Every entry was re-derived from the repository
> or the live site on the date shown, and anything resolved moves to **Closed — with the evidence**
> instead of being deleted. A stale TODO causes a re-audit; a deleted one causes a re-investigation.
>
> Last full sweep: **2026-12-12** (repo at `987eed9`, production `shiro-portfolio.rasisg.workers.dev`).

## Open

### 1. ~~The `/es` and `/am` routes are not prerendered~~ — CLOSED 2026-12-12

Fixed, and it was worth more than the locale variants: **`/` is prerendered too, in all three
locales** (78 routes, up from 22). `nitro.prerender.routes` is now generated from one `LOCALES` array
plus one `LOCALISED_ROUTES` list, so a new locale or a new page cannot silently fall back to
per-request rendering. Measured after the build: `index.html`, `es/index.html` and `am/index.html`
each ~105 KB with `lang` set correctly and the works grid present.

Three defects had to be fixed first, all of them latent because `/` had never been prerendered:

1. **`useWorks()` read the DB through `/api/works`, which has no database during a prerender.** The
   build runs inside the Cloudflare worker sandbox, where `TURSO_DATABASE_URL` does not exist (the
   Worker gets secrets from the dashboard, not from the build). At prerender time the grid now reads
   `app/data/portfolio.snapshot.json` — the file `sync:portfolio` already refreshes before every
   deploy — and the API stays the source of truth at runtime.
2. **Two components touched a Pinia store at setup** (`useWorks`, then `OContactSection`), which has
   no active instance during a prerender: `Cannot read properties of undefined (reading '_s')`, surfacing
   only as `[500] Server Error`. Fixed as a class, not a site: `app/composables/useToast.ts` resolves
   the store lazily, and every `useToastStore()` call site now uses it. **Rule: no component in this
   repo may touch a Pinia store at setup time.**
3. **The CSP hit Cloudflare's 2000-character header limit** — 2072 chars at 78 routes, because
   `hashScripts` hashes the inert per-page JSON payload, so the allowlist grows with page count. The
   policy now ships as a per-page `<meta http-equiv="Content-Security-Policy">` (`ssg.nitroHeaders:
   false`), where no length limit applies; hashes are unchanged, `X-Frame-Options: DENY` still covers
   `frame-ancestors` (which a meta CSP cannot express), and both live checks now assert the policy
   *enforces* rather than that it arrives as a header.

**Trade-off accepted:** the home grid is frozen at build time, so a project added to the database
appears on the next release instead of instantly. That is the price of serving a pageview as a static
asset instead of a Worker invocation — see `docs/cloudflare-compute-budget-2026-12-12.md`, Phase 2.

### 2. Two pages still hardcode English chrome

Measured 2026-12-12: the `/blog` chrome is clean, but two other pages were missed by the i18n pass —

- `app/pages/work/[slug].vue:105` → `<p class="cs-kicker">CASE STUDY</p>`
- `app/pages/case-studies/index.vue:27` → `Read the case study ↗`

Neither string has a locale key. The `i18n-lockstep` unit test only compares en/es/am against each other,
so it structurally cannot catch hardcoded English in a component.

**Action:** add the keys to all three locale files in one change (the lockstep rule).

### 3. Case-study bodies cannot contain images

Measured: `app/utils/renderMarkdown.ts` has no `![alt](path)` branch — it handles headings, paragraphs,
code, bold, links and lists only. The long-form bodies therefore carry no image markdown, or they would
emit broken `<img>` references.

**Action:** extend the renderer with an `<img>` branch, then add real `public/img/*` paths.

### 4. Three sibling sites have no analytics beacon

Measured in the estate sweep: `useAnalyticsBeacon` + `analytics-beacon.client.ts` exist in **6** repos
(betting-system, credit-wizard, dice-arena-prototype, marketing-gen, meti-site, trades-app/frontend).
Absent in **Shop-Tulu, twitch-like-clone, Yack-Shack**.

**Action:** ship the composable + one plugin line to those three. **Awaiting your go** — the ledger's #6.

### 5. `ANALYTICS_BEACON_ORIGINS` must list every reporting host

The beacon endpoint fails closed (503) when the allowlist is empty, and the allowlist is a Worker secret
the repository cannot read. Adding a client without adding its origin produces silence, not an error.

**Action:** once item 4 lands, verify each reporting host is in the secret, then prove one beacon returns
**204** from production and writes a row.

### 6. `/admin` per-site detail cannot show referrers or countries for beacon sites

Only the server-to-server ingest carries them; the beacon payload is `{ path }` by design (no cookies, no
IP, no visitor id). Cosmetic for now — `visitors` stays 0 rather than becoming an invented number.

**Action:** add a referrer/country field to the beacon payload before promising those columns.

### 7. `/agent-skills` notify-me is blocked on payments

Measured: `app/data/agentSkills.json` still has `"marketplaceUrl": "#"`, and there is nowhere to store an
address (no Nitro route + KV/D1). Decided 2026-12-07: the enquiry CTA ships as a mailto to
joedoe98210@gmail.com; notify-me waits for a real checkout. Still the right call — an address with nowhere
to go is worse than asking for an email.

### 8. Dice Arena social sign-in is unconfigured in production

Measured 2026-12-12: `GET https://sh1r00-dice-arena.rasisg.workers.dev/api/auth/providers` →
`{"providers":[]}`, HTTP 200. The code supports Google and Discord; the Worker holds only
`BETTER_AUTH_SECRET`. Pre-existing, not introduced by the 2026-12-08 redeploy.

**Blocked on:** Google/Discord client IDs + secrets — only you can create them. Ledger #7.

### 9. `/hire` is thinner than it reads

Measured: the page is `OHireHero` + `OHireProof` + `OHireFacts`. The four proof metrics exist and are
defensible, but they carry **no measurement date**; there is **no** collaborators block and **no** client
quotes — those were never built. They are features needing facts, not thin copy to pad.

**Blocked on:** the facts themselves — dated measurements, names/roles of people who agreed to be
mentioned, and two real quotes with attribution and permission. Anything invented here is exactly what the
case studies were rewritten to stop making. Ledger #7.

### 10. Netlify credits — re-check 14 Dec 2026

Free tier meters **credits**, not bandwidth: 15 per production deploy, 20 per GB, 2 per 10,000 requests.
After deleting 30 sites (36 → 6), the remaining six sat at **150 / 300** with the cycle ending 21 Dec.
Baseline present: `../.analytics-backups/netlify-credits-baseline-20261210.json` (609 bytes).

**Action on 14 Dec:** compare the counter against the baseline. If it is climbing with no deploys, the
drain is web requests and the six move to Cloudflare (unlimited bandwidth and requests on the free tier).
Ledger #8.

### 11. Seed and production disagree by exactly one row

Measured 2026-12-12: `server/utils/database-init.ts` SEED holds **9** `kind: 'live'` rows, including
**SH1R00 Portfolio**; the live `/api/works` returns **8 live + 1 upcoming + 12 templates = 21**, with no
portfolio row. Harmless today, but it means the SEED is not a description of production.

**Needs your call:** drop the self-entry from the SEED (recommended — a portfolio is not a portfolio
piece, and it keeps the seed honest), or keep it and show the site as a card.

### 12. Three pages ship no `canonical`, and only one ships `hreflang`

Measured against production 2026-12-12. `useLocaleHead({ seo: true })` is called in `app/app.vue`,
`app/pages/index.vue` and `app/pages/agent-skills.vue`, but the output does not follow:

| Route | `canonical` | `hreflang` |
|---|---|---|
| `/agent-skills` | yes | en / es / am / x-default |
| `/blog` | yes | none |
| `/hire`, `/case-studies`, `/method` | **none** | **none** |

A global call in `app.vue` is evidently not enough — the page that calls it itself is the page that gets
the tags. Canonical is the one tag that stops duplicate-content consolidation across
`workers.dev` / `pages.dev` aliases, so this is a real SEO defect, not cosmetics. `BUILD_PLAN.md` Phase 5
stays open for the same reason.

**Action:** call `useLocaleHead({ seo: true })` (or an equivalent `useHead` link block) in every page that
is prerendered or served under a second host, then re-verify the emitted tags rather than the source.

### 13. `scripts/audit-share.mjs` has no retry

Measured 2026-12-12: no `retry` / `attempt` / sleep logic anywhere in the script, so one slow
third-party response is reported as a defect. Decided 2026-12-11 (ledger #12): **A — two attempts,
10 s apart, then fail**. It was absent from this file until today, which is how a decided item stays
open for a day: checklists drift, decisions do not.

**Action:** wrap the per-target probe in a two-attempt loop with a 10 s gap, and report the attempt
count in the output so a retried success is visible rather than silent.

### 14. Playwright never runs in CI

Measured 2026-12-12: `.github/workflows/deploy.yml` runs typecheck, unit tests, crawl-surface and link
checks — `npm run test:e2e` appears nowhere. The e2e suite therefore runs only when someone remembers,
which is the same class of failure the deploy workflow was written to fix (see ~§9).

**Action:** ~30 min — install browsers, start the `.output` preview, run the suite. The repo already
keeps its browsers in a repo-local store (`.playwright-browsers`, commit `987eed9`) precisely so a
runner does not depend on a shared cache.

## Closed — with the evidence

Kept, not deleted: each of these was open once, and the retraction is the useful part.

### ~§1 Conflicting project counts — closed, never was a code defect

Grepping `16+` and `19 projects` across `app/`, `i18n/` and `nuxt.config.ts` returns nothing in code — the
figures existed only in this file and `DOCUMENTATION.md`. The counts are computed, not asserted:
`OStatsSection` renders `live.length + templates.length` from `useWorks()`. Live payload is
8 live + 1 upcoming + 12 templates, so the strip reads **21 / 12 / 8 / 3**. Both documents corrected
2026-12-12.

### ~§2 Placeholder / broken thumbnails — closed

All 21 live rows return a non-empty `/img/...` thumbnail; **zero** `*.netlify.app` URLs remain (canonical
`pages.dev` / `workers.dev` / `vercel.app` / `onrender.com`); the Yack-Shack banner is vendored locally at
`/img/yak-banner.svg`. Verified against production, not the seed, 2026-12-12.

### ~§3 Case-study vs works-grid mismatch — closed

**8** case studies on disk, **8** live rows in production: a clean 1:1. `MProjectSpotlight` no longer exists
in the repository, and Dice Arena is an ordinary card (id 24, `/img/dice-arena.png`), so the old "spotlight
only, not in the grid" ambiguity is gone.

### ~§4 Blog chrome hardcoded — resolved for `/blog`; the defect had moved

No hardcoded chrome strings remain under `app/pages/blog/`. The same class of defect survived on two other
pages, and is now item **2** above rather than a closed line.

### ~§5 / ~§7 `/agent-skills` prerender 500 — resolved 2026-12-08

Cause: `useShare()` instantiated the toast Pinia store at *setup*, and `/agent-skills` was the only
prerendered route that touched a store — fine at runtime, fatal under `cloudflare_module`. Fix: the store
resolves inside `share()`, which is only ever needed on a click. Transferable lesson, kept in the
`nuxt.config.ts` comment: *"works at runtime, fails only when prerendered"* points at setup-time side
effects — bisect the template before the script.

### ~§9 Deployment drift — closed by the pipeline

`.github/workflows/deploy.yml` runs the gates on every push, deploys on push to master, verifies the live
site afterwards (routes return 200 **and** the security headers are on the live response), and repeats that
verification daily at 06:17 UTC. "It was deployed" is now asserted, not remembered.

### ~§10 `_headers` 2000-character ceiling — solved, with a gate

`scripts/fix-headers.mjs` dedupes each route block against the global one (175 duplicated lines removed,
which also removed a comma-merged HSTS value a browser may reject); `scripts/check-headers.mjs` fails the
build on a header duplicated inside a block, a global header repeated per route, any line over 2000
characters, an orphan route line, or a missing `/*` block. Worst page when last measured: **1924 / 2000**.
Escape hatch if it bites again: serve HTML through the Worker (`assets.run_worker_first`) so the CSP uses a
runtime nonce and no hash list. `https:` must stay in `font-src` / `style-src` — the site loads Google Fonts.

### ~§12 Rebuild checklist — deploy pipeline

Secrets: `CLOUDFLARE_API_TOKEN` (Workers edit), `CLOUDFLARE_ACCOUNT_ID`, `TURSO_DATABASE_URL`,
`TURSO_AUTH_TOKEN`. Variables: `NUXT_PUBLIC_SITE_URL`, `DEPLOY_ENABLED=true`.

### ~§13 Deploy-on-every-commit — closed by policy, 2026-12-12

The estate spent its Cloudflare allowance on builds. This repository took **106 commits in five days**
(2026-12-07..11: 21 / 27 / 10 / 30 / 18) and each push to `master` ran `npm ci` + `npm run build` +
`wrangler deploy` on the **Free** plan; the daily 06:17 cron redeployed again whether or not anything
had changed. Push-to-deploy had been introduced to stop an eleven-day drift (~§9) and it over-corrected:
the failure moved from "never deploys" to "deploys constantly", and nothing measured either.

Now: every push runs the gates only; `deploy` requires a `v*` tag or a manual run; the daily job runs
the new `live` job, which asserts every URL in the sitemap answers 200 and that the security headers are
on the live response — the drift guarantee kept, at zero build cost. Release is `git tag v1.2.3 &&
git push --tags`. Measured context lives in `docs/cloudflare-compute-budget-2026-12-12.md`.
