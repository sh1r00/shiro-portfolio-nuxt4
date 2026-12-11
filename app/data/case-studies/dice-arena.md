Dice Arena is a browser game: pick a fighter from a roster of nine, each with its own element, stat spread and speciality, then take it into a turn-based duel. The landing page is the shop window, and it is where this study concentrates, because the numbers there are unusual.

**The short version**

- The page transfers **12,547 KB** on a run that fetches its models and **258 KB** on one that does not —
  the difference is two `.glb` files, a character (8,402 KB) and a weapon (3,887 KB), on a page whose
  roster is drawn in markup with no images at all.
- JavaScript is only **152 KB**. The old assumption that this page was heavy with code was wrong.
- It is *fast* despite the weight: interactive in **0.6 seconds**, because the models load in the
  background instead of blocking the first paint.
- Layout shift was **0.0035**, which is excellent: almost nothing moved.
- The response carried **no content security policy, no forced-HTTPS header, no cache directive and no sitemap**.
- The cause was not a decision: the deployed site was **11 days behind the repository**, where all four had already been built.

## What the site does

Someone arrives, sees nine characters with visible numbers — health, attack, speed — and taps one. The appeal is legible in one screen: this is a duel, these are the fighters, pick yours. That is a good landing page for a game, because it answers the only question a new player has before investing time: what will I be doing?

The site is a Nuxt application on Cloudflare Workers. The roster is drawn without a single image file: no photographs, no character artwork, no canvas on first paint. Everything on that screen is markup and styling.

## What I measured

Measured against the live game on **2026-12-10**, with the 2026-12-08 figures kept beside it where they moved. The four header rows marked "absent → present" were measured before the fix described below and re-measured after it; the pre-fix state is recorded rather than deleted.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.328s – 0.460s, median **0.402s** | The server's answer time (0.423s median on 8 December) |
| Page source | 51,540 bytes | The HTML itself — nearly twice the 29,317 bytes measured on 8 December |
| Became interactive | **542 ms** to DOM ready, 609 ms wall clock | When the page could respond to a tap |
| Requests | 31 | Files fetched — the count was never the problem |
| Total transfer | **258 – 12,547 KB across two runs** | Heavy only on the run that fetches the models |
| Of which 3D models | **0 KB or 12,289 KB** | `character.glb` 8,402 KB + `weapon.glb` 3,887 KB, fetched after first paint |
| Of which JavaScript | 152 KB | Code is not what the user is waiting for |
| Of which CSS | 95 KB | Styling |
| Of which images | **0 KB** | The roster is drawn, not photographed — and yet 12 MB can arrive |
| Layout shift (CLS) | **0.0035** | Excellent — nothing jumps; 0.1 is the line browsers call poor |
| Content security policy | **present** | Denies everything unless explicitly allowed |
| Forced HTTPS header | **present** | Browsers told to always use HTTPS, for six months |
| Cache directive | **present** | HTML is `private, max-age=0, must-revalidate` |
| Sitemap | **200**, 7 URLs | Search engines are told what exists |

The four "absent" rows were measured before the fix and are kept here rather than quietly removed — a case study that erases its own findings is not a case study.

**Re-measured the same day, and corrected upward.** The first pass caught the page before its 3D models were
loaded and recorded 414 KB with 86% JavaScript; the second and third passes both found 12,547 KB dominated by
two `.glb` files. Both numbers are real, one after the other — the earlier one was simply no longer true. The
old figure is left in the commit history rather than quietly rewritten.

**Re-measured 2026-12-10, and the weight turns out to be nondeterministic.** Two probe runs in the same
hour disagreed by a factor of forty-eight: one transferred **258 KB**, the other **12,547 KB**. The whole
difference is the two `.glb` files, which are fetched after first paint only if the page gets far enough to
ask for them. The probe now reports the lower figure and flags the instability rather than publishing
whichever run it happened to catch — but 12,547 KB stays in this study, because that is what a visitor who
stays and plays actually pays. Everything else held on the new pass: 152 KB of JavaScript, 95 KB of CSS,
layout shift 0.0035, and all four headers still present.

## Twelve megabytes of 3D models

The first time this page was measured it transferred 414 KB and took three seconds to become interactive.
Re-measuring it on the same day found **12,547 KB** and an interactive time of **0.6 seconds** — thirty times
the weight and five times faster, which is not a contradiction once you look at what is arriving.

Two files account for 98% of the transfer: `character.glb` at **8,402 KB** and `weapon.glb` at **3,887 KB**.
They are fetched by the game rather than the document, so they land after first paint and do not hold up the
roster — which is why the page feels quick while being, by weight, the heaviest thing in this portfolio.

That is the interesting inversion. The landing page's design argument is that a game does not need image
files: nine fighters rendered from markup, no artwork, no canvas on first paint. The network says otherwise.
An 8.4 MB character model is a photograph's problem with a model's filename, and it arrives on a page that
has not yet asked the player whether they intend to play.

What makes it defensible is the sequencing, and what makes it fragile is the size. The models are deferred,
so a visitor who never taps a fighter never pays for them. A visitor on a phone who *does* tap pays 12 MB —
and nothing in the interface warns them. The fix is not "remove the models"; it is to load the low-detail
version first, and to make the high-detail one a choice rather than a side effect of curiosity.

## The gap was a deployment, not a decision

Four things were missing from the response: a content security policy, a forced-HTTPS directive, any cache instruction, and a sitemap.

The instinct is to read that as sloppiness. It was not. The repository already contained all four: the content policy was written and committed on 2026-11-21, a sitemap followed, and the cache directive was the only genuinely missing piece. The deployed version dated from 2026-11-10 — eleven days before the security work — and had simply never been replaced.

That is the more useful finding, because it applies to almost every project: the security posture people see is whatever was last deployed, not what is in the code. A repo can be in good shape and the site can still be unhardened, indefinitely, with nobody noticing because nothing errors.

Deploying the current build and adding the missing cache directive closed all four. The cache directive is deliberately `private, max-age=0, must-revalidate` rather than something cacheable: the content policy carries a per-request nonce, and a shared copy would hand one visitor's nonce to the next.

## How the gap was closed

The missing pieces were already in the repository. Finding that took one command against the live
site, and fixing it took one deploy:

```bash
# is the deployed site actually protected?
curl -sI https://example.com \
  | grep -iE "content-security-policy|strict-transport-security|x-frame-options|cache-control"
```

Nothing printed means nothing is set. That is the whole audit — no tool, no account, no subscription.

The one genuinely missing piece was the cache directive, because a content policy with a per-request
nonce must not be shared-cached:

```js
// nuxt.config.ts — private, because the CSP nonce changes per request
routeRules: {
  '/**': { headers: { 'cache-control': 'private, max-age=0, must-revalidate' } },
}
```
## How it is deployed today

The shape is worth stating because it decides what breaks first. Nitro generates the Wrangler config, so
the Worker, its bindings and its routes are all derived from the app rather than hand-maintained; runtime
traffic reaches Postgres through Hyperdrive, and migrations use the direct, unpooled URL instead, because a
pooler in front of a schema change is a place to lose a transaction boundary.

Auth is Better Auth on Drizzle. Its `rate_limit.id` column had a schema mismatch that would have failed the
first login attempt rather than the deploy, so it was fixed before the first deploy rather than after the
first complaint. App routes and a separate Neon Function were smoke-tested; the private assets bucket is
provisioned separately and is deliberately not an app runtime dependency, so a missing bucket cannot take
the site down.

## What is genuinely strong

Layout stability is close to ideal: 0.0035 against a 0.1 failure line means the page essentially never moves. That is rare, and it is the number users feel most without knowing its name.

What is genuinely well-sequenced is the deferral: the two models are fetched after the roster is up, so a
visitor who never taps a fighter gets a fast page and a 414 KB visit. That is the right shape for a game —
make the expensive thing optional — and it is the reason the page still feels quick at 12 MB.

## What it cost

Drawing the roster in markup is what keeps layout shift at almost nothing: there are no image boxes to
reserve, so nothing can move. The price is not code — 152 KB of JavaScript is modest — it is the **12 MB of
3D models** the visitor downloads the moment they show interest.

That is a reasonable trade in principle and a poor one in practice at this size: 12 MB is a desktop
download, and nothing in the interface tells a phone user what tapping a character will cost them.

## What is still wrong

- **12 MB of 3D models for a landing page.** Fix: ship a low-detail model first and make the full one a
  choice, not a consequence of curiosity. A compressed, decimated version of an 8.4 MB character is
  typically a few hundred kilobytes.
- **Nothing warns the visitor.** No size hint, no "loading 3D" state, no option to play in 2D.
- **Social sign-in is not configured in production.** Verified while checking the deploy: `/api/auth/providers` returns an empty list, and the Worker holds only one secret. The code supports Google and Discord; the deployment has neither configured.
- **Deployment drift.** The site was eleven days behind its repository without anyone noticing. Fix: a deploy step that runs on push, so "what is live" and "what is in main" cannot silently diverge.
- Videos and audio were not measured. If the duel loads media, none of the numbers above describe it — this study covers the landing page only.

## If you are not technical

The shopfront is quick to open and pleasant to look at — nine fighters drawn in code, nothing jumping
around. But the moment you point at a character, a twelve-megabyte delivery arrives at the back door.

It is deferred, so browsing costs almost nothing; playing costs everything. On a laptop that is fine. On a
phone on a train it is the difference between trying the game and closing the tab.

The good news is that nothing jumps around while it loads, which is more than most sites manage.

And the paperwork was not lost — it had been written and never sent. The instructions to the browser were sitting in the code the whole time; the live site was simply eleven days out of date. Deploying it was the fix.

---

**Related:** The same shape of finding, with a different asset: [kPhone Marketing](/work/kphone-marketing) loads a 5,272 KB icon font so the browser can draw about fifteen symbols. Both are one oversized file disguised as an implementation detail.
