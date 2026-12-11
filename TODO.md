# TODO — spoofed / placeholder / conflicting data

> Living list of every number, screenshot, and DB record that is not yet backed by a
> verified source of truth. Anything here is either (a) placeholder content that must
> be replaced with real data, or (b) a known inconsistency between the code, the seed,
> and the production Turso database.

## 1. Conflicting project counts (highest priority)

The site reports the project count in several places, and the numbers do **not** agree
with each other or with the code's own source of truth (`server/utils/database-init.ts`
SEED, which now contains **8 live + 12 templates = 20**). Reported on the deployed site:

| Where | Reported value | Source of truth in code |
|---|---|---|
| `<meta>` / head description | "16+" projects | dynamic — `OStatsSection`/`OAboutSection` compute from `/api/works` |
| Stats strip (`OStatsSection`) | "16+ / 4 live" | now dynamic: `live + templates`, `templates`, `live`, `3` languages |
| Skills / somewhere | "19 projects" | no hardcoded number in code today |
| About (`OAboutSection`) | "19" projects | now dynamic: `live + templates` |
| Works grid | 7 live projects shown | SEED has 8 `kind: 'live'`; 7 of them have case studies |

The code is already **dynamic** (counts are computed from `/api/works`, which reads
`portfolio_items`), so after a fresh seed the strip will read **20 / 12 / 8 / 3**.
The stale "16+ / 4 / 19" figures live in the **production Turso database**, which has
drifted from the seed and which this task did **not** touch.

**Action:** reconcile the production `portfolio_items` table against the SEED (or
accept the dynamic counts and stop advertising hardcoded numbers in meta/copy), then
delete every hardcoded count so the only number shown is the computed one.

## 2. Placeholder / broken thumbnails

Fixed in code (seed now references real assets) but **not yet reflected in production DB**:

- `server/utils/database-init.ts` SEED had **12 empty `thumbnail` strings**. They now
  reference the real 1280×800 PNGs in `public/img/` (see the diff). These only take
  effect on a **fresh database init** — the existing production DB still has empty/stale
  thumbnails until re-seeded or updated via `scripts/update-*.mjs`.
- `SH1R00 Portfolio` had no image; added a branded **SVG preview card** at
  `public/img/shiro-portfolio.svg` (project name + host + tagline + monogram — no fake stats).
- `Yack-Shack` still references an **external** URL
  (`https://yack-shack.pages.dev/icons/yak-banner.svg`). It is a remote dependency that
  will break if that host changes path. **Consider vendoring a local copy** into
  `public/img/` and pointing the seed at it.
- **Stale seed URLs**: many `portfolio_items.url` values are old `*.netlify.app` URLs,
  while `app/data/caseStudies.ts` and `scripts/capture-*.mjs` use the current
  `*.pages.dev` / `*.workers.dev` / `*.vercel.app` / `*.onrender.com` URLs (e.g.
  `shop-tulu.netlify.app` vs `shop-tulu.pages.dev`, `marketing-campaign-gen.netlify.app`
  vs `marketing-gen.pages.dev`). **Action:** determine the canonical host for each project
  and align the seed, case studies, and capture scripts to it.

## 3. Case-study vs works-grid mismatches

- `app/data/caseStudies.ts` has **7** case studies, all "live" projects.
- The SEED has **8** `kind: 'live'` entries. The extra two are `SH1R00 Portfolio`
  (the site itself — fine) and `Yack-Shack` (no case study).
- `Dice Arena` is a case study **and** is shown via `MProjectSpotlight` (deployment
  case study), but it is **not** in the `portfolio_items` seed — it appears in the
  spotlight only. Decide whether Dice Arena belongs in the works grid as a regular card.

## 4. Blog chrome is hardcoded English

`app/pages/blog/[slug].vue` and `app/pages/blog/index.vue` contain hardcoded English UI
strings ("CASE STUDY", "Weaknesses", "Fixes", "Lessons", "More case studies", "Not found",
"Read the case study", "← Back to works"). This violates the i18n-lockstep convention
(never hardcode English). The case-study **bodies** are long-form English content (fine),
but the page **chrome** should move to `i18n/locales/{en,es,am}.json`. The `i18n-lockstep`
unit test only checks the three locale files against each other, so it will not catch
hardcoded strings in components.

## 5. Case-study bodies contain no images (by design)

`app/utils/renderMarkdown.ts` does not render `![alt](path)` image syntax (it only
handles headings, paragraphs, code, bold, links, and lists). The long-form bodies
therefore contain **no** image markdown to avoid broken `<img>` references. If images
are wanted in the bodies, extend the renderer with an `<img>` branch first, then add
real `public/img/*.png` paths.

## 6. Notify-me capture on /agent-skills (blocked on payments)

The pack CTA currently composes a mailto ("Email me about this pack"). When the Agensi listing — or
any real checkout — goes live, replace it with a **notify-me field** that stores an address. That
needs two things that do not exist yet:

- a real `marketplaceUrl` in `app/data/agentSkills.json` (it is `"#"` today; the card renders a
  mailto while it stays that way), and
- somewhere to keep addresses: a Nitro route + KV/D1, or an existing form service. Not built, because
  an address with nowhere to go is worse than asking for an email.

Decided 2026-12-07: enquiry form ships now as mailto-compose to joedoe98210@gmail.com; notify-me waits
for payments.

## 7. Prerender the locale variants

T8 prerenders English only (`/agent-skills`, `/blog`, 7 posts). `/es/**` and `/am/**` still render per
request. Add them once the English set is proven in production, and revisit `/` — it is excluded
because the works grid is DB-driven (`useWorks()` → `useFetch('/api/works')`), so prerendering it
would freeze the project list at build time.

## 7. ~~/agent-skills does not prerender~~ — RESOLVED 2026-12-08

Was: 500 inside the cloudflare_module prerenderer, fine at runtime and under node-server. `negotiate`
(disable CSP script hashing) had already been ruled out.

**Cause.** Bisected in three builds. Stubbing the template fixed it, so the script was innocent. Rendering
only `<MAgentSkillCard>` reproduced it, so the card was the culprit. Replacing its `useShare()` call fixed
it. `useShare()` instantiated the toast Pinia store at *setup*, and `/agent-skills` was the only prerendered
route that touched a store — fine at runtime, fatal during prerender under this preset.

**Fix.** The store is now resolved inside `share()` instead of at setup. It is only ever needed on a click,
which never happens while rendering, so nothing is lost. `/agent-skills` is back in `prerender.routes` and
the build is 25 routes.

**Transferable lesson.** "Works at runtime, fails only when prerendered" points at setup-time side effects,
not at the page's data. Bisect the template before the script: a 12,000-byte page stubbed to `<div>` is a
cheaper test than reading every import.

## 8. Dice Arena: social sign-in unconfigured in production

`/api/auth/providers` returns an empty list and the Worker holds only `BETTER_AUTH_SECRET`. The code
supports Google and Discord; the deployment has neither `*_CLIENT_ID`/`*_CLIENT_SECRET` set. Pre-existing,
not introduced by the 2026-12-08 redeploy.

## 9. Deployment drift (all projects)

Dice Arena was live on a build eleven days older than its repository: a finished CSP, HSTS header and
sitemap existed in code and had never shipped. Nothing errored. A deploy-on-push step per project would
make "what is live" and "what is in main" impossible to diverge.

## 10. `_headers` has a 2000-character ceiling — SOLVED, with a gate

Cloudflare rejects any line in the generated `_headers` file over 2000 characters, and nuxt-security writes
one CSP line per prerendered page containing a hash for every inline script. At 22 prerendered pages that
line reached **2005** and the deploy failed with `code: 100324`.

Two rounds of work, 11 Dec 2026:

1. **The real cause was duplication.** `_headers` carried a global `/*` block with seven security headers and
   repeated all seven in all 25 per-route blocks. Cloudflare merges them with a comma, and
   `strict-transport-security: max-age=…; includeSubDomains, max-age=…; includeSubDomains` is a value a browser
   may reject outright — HSTS was silently at risk on every prerendered page. `scripts/fix-headers.mjs` (a
   `postbuild` step) now dedupes each route block against the global one and leaves the per-page CSP hash list
   alone, because those hashes genuinely differ per page. 175 duplicated lines removed.
2. **Restored `frame-ancestors 'none'`**, which an earlier pass had traded away for headroom: the CSP now says
   `'none'` and `X-Frame-Options: DENY` on both the SSR homepage and prerendered pages.

**The budget is now enforced, not remembered.** `scripts/check-headers.mjs` runs in the same `postbuild` and
fails the build on: a header duplicated inside a block, a global header repeated in a route block, any line over
2000 characters, an orphan route line, or a missing `/*` block. Current worst page: **1924 / 2000**.

If it bites again the escape is to serve HTML through the Worker (`assets.run_worker_first`) so the CSP uses a
runtime nonce and no hash list is needed. Note: `https:` must stay in font-src/style-src — the site loads Google
Fonts; removing it broke Inter and Material Symbols in production.


## 11. Federated analytics: every live site reports into the portfolio

The portfolio collects and displays its own analytics in `/admin`. Sibling sites feed the same dashboard, so
one screen answers "how is the estate doing".

**Decided (2026-12-08):** retention is indefinite until deleted; a report older than **7 days** is stale;
sibling sites report **top paths** as well as totals; collection is automatic and always current.

**How it works now — beacons, not a midnight job.** The original plan was a nightly push: each sibling
summarises its own day at midnight and posts a total. That needs a server, a database and a scheduler on every
sibling, and three of them are static generations with none of the three. So the running total is collected
continuously instead: one beacon per pageview, incremented into the day's row. At midnight there is nothing to
run, because the total is already current.

- `POST /api/analytics/beacon` — body `{ path }`; the site is identified by its **Origin header**, never by the
  payload. Allowlist configured as `ANALYTICS_BEACON_ORIGINS="host,host"`; fails closed (503) with none.
  Query strings are stripped before storage, because they carry tokens. No cookies, no IP, no visitor id —
  `visitors` stays 0 for beacon sites rather than becoming an invented number.
- `POST /api/analytics/ingest` — the server-to-server daily summary, still supported for sites that do have a
  scheduler. Key-bound to the reporting host, `ANALYTICS_INGEST_KEYS="host:key,host:key"`.
- Storage: `analytics_site_reports` (day totals) + `analytics_site_paths` (one row per path per day, so the
  increment is an upsert rather than a read-modify-write on a JSON column).
- `/admin` merges both sources and marks a site stale past 7 days.

**Proved locally, not assumed:** allowed origin → 204; foreign origin → 403; no origin → 400; repeated hits
increment rather than duplicating; `/loans?utm_source=x` stored as `/loans`. Rows verified in Turso
(3 pageviews, `/loans`=2, `/`=1) then deleted, because a probe is not traffic.

**Still to do:**
1. Ship the four-line client beacon to each sibling (a `useAnalyticsBeacon()` composable + one plugin line).
2. Add the sibling hosts to `ANALYTICS_BEACON_ORIGINS` on the Worker once the client exists.
3. Per-site detail in `/admin` currently shows paths; referrers/countries need a beacon field before they can
   be shown for beacon sites (they are only available from server-to-server ingest).

## 12. Deployment drift — RESOLVED 2026-12-11

`.github/workflows/deploy.yml` runs the gates on every push, deploys on push to master, verifies the live site
afterwards (routes return 200 **and** the security headers are on the live response), and repeats the
verification daily at 06:17 UTC so "it was deployed" is asserted rather than remembered.

The secrets and variables below all exist now: every publish on 11 Dec 2026 went through this pipeline, CI is
green (`295c536 success`), and the live site serves the current commit. Kept here as the record of what the
pipeline needs, and as the checklist if the account is ever rebuilt.

**Secrets** (Settings → Secrets and variables → Actions)
- `CLOUDFLARE_API_TOKEN` — Workers edit permission for this account
- `CLOUDFLARE_ACCOUNT_ID`
- `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` — needed by `sync:portfolio`

**Variables**
- `NUXT_PUBLIC_SITE_URL` — the canonical origin
- `DEPLOY_ENABLED` — set to `true` to switch deployment on

## 13. `/hire`: metrics and collaborators bullets — needs real facts

The `/hire` page makes claims a hiring manager will check. Two blocks are still thin: a short list of measured
outcomes (with the date each was measured), and who I have worked alongside.

**Blocked on:** the facts themselves — numbers I can defend, and names/roles of collaborators who agreed to be
mentioned. Anything invented here is exactly the kind of claim the case studies were rewritten to stop making.

**When the facts exist:** they go into `hireProof`/content as data (not prose strings), each carrying its
measurement date, and the measured-figure gate stays green.

## 14. `/hire`: two client quotes — needs real words

Two short quotes from clients, with attribution and permission. Not paraphrased, not invented — the whole value
of a quote is that it is someone else's sentence.

**Blocked on:** the words and permission from the people themselves.

## 15. Netlify: re-check on 14 Dec 2026

Netlify Free meters **credits**, not bandwidth: 15 per production deploy, 20 per GB, 2 per 10,000 requests.
After deleting 30 sites (36 → 6) the remaining six were at **150 / 300 credits**, with the cycle ending
**21 Dec**. Baseline saved at `../.analytics-backups/netlify-credits-baseline-20261210.json`.

**Action on 14 Dec:** compare the credit counter against that baseline. If it is still climbing with no deploys,
the drain is web requests, and the six sites move to Cloudflare (unlimited bandwidth and requests on the free
tier).


The other projects need the same file with their own build and deploy commands; the verification step is the
part worth copying verbatim, because it is what caught the CSP that killed hydration and the 307 on every
prerendered route.
