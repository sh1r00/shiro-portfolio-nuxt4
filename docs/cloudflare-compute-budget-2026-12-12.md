# Finishing the queue under a Cloudflare compute constraint

> Written 2026-12-12, after the estate hit a Cloudflare Workers resource limit during a
> session that pushed **106 commits in five days** (Dec 7–11: 21 / 27 / 10 / 30 / 18).
>
> Everything below is measured — GraphQL `workersInvocationsAdaptive` for the account
> `0be8d1620da3391461d7c47392e1ac04`, window 2026-11-28 → 2026-12-12T17:03Z, plus a live
> probe of production. Nothing here is inferred from memory. Where a number could not be
> read, it says so.

---

## 1. What was actually measured

Four Workers exist on the account: `shiro-portfolio`, `sh1r00-dice-arena`, `yieldgrid`,
`yieldgrid-cron`.

### Requests and CPU per UTC day (last five days)

| Day | Total req | `yieldgrid` req | `shiro-portfolio` req | `yieldgrid` p50 CPU | `portfolio` p50 CPU |
|---|---|---|---|---|---|
| 2026-12-08 | 4 334 | 3 467 | 300 | ~12 ms | ~5 ms |
| 2026-12-09 | 4 182 | 3 861 | 205 | ~22 ms | ~28 ms |
| 2026-12-10 | 3 639 | 2 717 | 797 | ~16 ms | ~28 ms |
| 2026-12-11 | 7 661 | 4 024 | 3 544 | ~28 ms | ~6 ms |
| 2026-12-12 | 4 689 | 1 046 | 3 617 | ~28 ms | ~4 ms |

Daily volume is **1.1–2.3 % of the Workers Free allowance of 100 000 requests/day**.
Request count is not the binding constraint — by two orders of magnitude.

### The status that explains "compute limit"

GraphQL exposes `status` per invocation. For 2026-12-11 → 2026-12-12:

| Worker | status | requests |
|---|---|---|
| **yieldgrid** | **`exceededResources`** | **1 529** |
| yieldgrid | `success` | 3 524 |
| shiro-portfolio | `success` | 6 914 |
| shiro-portfolio | `clientDisconnected` | 249 |
| sh1r00-dice-arena | `success` | 76 |

`exceededResources` is the Worker dying inside its own resource limit (CPU or memory) —
the `1102` class of error. **~30 % of yieldgrid's invocations in the last two days failed
that way; the portfolio has zero.**

### What could not be read

| Counter | Endpoint | Result |
|---|---|---|
| Plan / included allowances | `/accounts/:id/subscriptions` | **403** — token lacks Billing read |
| Workers Builds minutes | `/accounts/:id/builds/builds` | **403** — token lacks Workers Builds read |

So the *monthly* CPU-ms figure and the *builds minutes* figure are unverified. **Confirmed by the
account holder on 2026-12-12: the account is on the Workers Free plan.** That settles the shape of
the problem — Free has **no monthly CPU allowance at all**. What Free meters is
**100 000 requests/day** (we use 1–2 %) and **10 ms of CPU per invocation**, plus **3 000 Workers
Builds minutes/month**. So "the compute limit" can only be one of two things: the per-invocation
CPU cap, or build minutes. The `exceededResources` table above is the per-invocation cap firing.

**Live probe (2026-12-12T17:04Z):** `https://shiro-portfolio.rasisg.workers.dev/` → **200**,
0.71 s, 110 KB. The portfolio is healthy right now.

---

## 2. Where the burn comes from

| Source | Measured | Cost consequence |
|---|---|---|
| Push-to-deploy on **every** commit to `master` | 106 commits in 5 days → up to 106 full `npm ci` + build + `wrangler deploy` runs | Build compute, the one counter we demonstrably burned without limit |
| Scheduled redeploy | `.github/workflows/deploy.yml` `cron: '17 6 * * *'` runs the **deploy** job daily, not just verification | 30 unnecessary deploys/month |
| Per-request SSR for `/`, `/es/**`, `/am/**` | `nitro.prerender.routes` lists the English static set only | One Worker invocation per visitor pageview, forever |
| `yieldgrid` per-invocation CPU | 28 ms p50, `exceededResources` on 30 % of calls | Live error surface for a third of its traffic |

The portfolio's own compute is trivial (4–6 ms/invocation, zero errors). **The constraint
is not currently the portfolio's problem — it is yieldgrid's.** But the portfolio is one
deploy-happy week away from becoming a build-minutes problem, which is why the plan below
fixes both.

---

## 3. The plan

Five changes. Each is independently shippable; they are ordered by burn-reduction per hour.

### Phase 1 — Stop deploying on every commit (~30 min) — **DONE 2026-12-12**

`deploy.yml`: `verify` runs on every push to `master`; the `deploy` job now requires
`startsWith(github.ref, 'refs/tags/v') || github.event_name == 'workflow_dispatch'`, so a
commit can no longer build the Worker. The scheduled 06:17 run no longer reaches `deploy` at
all — its live verification moved into a new `live` job that asserts every sitemap URL answers
200 and the security headers are on the live response, at **zero build cost**.

- Deploys drop from ~25/day to ~1 per tranche.
- Nothing about quality gates changes: typecheck, unit, crawl-surface and link checks still
  run on every push.
- Release procedure is now: `git tag v1.2.3 && git push --tags` (or Actions → Run workflow).
- Risk: a fix sits deployed-but-not-live until a tag. Mitigated by the `live` job — drift is
  loud the next morning, not silent.

### Phase 2 — Take the portfolio off per-request SSR — **DONE 2026-12-12**

`nitro.prerender.routes` is generated from one `LOCALES` array and one `LOCALISED_ROUTES` list, so all
three locales get the full route set and `/` is included. **78 routes prerendered** (was 22, English
only). Measured: `index.html`, `es/index.html`, `am/index.html` each ~105 KB, `lang` correct per
locale, works grid present from the build-time snapshot.

Three defects surfaced and were fixed on the way — all latent because `/` had never been prerendered:
the DB-backed grid called `/api/works` from inside the worker sandbox (no `TURSO_DATABASE_URL` there),
two components touched a Pinia store at setup (no active instance → `[500] Server Error`), and the CSP
hash allowlist outgrew Cloudflare's 2000-character `_headers` line at 78 routes (2072). Details and the
class-level fixes are in `TODO.md` item 1.

After this, a visitor pageview is served from Workers Static Assets: **zero Worker CPU**. Only
`/api/*` and `/admin` still invoke the Worker.

### Phase 3 — Fix yieldgrid's per-invocation CPU — **root cause measured; patch blocked on the source**

Diagnosed 2026-12-12 against the live site and the account analytics:

| Evidence | Reading |
|---|---|
| `curl -I https://yieldgridresearch.com/` → `Cache-Control: no-store` | no cache in the chain may keep a copy; **every visit is a full Worker render** |
| no `cf-cache-status` header on any of five probes | confirms nothing is being served from the edge cache |
| TTFB 0.43 – 1.24 s over five runs, median **0.73 s** (case study measured 0.588 s on 10 Dec) | slower than the published number, i.e. drifting the wrong way |
| `exceededResources` on **1 355 of 7 652** invocations over three days (17.7 %), **497 of 2 055** in the last day (24.2 %) | ~1 render in 4 is killed instead of served |

**Correction, made within the hour by our own monitor.** The first version of this section said
yieldgrid's ~28 ms p50 CPU was "3× the Free plan's 10 ms cap" and that the cap explained the
failures. The usage probe falsified that on its first run: **shiro-portfolio reports p50 18.2 ms and
sh1r00-dice-arena 62.2 ms, both with zero `exceededResources`.** A single global 10 ms CPU threshold
cannot produce that, so the ratio argument was wrong and is withdrawn. What remains certain is the
status breakdown; what the limit actually *is* (memory on the 128 MB Free ceiling, or one specific
heavy path) is still unidentified — and identifying it needs the observation data, not more arithmetic.

Root cause of the *burn*, which is independent of that: a data-driven SSR page marked `no-store`.
Nothing is cached, so every visitor pays a full render that fetches live market prices and builds
138 KB of HTML. The fix is already written into the site's own case study as its #1 open item:

```http
Cache-Control: public, max-age=0, s-maxage=30, stale-while-revalidate=120
```

That collapse in **invocation count** is the burn fix, and it fixes the site's worst performance
metric at the same time. It is not, on its own, the failure fix: a cache-miss still renders.

**Blocker:** the YieldGrid application source is **not on this machine**. `D:\Documents\Business
Plans\YieldGrid` holds only the plan, brand concepts and marketing; a bounded search of `D:` for
`nuxt.config.*` finds ten projects and none of them is this site. The patch needs the repository
cloned or its path supplied.

### Phase 4 — Finish the remaining queue in two deploy tranches, not eight

| Tranche | Items | Effort |
|---|---|---|
| **A — SEO/correctness** | TODO 12 canonical+hreflang on 5 routes · TODO 2 the two hardcoded English strings · ledger #12 `audit:share` retries (decided: A, 2 attempts 10 s apart) | ~1 h 20 min |
| **B — content surface** | TODO 3 case-study `<img>` branch + real paths · ledger #10 Playwright step in CI · TODO 11 seed/database one-row mismatch (needs your call) | ~1 h 10 min |

Each tranche = one commit series, **one deploy, one probe**. That is the discipline change:
`1 tranche = 1 deploy`, replacing `1 commit = 1 deploy`.

### Phase 5 — Track it instead of discovering it — **DONE 2026-12-12 (usage); quota still needs a scope**

`scripts/cf-usage.mjs` (`npm run usage:cf`) is the monitor. Read-only: it queries
`workersInvocationsAdaptive` for requests, errors, the full `status` breakdown and p50/p99 durations
per Worker, appends one JSON line per run to `.measure/cloudflare-usage.jsonl`, and prints only what
matters.

`npm run usage:cf:quiet` is the watchdog shape — **empty stdout means healthy**, which is what the
daily cron runs via `~/AppData/Local/hermes/scripts/cf-usage-watchdog.sh`.

Thresholds are deliberately narrow, and built only on signals whose meaning is certain:

| Signal | Level | Why it is trustworthy |
|---|---|---|
| `exceededResources` > 0 | **alert** | it is the Worker telling us it died |
| daily requests > 50 % of 100 000 | **alert** | the one Free allowance that is a plain count |
| `clientDisconnected` > 5 % | warn | callers giving up before the render finished |
| p50 > 100 ms on a Worker serving > 500/day | warn | **cost** signal, explicitly not a limit test |

Duration quantiles carry **no threshold**, because the first run of this monitor falsified the
obvious one (see Phase 3). An alert that always fires is an alert that gets muted.

**Still blocked:** the token at `~/.hermes/.hermese_keys/Cloudflare/Admin/API_token.txt` can read
GraphQL analytics but returns 403 on `/subscriptions` (plan, included allowances) and
`/builds/builds` (Workers Builds minutes). The monitor reports those as **`null` with the missing
scope named** — never as zero, because a zero reads as "fine". Adding `Account Billing: Read` and
`Workers Builds: Read` to that token is the whole remaining task.

---

## 4. What the constraint does **not** change

- **i18n stays three locales.** Prerendering more routes makes localisation cheaper, not
  more expensive — 3 locales × ~20 static routes is still a static export.
- **The gates stay.** Phase 1 removes deploys, not verification.
- **Nothing is dropped from TODO.md.** This document sequences that queue; it does not
  prune it.

## 5. Order of work

1. ~~Phase 1~~ — **done 2026-12-12** (`e5c1968`, `abb5802`): a commit can no longer build the Worker.
2. ~~Phase 5~~ — **done 2026-12-12**: `npm run usage:cf`; quota meters still need two token scopes.
3. **Phase 3** — the only *live defect* here, and its burn half is one header. **Blocked on the
   YieldGrid source**, which is not on this machine.
4. **Phase 2** — the structural win, now the top unblocked item: prerender `/`, `/es`, `/am` and the
   locale variants so a pageview stops costing a Worker invocation.
5. **Phase 4** — the queue, two tranches, one deploy each.
