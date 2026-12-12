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

### Phase 2 — Take the portfolio off per-request SSR (~1–2 h)

Add `/`, `/{es,am}` and the `/{es,am}/**` variants of the already-prerendered English set to
`nitro.prerender.routes`. This is TODO.md item 1 and BUILD_PLAN Phase 5 in one move.

- `/` is currently excluded because the works grid is DB-driven (`useWorks()` → `/api/works`).
  The deploy job already runs `npm run sync:portfolio` against Turso **before** the build, so a
  build-time snapshot exists; the grid can be frozen at build time and refreshed on the next
  deploy. Trade-off: a new project row appears on deploy, not instantly — acceptable once
  deploys are batched (Phase 1).
- After this, a visitor pageview is served from Workers Static Assets: **zero Worker CPU**.
  Only `/api/*` and `/admin` still invoke the Worker.

### Phase 3 — Fix yieldgrid's per-invocation CPU — **root cause measured; patch blocked on the source**

Diagnosed 2026-12-12 against the live site and the account analytics:

| Evidence | Reading |
|---|---|
| `curl -I https://yieldgridresearch.com/` → `Cache-Control: no-store` | no cache in the chain may keep a copy; **every visit is a full Worker render** |
| no `cf-cache-status` header on any of five probes | confirms nothing is being served from the edge cache |
| TTFB 0.43 – 1.24 s over five runs, median **0.73 s** (case study measured 0.588 s on 10 Dec) | slower than the published number, i.e. drifting the wrong way |
| `exceededResources` on **1 529 of ~5 053** invocations over two days | ~30 % of renders exceed the Free plan's **10 ms per-invocation cap** |
| p50 CPU **~28 ms** | ~3× the cap, so this is structural, not a spike |

Root cause: a data-driven SSR page marked `no-store`. Nothing is cached, so every visitor pays a
full render that fetches live market prices and builds 138 KB of HTML — at three times the CPU the
Free plan allows, so roughly one in three attempts is killed instead of served.

The fix is already written into the site's own case study as its #1 open item:

```http
Cache-Control: public, max-age=0, s-maxage=30, stale-while-revalidate=120
```

Two effects, and they are different: it collapses **invocation count** (a 30-second edge cache
means repeat visits never reach the Worker, which is the burn) and it fixes the site's worst
performance metric at the same time.

**Honest caveat:** caching does not reduce the CPU of the invocation that fills the cache. On a
miss the render still costs ~28 ms against a 10 ms cap, so the fix must be paired with less work
per render — prerender the shell, move the market fetch to the cron Worker, or drop the
per-invocation cost below the cap. Caching alone converts "fails a third of the time" into "fails
a third of the time, less often".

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

### Phase 5 — Track it instead of discovering it (~30 min)

A read-only probe (`scripts/cf-usage.mjs`, already written as a scratch script today) that
records, per UTC day and per Worker: requests, errors, `exceededResources` count, p50 CPU.
Written to `.measure/cloudflare-usage.jsonl`, one line per run, appended by a daily cron.

Alert only on a threshold, so it is silent when nothing is wrong:

- any `exceededResources` > 0 on a Worker that is supposed to be healthy,
- daily requests > 50 % of the allowance,
- `clientDisconnected` rate > 5 % (a hint that invocations are being killed by the client
  because they are too slow).

**Blocker:** the token at `~/.hermes/.hermese_keys/Cloudflare/Admin/API_token.txt` can read
GraphQL analytics but not Billing or Workers Builds. To track *quota* rather than *usage*,
it needs `Account Billing: Read` and `Workers Builds: Read` added.

---

## 4. What the constraint does **not** change

- **i18n stays three locales.** Prerendering more routes makes localisation cheaper, not
  more expensive — 3 locales × ~20 static routes is still a static export.
- **The gates stay.** Phase 1 removes deploys, not verification.
- **Nothing is dropped from TODO.md.** This document sequences that queue; it does not
  prune it.

## 5. Order of work

1. Phase 1 (30 min) — the only change that reduces burn immediately and can never make the
   site worse.
2. Phase 5 (30 min) — so the next session can measure instead of discover.
3. Phase 3 (30 min + fix) — the only *live defect* here.
4. Phase 2 (1–2 h) — the structural win, once deploys are quiet.
5. Phase 4 (2 × ~1 h) — the queue, one deploy each.
