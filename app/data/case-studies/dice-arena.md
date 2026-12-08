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
| Cache directive | absent → **present** | HTML is `private, max-age=0, must-revalidate` |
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
## What is genuinely strong

Layout stability is close to ideal: 0.0056 means the page essentially never moves. That is rare, and it is the number users feel most without knowing its name.

The page is also light in the way that matters for data plans and slow connections — 414 KB is a modest visit, and drawing the characters rather than shipping artwork keeps it that way.

## What it cost

Rendering the roster in markup is what keeps the transfer small and the layout stable. The price is paid in JavaScript: everything is assembled at runtime, which is why 86% of the weight is code and why interactivity waits for it.

That trade is reasonable for a game. It becomes a problem when the same runtime is also carrying the landing page's static content — nine names and nine stat lines that could have arrived as HTML.

## What is still wrong

- **Three seconds to interactive for 414 KB.** Fix: render the roster as HTML, defer the game engine until a character is chosen.
- **Social sign-in is not configured in production.** Verified while checking the deploy: `/api/auth/providers` returns an empty list, and the Worker holds only one secret. The code supports Google and Discord; the deployment has neither configured.
- **Deployment drift.** The site was eleven days behind its repository without anyone noticing. Fix: a deploy step that runs on push, so "what is live" and "what is in main" cannot silently diverge.
- Videos and audio were not measured. If the duel loads media, none of the numbers above describe it — this study covers the landing page only.

## If you are not technical

The page is small but takes three seconds to wake up. It is not waiting on the network; it is waiting on itself — like a shop that unlocks the door instantly and then spends three seconds turning on the lights before it will serve you.

The good news is that nothing jumps around while it loads, which is more than most sites manage.

And the paperwork was not lost — it had been written and never sent. The instructions to the browser were sitting in the code the whole time; the live site was simply eleven days out of date. Deploying it was the fix.
