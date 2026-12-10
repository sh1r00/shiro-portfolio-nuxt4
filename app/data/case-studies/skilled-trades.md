Skilled Trades Marketplace connects people who need work done with the people who do it. It is the fastest-responding site in this portfolio and it asks the browser for **60 files** to render a page with no photographs on it at all — which for a marketplace about craftsmanship is the finding worth writing down.

> **Measured three times:** the request count has held between 60 and 66 across passes; layout shift was
> 0.0204–0.0284 on 8 December and **0.0016 on both runs on 10 December**. The figure quoted below is the latest
> pass, and the earlier spread is recorded rather than deleted.

**The short version**

- Time to first byte was **0.113 seconds** at the median — still the fastest of all eight projects.
- It makes **60 requests** for 323 KB: second only to YieldGrid's 114, and a lot of files for a page with no
  photographs on it at all.
- **Zero images.** No photographs of work, no faces, no portfolio shots.
- Security is complete: content policy, HTTPS enforcement, framing denied, referrer policy set.
- Sitemap lists **27 URLs**; layout shift is **0.0016**, down from 0.0284 on the first pass.

**Re-measured** on 8 December with a two-run probe: request count 66 (published: 65) and layout shift 0.0281 —
both within the run-to-run spread already noted above.

**Re-measured 2026-12-10.** TTFB **0.113 s** median, DOM ready **508 ms**, fully loaded **567 ms**, **60
requests** for **323 KB**. The change that matters is layout shift: **0.0016 on both runs**, against 0.0204–0.0284
two days earlier. That is not run noise — the two runs agree to four decimal places — so something about when the
page reserves its space has changed between deployments. The superlative this study used to carry, "more
requests than any other site measured", no longer holds either: YieldGrid makes 114.

## What the site does

Someone needs a trade — a plumber, a roofer, an electrician — and wants to find one nearby without asking around. The marketplace is the meeting point: supply on one side, demand on the other, and trust doing the work in the middle.

Trust in a trades marketplace is almost entirely visual. You hire the person whose work you can see.

## What I measured

Measured against the live site on **2026-12-10**.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.071s – 0.323s, median **0.113s** | The fastest response measured in this portfolio |
| Became interactive | **508 ms** DOM ready, 521 ms wall clock | When the page could respond |
| Fully loaded | **567 ms** | When the last resource landed |
| Requests | **60** | More files than any site here except YieldGrid's 114 |
| Total transfer | **323 KB** | Light in bytes, heavy in requests |
| Of which JavaScript | 178 KB | Application code |
| Of which images | **0 KB** | There are no images |
| Layout shift (CLS) | **0.0016** | Excellent — down from 0.0284 on 8 December |
| Content security policy | present | Scripts constrained |
| Sitemap | **27 URLs** | Complete crawl surface |

## Sixty-five requests and nothing to look at

Two separate problems, and it is worth keeping them separate.

**60 requests** to deliver 323 KB means the average file is about five kilobytes. That is what a component-heavy front end looks like from the network's side: many small modules, each with its own round trip, mostly JavaScript. On fast wifi the page still lands in 567 ms. On a phone with high latency, request count is the number that hurts — each of those 60 is a chance to wait.

**Zero images** on a marketplace for trades is not a performance win, it is a product gap. Nobody chooses a plasterer from a paragraph of text. The site has the right technical profile and is missing the thing that makes a marketplace work: evidence that the people listed can actually do the job.

The first problem is a build decision and can be fixed with less code splitting or bundling. The second is content work, and it matters more.

## What is genuinely strong

**0.113-second median time to first byte, 508 ms to interactive, 323 KB total, CLS 0.0016.** Together with complete security headers — content policy, HTTPS for six months, framing denied, referrer set — this is the best technical baseline of the eight in this portfolio.

And the sitemap lists 27 URLs, so the pages that exist are discoverable.

## What it cost

Choosing a JavaScript framework delivers the interactivity a marketplace needs — filtering, search, state. The bill is 178 KB of JavaScript and 60 requests for a landing page.

That is a normal trade. It becomes a poor one only if the page it delivers cannot show the work, which is where the missing images turn a technical detail into a business problem.

## The fix, concretely

Sixty requests for a page with no photographs means the page is asking for modules it could have
shipped as one file, and hydrating HTML it could have served static. Both are configuration, not rewrites:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  // serve the landing page as HTML, so first paint does not wait for the framework
  routeRules: { '/': { prerender: true } },
  experimental: { payloadExtraction: true },
})
```

```bash
# what the browser actually asks for, largest first — the six requests worth deleting
curl -s https://skilled-trades-marketplace.vercel.app/ | grep -o 'src="[^"]*\.js"' | head
```

Skip the code if you like: fewer files, and static HTML for the page that does not change.

## What is still wrong

- **Zero images.** Fix: photographs of completed work, faces of the tradespeople, before/after pairs. This is the highest-value change on the site and it has nothing to do with code.
- **60 requests.** Fix: bundle the small modules, defer what is below the fold, and measure at 3G latency where request count dominates.
- **Framing denied via header only** — keep it, but add `frame-ancestors 'none'` to the content policy so the protection survives where the header is stripped.
- **No `hreflang`** — correct today, since the site is English-only and does not pretend otherwise.

## If you are not technical

The site answers faster than anything else in this portfolio and is properly locked down, so the plumbing is right.

What it does not have is pictures. For a marketplace where the whole question is "can this person do the job well", there is nothing to look at — no finished work, no faces, no before-and-after. That is the thing to fix first, and it costs a photographer's afternoon rather than a developer's week.
